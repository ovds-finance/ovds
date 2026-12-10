/**
 * ChapaController
 *
 * Mirrors TelebirrController but routes through the Chapa gateway.
 * A single Chapa checkout surfaces all Ethiopian mobile-money sub-channels
 * (Telebirr, CBE Birr, Amole, Awash Pay, Dashen Pay, HelloCash, etc.),
 * which eliminates the need for separate backend services per network.
 *
 * Endpoints:
 *   POST  /payments/chapa/initiate   — Start a checkout session
 *   POST  /payments/chapa/webhook    — Receive payment result from Chapa
 *   GET   /payments/chapa/verify/:txRef — Poll transaction status
 *   GET   /payments/chapa/health     — Connectivity probe
 */
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { isSuperUser } from '@ovds/shared';
import { Request } from 'express';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';

import { ChapaService } from './chapa.service';
import {
  ChapaInitiateRequestDto,
  ChapaInitiateResponseDto,
  ChapaVerifyResponseDto,
  ChapaWebhookDto,
} from './dto/chapa.dto';

@ApiTags('Payment Gateway - Chapa')
@ApiBearerAuth()
@Controller('payments/chapa')
export class ChapaController {
  private readonly logger = new Logger(ChapaController.name);

  constructor(
    private readonly chapaService: ChapaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly prisma: PrismaService,
  ) {}

  // ── Initiate checkout ─────────────────────────────────────────────────────

  @Post('initiate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'FINANCE', 'TAXPAYER', 'CLIENT', 'EMPLOYEE')
  @ApiOperation({ summary: 'Start a Chapa checkout session for an invoice or bill' })
  @ApiResponse({ status: 201, type: ChapaInitiateResponseDto })
  @ApiResponse({ status: 503, description: 'Chapa not configured or unreachable' })
  async initiatePayment(
    @Body() dto: ChapaInitiateRequestDto,
  ): Promise<ChapaInitiateResponseDto> {
    this.logger.log(`Initiating Chapa payment for transaction: ${dto.transactionId}`);
    return this.chapaService.initiatePayment(dto);
  }

  // ── Webhook (Chapa calls this after the customer pays) ────────────────────

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Receive Chapa payment result webhook' })
  @ApiHeader({ name: 'x-chapa-signature', description: 'HMAC-SHA256 signature of the raw request body' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-chapa-signature') signature: string,
    @Body() webhook: ChapaWebhookDto,
  ): Promise<{ received: boolean }> {
    const rawBody = req.rawBody?.toString() ?? JSON.stringify(webhook);

    if (signature) {
      const isValid = this.chapaService.verifyWebhookSignature(rawBody, signature);
      if (!isValid) {
        this.logger.warn(`Invalid Chapa webhook signature for tx_ref: ${webhook.tx_ref}`);
        // Return 200 to prevent Chapa from retrying (signature mismatch is logged, not fatal)
        return { received: true };
      }
    }

    this.logger.log(`Chapa webhook received: event=${webhook.event}, tx_ref=${webhook.tx_ref}, status=${webhook.status}`);

    const parsed = this.chapaService.parseWebhookPayload(webhook);

    if (parsed.status === 'COMPLETED') {
      // Reuse the same payment.completed event that TelebirrController emits so
      // PaymentEventListener handles reconciliation and notifications identically.
      this.eventEmitter.emit('payment.completed', {
        transactionId: parsed.transactionId,
        referenceId:   parsed.reference ?? parsed.txRef,
        amount:        parsed.amount,
        currency:      parsed.currency,
        status:        parsed.status,
        paidAt:        parsed.paidAt ?? new Date().toISOString(),
        gateway:       'chapa',
      });
    } else {
      // Emit failure/expiry events for the notification listener
      this.eventEmitter.emit(`chapa.${webhook.event ?? webhook.status}`, {
        ...parsed,
        gateway:    'chapa',
        receivedAt: new Date().toISOString(),
      });
    }

    return { received: true };
  }

  // ── Module/App purchase checkout ──────────────────────────────────────────

  @Post('module-checkout')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'FINANCE')
  @ApiOperation({
    summary: 'Start a Chapa checkout to purchase/activate a paid App for a company',
    description:
      'Uses App.price as the amount and encodes `MOD-<companyId>-<appSlug>` as the transactionId ' +
      '(full Chapa tx_ref: `OVDS-MOD-…`). On webhook completion PaymentEventListener activates the ' +
      'AppInstallation (and matching system module). Free apps must use POST /appstore/installations instead.',
  })
  @ApiResponse({ status: 201, description: 'Checkout session created' })
  async moduleCheckout(
    @Req() req: any,
    @Body() body: {
      companyId?: string;
      appSlug: string;
      customerPhone: string;
      firstName: string;
      lastName: string;
      email: string;
      returnUrl?: string;
    },
  ): Promise<ChapaInitiateResponseDto> {
    if (!body?.appSlug) throw new BadRequestException('appSlug is required');

    const app = await this.prisma.app.findFirst({
      where: { OR: [{ slug: body.appSlug }, { id: body.appSlug }] },
      select: { id: true, name: true, slug: true, price: true, isFree: true, isActive: true },
    });
    if (!app) throw new NotFoundException(`App "${body.appSlug}" not found`);
    if (!app.isActive) throw new BadRequestException(`App "${app.slug}" is not active`);
    const price = Number(app.price);
    if (app.isFree || price <= 0) {
      throw new BadRequestException(
        `App "${app.slug}" is free — install it via POST /api/appstore/installations instead of checkout`,
      );
    }

    const userCompanyId: string | undefined = req?.user?.companyId;
    const role: string = (req?.user?.role ?? '').toUpperCase();
    const companyId = body.companyId || userCompanyId;
    if (!companyId) throw new BadRequestException('companyId (body or JWT) is required');
    if (body.companyId && body.companyId !== userCompanyId && !isSuperUser(role as any)) {
      throw new ForbiddenException('You may only purchase apps for your own company');
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true },
    });
    if (!company) throw new NotFoundException(`Company ${companyId} not found`);

    // Service-level call: transactionId is intentionally NOT a UUID here
    // (MOD-<companyId>-<slug>), so the invoice DTO's @IsUUID rule does not
    // apply. PaymentEventListener branches on the MOD- prefix.
    return this.chapaService.initiatePayment({
      transactionId: `MOD-${companyId}-${app.slug}`,
      amount: price,
      customerPhone: body.customerPhone,
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      title: `OVDS App: ${app.name}`,
      description: `Purchase of app "${app.name}" for company ${companyId}`,
      returnUrl: body.returnUrl,
    } as ChapaInitiateRequestDto);
  }

  // ── Status / verification poll ────────────────────────────────────────────

  @Get('verify/:txRef')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'FINANCE', 'CLIENT', 'EMPLOYEE')
  @ApiOperation({ summary: 'Verify / poll a Chapa transaction status' })
  @ApiResponse({ status: 200, type: ChapaVerifyResponseDto })
  async verifyTransaction(
    @Param('txRef') txRef: string,
  ): Promise<ChapaVerifyResponseDto> {
    this.logger.log(`Verifying Chapa transaction: ${txRef}`);
    return this.chapaService.verifyTransaction(txRef);
  }

  // ── Health probe ──────────────────────────────────────────────────────────

  @Get('health')
  @ApiOperation({ summary: 'Check Chapa gateway connectivity' })
  @ApiResponse({ status: 200, description: 'Gateway reachable' })
  async healthCheck(): Promise<{ status: string; gateway: string; configured: boolean }> {
    const configured = !!(process.env.CHAPA_SECRET_KEY);
    return { status: configured ? 'ok' : 'unconfigured', gateway: 'chapa', configured };
  }
}

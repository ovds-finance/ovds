import { BadRequestException, Controller, Post, Body, Get, Param, Headers, RawBodyRequest, Req, HttpCode, HttpStatus, Logger, NotFoundException, ForbiddenException, UseGuards } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { isSuperUser } from '@ovds/shared';
import { Request } from 'express';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';

import {
  TelebirrInitiateRequestDto,
  TelebirrInitiateResponseDto,
  TelebirrCallbackDto,
  TelebirrWebhookDto,
  TelebirrRefundRequestDto,
  TelebirrRefundResponseDto,
  TelebirrStatusResponseDto,
  TelebirrTransactionType,
} from './dto/telebirr.dto';
import { TelebirrService } from './telebirr.service';

@ApiTags('Payment Gateway - Telebirr')
@ApiBearerAuth()
@Controller('payments/telebirr')
export class TelebirrController {
  private readonly logger = new Logger(TelebirrController.name);

  constructor(
    private readonly telebirrService: TelebirrService,
    private readonly eventEmitter: EventEmitter2,
    private readonly prisma: PrismaService,
  ) {}

  @Post('initiate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // OA-004 fix: CLIENT role must be able to initiate payment — they see payable
  // invoices in the Portal and the "Pay with Telebirr" button is rendered for them.
  @Roles('ADMIN', 'FINANCE', 'TAXPAYER', 'CLIENT', 'EMPLOYEE')
  @ApiOperation({ summary: 'Initiate a Telebirr payment' })
  @ApiResponse({ status: 201, type: TelebirrInitiateResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid request data' })
  @ApiResponse({ status: 503, description: 'Payment gateway unavailable' })
  async initiatePayment(
    @Body() request: TelebirrInitiateRequestDto,
  ): Promise<TelebirrInitiateResponseDto> {
    this.logger.log(`Initiating Telebirr payment for transaction: ${request.transactionId}`);
    return this.telebirrService.initiatePayment(request);
  }

  @Post('module-checkout')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'FINANCE')
  @ApiOperation({
    summary: 'Start a Telebirr checkout to purchase/activate a paid App for a company',
    description:
      'Telebirr parity of POST /payments/chapa/module-checkout: prices from App.price and encodes ' +
      '`MOD-<companyId>-<appSlug>` as transactionId. On callback, PaymentEventListener activates the ' +
      'purchase only when the mapped status is COMPLETED. The company TIN is required by Telebirr.',
  })
  @ApiResponse({ status: 201, type: TelebirrInitiateResponseDto })
  async moduleCheckout(
    @Req() req: any,
    @Body() body: {
      companyId?: string;
      appSlug: string;
      customerPhone: string;
      customerEmail: string;
    },
  ): Promise<TelebirrInitiateResponseDto> {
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
      select: { id: true, tin: true },
    });
    if (!company) throw new NotFoundException(`Company ${companyId} not found`);
    if (!company.tin) {
      throw new BadRequestException('Company TIN is required for Telebirr checkout — set it in Company Profile first');
    }

    // Service-level call: transactionId is intentionally NOT a UUID here
    // (MOD-<companyId>-<slug>), so the DTO @IsUUID rule does not apply.
    return this.telebirrService.initiatePayment({
      transactionId: `MOD-${companyId}-${app.slug}`,
      amount: price,
      currency: 'ETB',
      transactionType: TelebirrTransactionType.SERVICE_FEE,
      customerPhone: body.customerPhone,
      customerEmail: body.customerEmail,
      tin: company.tin,
    } as TelebirrInitiateRequestDto);
  }

  @Post('callback')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle Telebirr payment callback' })
  @ApiResponse({ status: 200, description: 'Callback processed' })
  async handleCallback(@Body() callback: TelebirrCallbackDto): Promise<{ received: boolean }> {
    this.logger.log(`Received Telebirr callback for transaction: ${callback.transactionId}, status: ${callback.status}`);
    
    const result = await this.telebirrService.handleCallback(callback);
    
    if (!result.verified) {
      this.logger.warn(`Invalid callback signature for transaction: ${callback.transactionId}`);
      return { received: true };
    }

    // Emit the payment.completed event so downstream ledger and notification
    // listeners can update invoice status, reconcile the journal entry, and
    // send the taxpayer a settlement confirmation.
    this.eventEmitter.emit('payment.completed', {
      transactionId: callback.transactionId,
      referenceId: callback.referenceId,
      amount: callback.amount,
      currency: callback.currency,
      status: this.telebirrService.mapStatusToInternal(callback.status),
      paidAt: callback.paidAt ?? new Date().toISOString(),
      gateway: 'telebirr',
    });

    return { received: true };
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle Telebirr webhook events' })
  @ApiHeader({ name: 'X-Telebirr-Signature', description: 'Webhook signature for verification' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-telebirr-signature') signature: string,
    @Body() webhook: TelebirrWebhookDto,
  ): Promise<{ received: boolean }> {
    const payload = req.rawBody?.toString() || JSON.stringify(webhook);
    
    this.logger.log(`Received Telebirr webhook: ${webhook.event} for transaction: ${webhook.data.transactionId}`);

    const isValid = await this.telebirrService.verifyWebhook(payload, signature);
    
    if (!isValid) {
      this.logger.warn(`Invalid webhook signature for event: ${webhook.event}`);
      return { received: true };
    }

    // Emit a namespaced event so payment, ledger, and notification modules
    // can react independently without tight coupling to this controller.
    this.eventEmitter.emit(`telebirr.${webhook.event}`, {
      ...webhook.data,
      gateway: 'telebirr',
      receivedAt: new Date().toISOString(),
    });

    return { received: true };
  }

  @Post('refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'FINANCE')
  @ApiOperation({ summary: 'Process a refund via Telebirr' })
  @ApiResponse({ status: 200, type: TelebirrRefundResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid refund request' })
  @ApiResponse({ status: 503, description: 'Payment gateway unavailable' })
  async processRefund(
    @Body() request: TelebirrRefundRequestDto,
  ): Promise<TelebirrRefundResponseDto> {
    this.logger.log(`Processing Telebirr refund for transaction: ${request.originalTransactionId}`);
    return this.telebirrService.processRefund(request);
  }

  @Get('status/:transactionId')
  @ApiOperation({ summary: 'Query payment status from Telebirr' })
  @ApiResponse({ status: 200, type: TelebirrStatusResponseDto })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  @ApiResponse({ status: 503, description: 'Payment gateway unavailable' })
  async queryStatus(
    @Param('transactionId') transactionId: string,
  ): Promise<TelebirrStatusResponseDto> {
    this.logger.log(`Querying Telebirr status for transaction: ${transactionId}`);
    return this.telebirrService.queryStatus({ transactionId });
  }

  @Get('health')
  @ApiOperation({ summary: 'Check Telebirr gateway connectivity' })
  @ApiResponse({ status: 200, description: 'Gateway reachable' })
  @ApiResponse({ status: 503, description: 'Gateway unreachable' })
  async healthCheck(): Promise<{ status: string; gateway: string }> {
    // TODO: Implement actual health check against Telebirr API
    return { status: 'ok', gateway: 'telebirr' };
  }
}
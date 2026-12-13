/**
 * TaxPenaltyController — ERCA Penalty & Interest Calculator
 *
 * Proc. 1395/2025. Routes:
 *   POST /tax/calculate-penalty     — simple 1.5%/month late-filing penalty
 *   POST /tax/penalties/calculate   — comprehensive penalties (late, under-declaration, false return)
 *   POST /tax/interest/calculate    — statutory interest (1.75%/month = 21% p.a.)
 *   POST /tax/liability/calculate   — total liability (penalty + interest combined)
 *
 * Split from TaxController to keep it within the 150-line controller guideline.
 */
import {
  Controller,
  Post,
  Body,
  Headers,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import {
  CalculatePenaltyDto,
  CalculateTaxPenaltiesDto,
  CalculateTaxInterestDto,
  CalculateTotalLiabilityDto,
} from './dto/tax.dto';
import { TaxService } from './tax.service';

/** Resolve company ID: prefer x-company-id header, fall back to JWT payload */
function resolveCompany(
  headers: Record<string, string | undefined>,
  req: any,
): string | undefined {
  return (headers['x-company-id'] as string | undefined) || req?.user?.companyId;
}

@ApiTags('tax')
@ApiHeader({ name: 'x-company-id', description: 'Active company context', required: false })
@Controller('tax')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TaxPenaltyController {
  constructor(private readonly taxService: TaxService) {}

  @Post('calculate-penalty')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Calculate ERCA late-filing penalty (1.5%/month per Proc. 1395/2025)',
  })
  calculatePenalty(@Body() body: CalculatePenaltyDto) {
    const { amount, daysLate } = body;
    const monthlyRate = (body.rate ?? 1.5) / 100;
    const monthsLate = Math.ceil(daysLate / 30);
    const penalty = Math.round(amount * monthlyRate * monthsLate * 100) / 100;
    // Statutory cap: max 50% of original tax in first year
    const cap = Math.round(amount * 0.5 * 100) / 100;
    const finalPenalty = Math.min(penalty, cap);

    return {
      success: true,
      data: {
        amount,
        daysLate,
        monthsLate,
        monthlyRate: body.rate ?? 1.5,
        penalty: finalPenalty,
        capped: finalPenalty < penalty,
        totalDue: Math.round((amount + finalPenalty) * 100) / 100,
        type: body.type ?? null,
        period: body.period ?? null,
      },
    };
  }

  @Post('penalties/calculate')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Calculate comprehensive tax penalties per Proc. 1395/2025 (late filing, under-declaration, false return)',
  })
  async calculateTaxPenalties(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: CalculateTaxPenaltiesDto,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('Company context required');
    return this.taxService.calculateTaxPenalties(companyId, {
      taxType: body.taxType,
      taxDue: body.taxDue,
      daysLate: body.daysLate,
      underDeclaredAmount: body.underDeclaredAmount,
      isFalseReturn: body.isFalseReturn === 1,
    });
  }

  @Post('interest/calculate')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Calculate statutory interest on overdue tax (1.75%/month = 21% p.a.)',
  })
  async calculateTaxInterest(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: CalculateTaxInterestDto,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('Company context required');
    const dueDate = new Date(body.dueDate);
    const paidDate = body.paidDate ? new Date(body.paidDate) : new Date();
    return this.taxService.calculateTaxInterest({
      taxType: body.taxType,
      taxDue: body.principal,
      dueDate,
      paidDate,
    });
  }

  @Post('liability/calculate')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Calculate total tax liability including penalties and interest',
  })
  async calculateTotalLiability(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: CalculateTotalLiabilityDto,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('Company context required');
    return this.taxService.calculateTotalLiability(companyId, {
      taxType: body.taxType,
      taxDue: body.taxDue,
      dueDate: new Date(body.dueDate),
      paidDate: body.paidDate ? new Date(body.paidDate) : undefined,
      underDeclaredAmount: body.underDeclaredAmount,
      isFalseReturn: body.isFalseReturn === 1,
    });
  }
}

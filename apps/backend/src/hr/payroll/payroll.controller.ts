/**
 * PayrollController — real Prisma-backed payroll record management.
 * Delegates to HrService for all DB operations.
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param,
  Headers, Request, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { THROTTLE_TTL_MS, PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';

import { CheckPolicy } from '../../auth/decorators/check-policy.decorator';
import { Permissions } from '../../auth/decorators/permissions.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { AccessPolicyGuard } from '../../auth/guards/access-policy.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';
import { ModuleGuard } from '../../common/guards/module.guard';
import { PrismaService } from '../../common/prisma.service';
import { Throttle } from '../../common/throttle.decorator';
import { HrService } from '../hr.service';

function cid(h: Record<string, string | undefined>, req: any) {
  return (h['x-company-id'] as string | undefined) || req?.user?.companyId;
}

@ApiTags('payroll')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('payroll')
@UseGuards(JwtAuthGuard, RolesGuard, AccessPolicyGuard, ModuleGuard)
@RequireModule('payroll')
export class PayrollController {
  constructor(
    private readonly hrService: HrService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List payroll records for the company' })
  async getPayroll(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('status') status?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findPayrollRecords({
      page: parseInt(page, 10),
      limit: parseInt(take, 10),
      companyId,
      employeeId,
      year: year ? parseInt(year, 10) : undefined,
      month: month ? parseInt(month, 10) : undefined,
      status,
    });
    return {
      success: true,
      data: {
        data: result.data,
        pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages },
      },
    };
  }

  @Get('dashboard-stats')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Payroll dashboard statistics' })
  async getDashboardStats(@Headers() h: Record<string, string | undefined>, @Request() req: any) {
    const companyId = cid(h, req);
    const now = new Date();
    const where = companyId ? { companyId } : {};
    const [currentMonth, employeeCount] = await Promise.all([
      this.prisma.payrollRecord.aggregate({
        where: { ...where, year: now.getFullYear(), month: now.getMonth() + 1 },
        _sum: { netPay: true },
        _count: true,
      }).catch(() => ({ _sum: { netPay: null }, _count: 0 })),
      this.prisma.employee.count({ where }).catch(() => 0),
    ]);
    return {
      success: true,
      data: {
        currentMonthTotal: Number(currentMonth._sum.netPay ?? 0),
        currentMonthCount: currentMonth._count,
        employees: employeeCount,
      },
    };
  }

  @Get('workflow-status')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Payroll workflow status summary' })
  async getWorkflowStatus(@Headers() h: Record<string, string | undefined>, @Request() req: any) {
    const companyId = cid(h, req);
    const where = companyId ? { companyId } : {};
    const byStatus = await this.prisma.payrollRecord.groupBy({
      by: ['status'],
      where,
      _count: true,
    }).catch(() => []);
    return { success: true, data: byStatus };
  }

  @Get('overtime-summary')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Overtime summary' })
  async getOvertimeSummary(@Headers() h: Record<string, string | undefined>, @Request() req: any) {
    const companyId = cid(h, req);
    const where = companyId ? { companyId } : {};
    const data = await this.prisma.payrollRecord.aggregate({
      where,
      _sum: { otPay: true, otHours: true },
    }).catch(() => ({ _sum: { otPay: null, otHours: null } }));
    return { success: true, data: { totalOtPay: Number(data._sum.otPay ?? 0), totalOtHours: Number(data._sum.otHours ?? 0) } };
  }

  @Get('employee-history/:employeeId')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Payroll history for an employee' })
  async getEmployeeHistory(@Param('employeeId') employeeId: string) {
    const result = await this.hrService.findPayrollRecords({ employeeId, limit: 48 });
    return { success: true, data: result.data };
  }

  @Get('export-csv/:year/:month')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Export payroll as CSV for a month' })
  async exportCsv(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('year') year: string,
    @Param('month') month: string,
  ) {
    const companyId = cid(h, req);
    const where = {
      ...(companyId ? { companyId } : {}),
      year: parseInt(year, 10),
      month: parseInt(month, 10),
    };
    const records = await this.prisma.payrollRecord.findMany({
      where,
      include: { employee: { select: { firstName: true, lastName: true, employeeId: true, bankName: true, accountNumber: true } } },
      orderBy: [{ employee: { lastName: 'asc' } }],
    }).catch(() => []);
    const header = 'employeeId,name,baseSalary,grossPay,incomeTax,employeePension,loanDeduction,totalDeductions,netPay,status';
    const rows = records.map((r: any) =>
      [
        r.employee?.employeeId ?? '',
        `${r.employee?.firstName ?? ''} ${r.employee?.lastName ?? ''}`.trim(),
        r.basicSalary, r.grossPay, r.incomeTax, r.employeePension,
        r.loanDeduction, r.totalDeductions, r.netPay, r.status,
      ].join(','),
    );
    return { success: true, data: [header, ...rows].join('\n') };
  }

  @Get(':id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a payroll record by ID' })
  async getPayrollRecord(@Param('id') id: string) {
    const data = await this.hrService.findPayrollRecord(id);
    return { success: true, data };
  }

  @Post()
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a payroll record' })
  async createPayrollRecord(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createPayrollRecord(body);
    return { success: true, data };
  }

  @Patch(':id/approve')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @Permissions('payroll:approve')
  @CheckPolicy('payroll:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a payroll record' })
  async approvePayrollRecord(@Param('id') id: string, @Request() req: any) {
    const data = await this.hrService.approvePayrollRecord(id, req?.user?.userId ?? 'system');
    return { success: true, data };
  }

  @Patch(':id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a payroll record' })
  async updatePayrollRecord(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updatePayrollRecord(id, body);
    return { success: true, data };
  }

  // ── Arrear Types ──────────────────────────────────────────────────────────────

  @Get('arrears/types')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List arrear types' })
  async getArrearTypes(@Query('page') page = '1', @Query('take') take = String(PAGINATION_DEFAULT_LIMIT)) {
    const result = await this.hrService.findArrearTypes({ page: parseInt(page, 10), limit: parseInt(take, 10) });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('arrears/types/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get an arrear type by ID' })
  async getArrearType(@Param('id') id: string) {
    const data = await this.hrService.findArrearType(id);
    return { success: true, data };
  }

  @Post('arrears/types')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an arrear type' })
  async createArrearType(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createArrearType(body);
    return { success: true, data };
  }

  @Patch('arrears/types/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an arrear type' })
  async updateArrearType(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateArrearType(id, body);
    return { success: true, data };
  }

  @Delete('arrears/types/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an arrear type' })
  async deleteArrearType(@Param('id') id: string) {
    await this.hrService.deleteArrearType(id);
    return { success: true };
  }

  // ── Arrear Configs ────────────────────────────────────────────────────────────

  @Get('arrears/configs')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List arrear configurations' })
  async getArrearConfigs(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('employeeId') employeeId?: string,
    @Query('arrearTypeId') arrearTypeId?: string,
    @Query('status') status?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findArrearConfigs({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, employeeId, arrearTypeId, status });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('arrears/configs/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get an arrear configuration by ID' })
  async getArrearConfig(@Param('id') id: string) {
    const data = await this.hrService.findArrearConfig(id);
    return { success: true, data };
  }

  @Post('arrears/configs')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an arrear configuration' })
  async createArrearConfig(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createArrearConfig(body);
    return { success: true, data };
  }

  @Patch('arrears/configs/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an arrear configuration' })
  async updateArrearConfig(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateArrearConfig(id, body);
    return { success: true, data };
  }

  @Patch('arrears/configs/:id/approve')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @Permissions('payroll:approve')
  @CheckPolicy('payroll:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve an arrear configuration' })
  async approveArrearConfig(@Param('id') id: string, @Request() req: any) {
    const data = await this.hrService.approveArrearConfig(id, req?.user?.userId ?? 'system');
    return { success: true, data };
  }

  @Delete('arrears/configs/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an arrear configuration' })
  async deleteArrearConfig(@Param('id') id: string) {
    await this.hrService.deleteArrearConfig(id);
    return { success: true };
  }

  // ── Financial Cycles ──────────────────────────────────────────────────────────

  @Get('financial-cycles')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List financial cycles' })
  async getFinancialCycles(@Query('page') page = '1', @Query('take') take = String(PAGINATION_DEFAULT_LIMIT), @Query('isActive') isActive?: string) {
    const result = await this.hrService.findFinancialCycles({ page: parseInt(page, 10), limit: parseInt(take, 10), isActive: isActive === 'true' });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('financial-cycles/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a financial cycle by ID' })
  async getFinancialCycle(@Param('id') id: string) {
    const data = await this.hrService.findFinancialCycle(id);
    return { success: true, data };
  }

  @Post('financial-cycles')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a financial cycle' })
  async createFinancialCycle(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createFinancialCycle(body);
    return { success: true, data };
  }

  @Patch('financial-cycles/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a financial cycle' })
  async updateFinancialCycle(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateFinancialCycle(id, body);
    return { success: true, data };
  }

  @Delete('financial-cycles/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a financial cycle' })
  async deleteFinancialCycle(@Param('id') id: string) {
    await this.hrService.deleteFinancialCycle(id);
    return { success: true };
  }

  // ── Business Loans ────────────────────────────────────────────────────────────

  @Get('loans/business')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List business loans' })
  async getBusinessLoans(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('status') status?: string,
    @Query('customerId') customerId?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findBusinessLoans({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, status, customerId });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('loans/business/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a business loan by ID' })
  async getBusinessLoan(@Param('id') id: string) {
    const data = await this.hrService.findBusinessLoan(id);
    return { success: true, data };
  }

  @Post('loans/business')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a business loan' })
  async createBusinessLoan(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createBusinessLoan(body);
    return { success: true, data };
  }

  @Patch('loans/business/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a business loan' })
  async updateBusinessLoan(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateBusinessLoan(id, body);
    return { success: true, data };
  }

  @Delete('loans/business/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a business loan' })
  async deleteBusinessLoan(@Param('id') id: string) {
    await this.hrService.deleteBusinessLoan(id);
    return { success: true };
  }

  // ── Loan Requests (Employee Loans/Advances) ────────────────────────────────────

  @Get('loans/requests')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List employee loan/advance requests' })
  async getLoanRequests(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('employeeId') employeeId?: string,
    @Query('category') category?: string,
    @Query('status') status?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findLoanRequests({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, employeeId, category, status });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('loans/requests/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a loan request by ID' })
  async getLoanRequest(@Param('id') id: string) {
    const data = await this.hrService.findLoanRequest(id);
    return { success: true, data };
  }

  @Post('loans/requests')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a loan/advance request' })
  async createLoanRequest(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createLoanRequest(body);
    return { success: true, data };
  }

  @Patch('loans/requests/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a loan request' })
  async updateLoanRequest(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateLoanRequest(id, body);
    return { success: true, data };
  }

  @Patch('loans/requests/:id/approve')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @Permissions('payroll:approve')
  @CheckPolicy('payroll:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a loan request' })
  async approveLoanRequest(@Param('id') id: string, @Request() req: any) {
    const data = await this.hrService.approveLoanRequest(id, req?.user?.userId ?? 'system');
    return { success: true, data };
  }

  @Delete('loans/requests/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a loan request' })
  async deleteLoanRequest(@Param('id') id: string) {
    await this.hrService.deleteLoanRequest(id);
    return { success: true };
  }

  // ── Other Payment Heads ────────────────────────────────────────────────────────

  @Get('other-payment-heads')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List other payment heads' })
  async getOtherPaymentHeads(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('isActive') isActive?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findOtherPaymentHeads({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, isActive: isActive === 'true' });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('other-payment-heads/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get an other payment head by ID' })
  async getOtherPaymentHead(@Param('id') id: string) {
    const data = await this.hrService.findOtherPaymentHead(id);
    return { success: true, data };
  }

  @Post('other-payment-heads')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an other payment head' })
  async createOtherPaymentHead(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createOtherPaymentHead(body);
    return { success: true, data };
  }

  @Patch('other-payment-heads/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an other payment head' })
  async updateOtherPaymentHead(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateOtherPaymentHead(id, body);
    return { success: true, data };
  }

  @Delete('other-payment-heads/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an other payment head' })
  async deleteOtherPaymentHead(@Param('id') id: string) {
    await this.hrService.deleteOtherPaymentHead(id);
    return { success: true };
  }

  // ── Other Payments ─────────────────────────────────────────────────────────────

  @Get('other-payments')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List other payments' })
  async getOtherPayments(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('employeeId') employeeId?: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('status') status?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findOtherPayments({
      page: parseInt(page, 10),
      limit: parseInt(take, 10),
      companyId,
      employeeId,
      year: year ? parseInt(year, 10) : undefined,
      month: month ? parseInt(month, 10) : undefined,
      status,
    });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('other-payments/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get an other payment by ID' })
  async getOtherPayment(@Param('id') id: string) {
    const data = await this.hrService.findOtherPayment(id);
    return { success: true, data };
  }

  @Post('other-payments')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an other payment' })
  async createOtherPayment(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createOtherPayment(body);
    return { success: true, data };
  }

  @Patch('other-payments/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an other payment' })
  async updateOtherPayment(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updateOtherPayment(id, body);
    return { success: true, data };
  }

  @Patch('other-payments/:id/approve')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @Permissions('payroll:approve')
  @CheckPolicy('payroll:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve an other payment' })
  async approveOtherPayment(@Param('id') id: string, @Request() req: any) {
    const data = await this.hrService.approveOtherPayment(id, req?.user?.userId ?? 'system');
    return { success: true, data };
  }

  @Delete('other-payments/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an other payment' })
  async deleteOtherPayment(@Param('id') id: string) {
    await this.hrService.deleteOtherPayment(id);
    return { success: true };
  }

  // ── Payroll Settings / Features ────────────────────────────────────────────────

  @Get('settings/features')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get payroll feature settings' })
  async getPayrollFeatures() {
    const data = await this.hrService.getPayrollFeatures();
    return { success: true, data };
  }

  @Patch('settings/features')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update payroll feature settings' })
  async updatePayrollFeatures(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.updatePayrollFeatures(body);
    return { success: true, data };
  }

  // ── Pay Commissions ────────────────────────────────────────────────────────────

  @Get('pay-commissions')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List pay commissions' })
  async getPayCommissions(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('isActive') isActive?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findPayCommissions({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, isActive: isActive === 'true' });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('pay-commissions/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a pay commission by ID' })
  async getPayCommission(@Param('id') id: string) {
    const data = await this.hrService.findPayCommission(id);
    return { success: true, data };
  }

  @Post('pay-commissions')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a pay commission' })
  async createPayCommission(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createPayCommission(body);
    return { success: true, data };
  }

  @Patch('pay-commissions/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a pay commission' })
  async updatePayCommission(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updatePayCommission(id, body);
    return { success: true, data };
  }

  @Delete('pay-commissions/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a pay commission' })
  async deletePayCommission(@Param('id') id: string) {
    await this.hrService.deletePayCommission(id);
    return { success: true };
  }

  // ── Pay Bands ────────────────────────────────────────────────────────────────

  @Get('pay-bands')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List pay bands' })
  async getPayBands(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('commissionId') commissionId?: string,
    @Query('isActive') isActive?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findPayBands({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, commissionId, isActive: isActive === 'true' });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('pay-bands/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a pay band by ID' })
  async getPayBand(@Param('id') id: string) {
    const data = await this.hrService.findPayBand(id);
    return { success: true, data };
  }

  @Post('pay-bands')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a pay band' })
  async createPayBand(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createPayBand(body);
    return { success: true, data };
  }

  @Patch('pay-bands/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a pay band' })
  async updatePayBand(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updatePayBand(id, body);
    return { success: true, data };
  }

  @Delete('pay-bands/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a pay band' })
  async deletePayBand(@Param('id') id: string) {
    await this.hrService.deletePayBand(id);
    return { success: true };
  }

  // ── Payroll Entry Groups ───────────────────────────────────────────────────────

  @Get('entry-groups')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List payroll entry groups' })
  async getPayrollEntryGroups(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('isActive') isActive?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findPayrollEntryGroups({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, isActive: isActive === 'true' });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('entry-groups/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a payroll entry group by ID' })
  async getPayrollEntryGroup(@Param('id') id: string) {
    const data = await this.hrService.findPayrollEntryGroup(id);
    return { success: true, data };
  }

  @Post('entry-groups')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a payroll entry group' })
  async createPayrollEntryGroup(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createPayrollEntryGroup(body);
    return { success: true, data };
  }

  @Patch('entry-groups/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a payroll entry group' })
  async updatePayrollEntryGroup(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updatePayrollEntryGroup(id, body);
    return { success: true, data };
  }

  @Delete('entry-groups/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a payroll entry group' })
  async deletePayrollEntryGroup(@Param('id') id: string) {
    await this.hrService.deletePayrollEntryGroup(id);
    return { success: true };
  }

  // ── PF Subscriptions ───────────────────────────────────────────────────────────

  @Get('pf-subscriptions')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List PF subscriptions' })
  async getPfSubscriptions(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('isActive') isActive?: string,
  ) {
    const companyId = cid(h, req);
    const result = await this.hrService.findPfSubscriptions({ page: parseInt(page, 10), limit: parseInt(take, 10), companyId, isActive: isActive === 'true' });
    return { success: true, data: { data: result.data, pagination: { total: result.total, page: result.page, take: result.limit, pages: result.totalPages } } };
  }

  @Get('pf-subscriptions/:id')
  @Roles('ADMIN', 'HR', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a PF subscription by ID' })
  async getPfSubscription(@Param('id') id: string) {
    const data = await this.hrService.findPfSubscription(id);
    return { success: true, data };
  }

  @Post('pf-subscriptions')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a PF subscription' })
  async createPfSubscription(@Body() body: Record<string, unknown>) {
    const data = await this.hrService.createPfSubscription(body);
    return { success: true, data };
  }

  @Patch('pf-subscriptions/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a PF subscription' })
  async updatePfSubscription(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.hrService.updatePfSubscription(id, body);
    return { success: true, data };
  }

  @Delete('pf-subscriptions/:id')
  @Roles('ADMIN', 'HR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a PF subscription' })
  async deletePfSubscription(@Param('id') id: string) {
    await this.hrService.deletePfSubscription(id);
    return { success: true };
  }
}

/**
 * HrService — Prisma-backed HR domain operations.
 *
 * Covers: employees, departments, payroll records, leaves, attendance,
 * and reimbursement claims. All error logging uses NestJS Logger, not
 * console.error, so output is properly formatted and filterable.
 */
import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';

import { PrismaService } from '../common/prisma.service';

@Injectable()
export class HrService {
  private readonly logger = new Logger(HrService.name);
  constructor(private readonly prisma: PrismaService) {}

  // ── Employees ──────────────────────────────────────────────────────────────

  async findEmployees(query: {
    page?: number; limit?: number;
    departmentId?: string; companyId?: string; status?: string;
  }) {
    const page  = Number(query.page)  || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip  = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.companyId)    where.companyId    = query.companyId;

    const [data, total] = await Promise.all([
      this.prisma.employee.findMany({ where, skip, take: limit, orderBy: { firstName: 'asc' } }),
      this.prisma.employee.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findEmployee(id: string) {
    const employee = await this.prisma.employee.findUnique({ where: { id } });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async createEmployee(data: Record<string, unknown>) {
    return this.prisma.employee.create({ data: data as any });
  }

  async updateEmployee(id: string, data: Record<string, unknown>) {
    try {
      return await this.prisma.employee.update({ where: { id }, data: data as any });
    } catch (e) {
      this.logger.warn(`Failed to update employee ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Employee not found');
    }
  }

  async removeEmployee(id: string) {
    try {
      return await this.prisma.employee.delete({ where: { id } });
    } catch (e) {
      this.logger.warn(`Failed to delete employee ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Employee not found');
    }
  }

  // ── Departments ────────────────────────────────────────────────────────────

  async findDepartments(query: { page?: number; limit?: number; companyId?: string }) {
    const page  = Number(query.page)  || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip  = (page - 1) * limit;
    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;

    const [data, total] = await Promise.all([
      this.prisma.department.findMany({ where, skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.department.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findDepartment(id: string) {
    const department = await this.prisma.department.findUnique({ where: { id } });
    if (!department) throw new NotFoundException('Department not found');
    return department;
  }

  async createDepartment(data: Record<string, unknown>) {
    return this.prisma.department.create({ data: data as any });
  }

  async updateDepartment(id: string, data: Record<string, unknown>) {
    try {
      return await this.prisma.department.update({ where: { id }, data: data as any });
    } catch (e) {
      this.logger.warn(`Failed to update department ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Department not found');
    }
  }

  async removeDepartment(id: string) {
    try {
      return await this.prisma.department.delete({ where: { id } });
    } catch (e) {
      this.logger.warn(`Failed to delete department ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Department not found');
    }
  }

  // ── Payroll ────────────────────────────────────────────────────────────────

  async findPayrollRecords(query: {
    page?: number; limit?: number;
    companyId?: string; employeeId?: string;
    year?: number; month?: number; status?: string;
  }) {
    const page  = Number(query.page)  || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip  = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId)  where.companyId  = query.companyId;
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.year)       where.year       = Number(query.year);
    if (query.month)      where.month      = Number(query.month);
    if (query.status)     where.status     = query.status;

    const [data, total] = await Promise.all([
      this.prisma.payrollRecord.findMany({
        where, skip, take: limit,
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        include: { employee: { select: { firstName: true, lastName: true, employeeId: true } } },
      }),
      this.prisma.payrollRecord.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPayrollRecord(id: string) {
    const record = await this.prisma.payrollRecord.findUnique({
      where: { id },
      include: { employee: true },
    });
    if (!record) throw new NotFoundException('Payroll record not found');
    return record;
  }

  async createPayrollRecord(data: Record<string, unknown>) {
    return this.prisma.payrollRecord.create({ data: data as any });
  }

  async updatePayrollRecord(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.payrollRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Payroll record not found');
    return this.prisma.payrollRecord.update({ where: { id }, data: data as any });
  }

  async approvePayrollRecord(id: string, approvedBy: string) {
    const existing = await this.prisma.payrollRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Payroll record not found');
    return this.prisma.payrollRecord.update({
      where: { id },
      data: { status: 'APPROVED', approvedBy, approvedAt: new Date() },
    });
  }

  // ── Leaves ─────────────────────────────────────────────────────────────────

  async findLeaves(query: {
    page?: number; limit?: number;
    companyId?: string; employeeId?: string; status?: string; type?: string;
  }) {
    const page  = Number(query.page)  || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip  = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId)  where.employee  = { companyId: query.companyId };
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.status)     where.status     = query.status;
    if (query.type)       where.type       = query.type;

    const [data, total] = await Promise.all([
      this.prisma.leave.findMany({
        where, skip, take: limit,
        orderBy: { startDate: 'desc' },
        include: { employee: { select: { firstName: true, lastName: true, employeeId: true } } },
      }),
      this.prisma.leave.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findLeave(id: string) {
    const leave = await this.prisma.leave.findUnique({ where: { id }, include: { employee: true } });
    if (!leave) throw new NotFoundException('Leave record not found');
    return leave;
  }

  async createLeave(data: Record<string, unknown>) {
    return this.prisma.leave.create({ data: data as any });
  }

  async updateLeave(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.leave.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Leave record not found');
    return this.prisma.leave.update({ where: { id }, data: data as any });
  }

  async approveLeave(id: string, approvedBy: string) {
    const existing = await this.prisma.leave.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Leave record not found');
    return this.prisma.leave.update({
      where: { id },
      data: { status: 'APPROVED', approvedBy } as any,
    });
  }

  async rejectLeave(id: string, rejectedBy: string, _reason?: string) {
    const existing = await this.prisma.leave.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Leave record not found');
    return this.prisma.leave.update({
      where: { id },
      data: { status: 'REJECTED', approvedBy: rejectedBy } as any,
    });
  }

  async deleteLeave(id: string) {
    const existing = await this.prisma.leave.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Leave record not found');
    return this.prisma.leave.delete({ where: { id } });
  }

  // ── Attendance ─────────────────────────────────────────────────────────────

  async findAttendance(query: {
    page?: number; limit?: number;
    companyId?: string; employeeId?: string;
    dateFrom?: string; dateTo?: string;
  }) {
    const page  = Number(query.page)  || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip  = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId)  where.employee   = { companyId: query.companyId };
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.dateFrom || query.dateTo) {
      const checkIn: Record<string, unknown> = {};
      if (query.dateFrom) checkIn.gte = new Date(query.dateFrom);
      if (query.dateTo)   checkIn.lte = new Date(query.dateTo);
      where.checkIn = checkIn;
    }

    const [data, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where, skip, take: limit,
        orderBy: { checkIn: 'desc' },
        include: { employee: { select: { firstName: true, lastName: true, employeeId: true } } },
      }),
      this.prisma.attendance.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findAttendanceRecord(id: string) {
    const record = await this.prisma.attendance.findUnique({ where: { id }, include: { employee: true } });
    if (!record) throw new NotFoundException('Attendance record not found');
    return record;
  }

  async createAttendance(data: Record<string, unknown>) {
    return this.prisma.attendance.create({ data: data as any });
  }

  async updateAttendance(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.attendance.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Attendance record not found');
    return this.prisma.attendance.update({ where: { id }, data: data as any });
  }

  async deleteAttendance(id: string) {
    const existing = await this.prisma.attendance.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Attendance record not found');
    return this.prisma.attendance.delete({ where: { id } });
  }

  // ── Reimbursements ─────────────────────────────────────────────────────────

  async findReimbursements(query: {
    page?: number; limit?: number;
    companyId?: string; employeeId?: string; status?: string;
  }) {
    const page  = Number(query.page)  || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip  = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId)  where.companyId  = query.companyId;
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.status)     where.status     = query.status;

    const [data, total] = await Promise.all([
      this.prisma.reimbursementClaim.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: { employee: { select: { firstName: true, lastName: true, employeeId: true } } },
      }),
      this.prisma.reimbursementClaim.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findReimbursement(id: string) {
    const claim = await this.prisma.reimbursementClaim.findUnique({ where: { id }, include: { employee: true } });
    if (!claim) throw new NotFoundException('Reimbursement claim not found');
    return claim;
  }

  async createReimbursement(data: Record<string, unknown>) {
    return this.prisma.reimbursementClaim.create({ data: data as any });
  }

  async updateReimbursement(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.reimbursementClaim.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Reimbursement claim not found');
    return this.prisma.reimbursementClaim.update({ where: { id }, data: data as any });
  }

  async approveReimbursement(id: string, approvedBy: string) {
    const existing = await this.prisma.reimbursementClaim.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Reimbursement claim not found');
    return this.prisma.reimbursementClaim.update({
      where: { id },
      data: { status: 'APPROVED', approvedBy, approvedAt: new Date() },
    });
  }

  async deleteReimbursement(id: string) {
    const existing = await this.prisma.reimbursementClaim.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Reimbursement claim not found');
    return this.prisma.reimbursementClaim.delete({ where: { id } });
  }

  // ── Arrear Types ──────────────────────────────────────────────────────────────

  async findArrearTypes(query: { page?: number; limit?: number; companyId?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.arrearType.findMany({ where: { isActive: true }, skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.arrearType.count({ where: { isActive: true } }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findArrearType(id: string) {
    const item = await this.prisma.arrearType.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Arrear type not found');
    return item;
  }

  async createArrearType(data: Record<string, unknown>) {
    return this.prisma.arrearType.create({ data: data as any });
  }

  async updateArrearType(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.arrearType.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Arrear type not found');
    return this.prisma.arrearType.update({ where: { id }, data: data as any });
  }

  async deleteArrearType(id: string) {
    const existing = await this.prisma.arrearType.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Arrear type not found');
    return this.prisma.arrearType.delete({ where: { id } });
  }

  // ── Arrear Configs ─────────────────────────────────────────────────────────────

  async findArrearConfigs(query: { page?: number; limit?: number; companyId?: string; employeeId?: string; arrearTypeId?: string; status?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.arrearTypeId) where.arrearTypeId = query.arrearTypeId;
    if (query.status) where.status = query.status;

    const [data, total] = await Promise.all([
      this.prisma.arrearConfig.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { arrearType: true, employee: { select: { firstName: true, lastName: true, employeeId: true } } } }),
      this.prisma.arrearConfig.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findArrearConfig(id: string) {
    const item = await this.prisma.arrearConfig.findUnique({ where: { id }, include: { arrearType: true, employee: true } });
    if (!item) throw new NotFoundException('Arrear config not found');
    return item;
  }

  async createArrearConfig(data: Record<string, unknown>) {
    return this.prisma.arrearConfig.create({ data: data as any });
  }

  async updateArrearConfig(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.arrearConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Arrear config not found');
    return this.prisma.arrearConfig.update({ where: { id }, data: data as any });
  }

  async approveArrearConfig(id: string, approvedBy: string) {
    const existing = await this.prisma.arrearConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Arrear config not found');
    return this.prisma.arrearConfig.update({ where: { id }, data: { status: 'APPROVED', approvedBy, approvedAt: new Date() } });
  }

  async deleteArrearConfig(id: string) {
    const existing = await this.prisma.arrearConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Arrear config not found');
    return this.prisma.arrearConfig.delete({ where: { id } });
  }

  // ── Financial Cycles ───────────────────────────────────────────────────────────

  async findFinancialCycles(query: { page?: number; limit?: number; isActive?: boolean }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [data, total] = await Promise.all([
      this.prisma.financialCycle.findMany({ where, skip, take: limit, orderBy: { startYear: 'desc' } }),
      this.prisma.financialCycle.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findFinancialCycle(id: string) {
    const item = await this.prisma.financialCycle.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Financial cycle not found');
    return item;
  }

  async createFinancialCycle(data: Record<string, unknown>) {
    return this.prisma.financialCycle.create({ data: data as any });
  }

  async updateFinancialCycle(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.financialCycle.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Financial cycle not found');
    return this.prisma.financialCycle.update({ where: { id }, data: data as any });
  }

  async deleteFinancialCycle(id: string) {
    const existing = await this.prisma.financialCycle.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Financial cycle not found');
    return this.prisma.financialCycle.delete({ where: { id } });
  }

  // ── Business Loans ─────────────────────────────────────────────────────────────

  async findBusinessLoans(query: { page?: number; limit?: number; companyId?: string; status?: string; customerId?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;

    const [data, total] = await Promise.all([
      this.prisma.businessLoan.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { customer: true, partnership: true } }),
      this.prisma.businessLoan.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findBusinessLoan(id: string) {
    const item = await this.prisma.businessLoan.findUnique({ where: { id }, include: { customer: true, partnership: true, loanRepayment: true } });
    if (!item) throw new NotFoundException('Business loan not found');
    return item;
  }

  async createBusinessLoan(data: Record<string, unknown>) {
    return this.prisma.businessLoan.create({ data: data as any });
  }

  async updateBusinessLoan(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.businessLoan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Business loan not found');
    return this.prisma.businessLoan.update({ where: { id }, data: data as any });
  }

  async deleteBusinessLoan(id: string) {
    const existing = await this.prisma.businessLoan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Business loan not found');
    return this.prisma.businessLoan.delete({ where: { id } });
  }

  // ── Loan Requests (Employee Loans/Advances) ────────────────────────────────────

  async findLoanRequests(query: { page?: number; limit?: number; companyId?: string; employeeId?: string; category?: string; status?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.category) where.category = query.category;
    if (query.status) where.status = query.status;

    const [data, total] = await Promise.all([
      this.prisma.loanRequest.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { employee: { select: { firstName: true, lastName: true, employeeId: true } } } }),
      this.prisma.loanRequest.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findLoanRequest(id: string) {
    const item = await this.prisma.loanRequest.findUnique({ where: { id }, include: { employee: true } });
    if (!item) throw new NotFoundException('Loan request not found');
    return item;
  }

  async createLoanRequest(data: Record<string, unknown>) {
    return this.prisma.loanRequest.create({ data: data as any });
  }

  async updateLoanRequest(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.loanRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Loan request not found');
    return this.prisma.loanRequest.update({ where: { id }, data: data as any });
  }

  async approveLoanRequest(id: string, approvedBy: string) {
    const existing = await this.prisma.loanRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Loan request not found');
    return this.prisma.loanRequest.update({ where: { id }, data: { status: 'APPROVED', approvedBy, approvedAt: new Date() } });
  }

  async deleteLoanRequest(id: string) {
    const existing = await this.prisma.loanRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Loan request not found');
    return this.prisma.loanRequest.delete({ where: { id } });
  }

  // ── Other Payment Heads ────────────────────────────────────────────────────────

  async findOtherPaymentHeads(query: { page?: number; limit?: number; companyId?: string; isActive?: boolean }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [data, total] = await Promise.all([
      this.prisma.otherPaymentHead.findMany({ where, skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.otherPaymentHead.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOtherPaymentHead(id: string) {
    const item = await this.prisma.otherPaymentHead.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Other payment head not found');
    return item;
  }

  async createOtherPaymentHead(data: Record<string, unknown>) {
    return this.prisma.otherPaymentHead.create({ data: data as any });
  }

  async updateOtherPaymentHead(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.otherPaymentHead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Other payment head not found');
    return this.prisma.otherPaymentHead.update({ where: { id }, data: data as any });
  }

  async deleteOtherPaymentHead(id: string) {
    const existing = await this.prisma.otherPaymentHead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Other payment head not found');
    return this.prisma.otherPaymentHead.delete({ where: { id } });
  }

  // ── Other Payments ─────────────────────────────────────────────────────────────

  async findOtherPayments(query: { page?: number; limit?: number; companyId?: string; employeeId?: string; year?: number; month?: number; status?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.year) where.year = query.year;
    if (query.month) where.month = query.month;
    if (query.status) where.status = query.status;

    const [data, total] = await Promise.all([
      this.prisma.otherPayment.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { employee: { select: { firstName: true, lastName: true, employeeId: true } } } }),
      this.prisma.otherPayment.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOtherPayment(id: string) {
    const item = await this.prisma.otherPayment.findUnique({ where: { id }, include: { employee: true } });
    if (!item) throw new NotFoundException('Other payment not found');
    return item;
  }

  async createOtherPayment(data: Record<string, unknown>) {
    return this.prisma.otherPayment.create({ data: data as any });
  }

  async updateOtherPayment(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.otherPayment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Other payment not found');
    return this.prisma.otherPayment.update({ where: { id }, data: data as any });
  }

  async approveOtherPayment(id: string, approvedBy: string) {
    const existing = await this.prisma.otherPayment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Other payment not found');
    return this.prisma.otherPayment.update({ where: { id }, data: { status: 'APPROVED', approvedBy } });
  }

  async deleteOtherPayment(id: string) {
    const existing = await this.prisma.otherPayment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Other payment not found');
    return this.prisma.otherPayment.delete({ where: { id } });
  }

  // ── Payroll Settings / Features ────────────────────────────────────────────────

  async getPayrollFeatures() {
    // Return default feature settings - can be extended to use a settings table
    return {
      showPfEmployerOnSlip: false,
      showPayBandOnSlip: false,
      sendSlipByMail: false,
      autoTaxCalculation: true,
    };
  }

  async updatePayrollFeatures(data: Record<string, unknown>) {
    // For now, just return the updated settings - in production, persist to a settings table
    return data;
  }

  // ── Pay Commissions ────────────────────────────────────────────────────────────

  async findPayCommissions(query: { page?: number; limit?: number; companyId?: string; isActive?: boolean }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [data, total] = await Promise.all([
      this.prisma.payCommission.findMany({ where, skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.payCommission.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPayCommission(id: string) {
    const item = await this.prisma.payCommission.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Pay commission not found');
    return item;
  }

  async createPayCommission(data: Record<string, unknown>) {
    return this.prisma.payCommission.create({ data: data as any });
  }

  async updatePayCommission(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.payCommission.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pay commission not found');
    return this.prisma.payCommission.update({ where: { id }, data: data as any });
  }

  async deletePayCommission(id: string) {
    const existing = await this.prisma.payCommission.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pay commission not found');
    return this.prisma.payCommission.delete({ where: { id } });
  }

  // ── Pay Bands ────────────────────────────────────────────────────────────────

  async findPayBands(query: { page?: number; limit?: number; companyId?: string; commissionId?: string; isActive?: boolean }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.commissionId) where.commissionId = query.commissionId;
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [data, total] = await Promise.all([
      this.prisma.payBand.findMany({ where, skip, take: limit, orderBy: { name: 'asc' }, include: { commission: true } }),
      this.prisma.payBand.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPayBand(id: string) {
    const item = await this.prisma.payBand.findUnique({ where: { id }, include: { commission: true } });
    if (!item) throw new NotFoundException('Pay band not found');
    return item;
  }

  async createPayBand(data: Record<string, unknown>) {
    return this.prisma.payBand.create({ data: data as any });
  }

  async updatePayBand(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.payBand.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pay band not found');
    return this.prisma.payBand.update({ where: { id }, data: data as any });
  }

  async deletePayBand(id: string) {
    const existing = await this.prisma.payBand.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pay band not found');
    return this.prisma.payBand.delete({ where: { id } });
  }

  // ── Payroll Entry Groups ───────────────────────────────────────────────────────

  async findPayrollEntryGroups(query: { page?: number; limit?: number; companyId?: string; isActive?: boolean }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [data, total] = await Promise.all([
      this.prisma.payrollEntryGroup.findMany({ where, skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.payrollEntryGroup.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPayrollEntryGroup(id: string) {
    const item = await this.prisma.payrollEntryGroup.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Payroll entry group not found');
    return item;
  }

  async createPayrollEntryGroup(data: Record<string, unknown>) {
    return this.prisma.payrollEntryGroup.create({ data: data as any });
  }

  async updatePayrollEntryGroup(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.payrollEntryGroup.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Payroll entry group not found');
    return this.prisma.payrollEntryGroup.update({ where: { id }, data: data as any });
  }

  async deletePayrollEntryGroup(id: string) {
    const existing = await this.prisma.payrollEntryGroup.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Payroll entry group not found');
    return this.prisma.payrollEntryGroup.delete({ where: { id } });
  }

  // ── PF Subscriptions ───────────────────────────────────────────────────────────

  async findPfSubscriptions(query: { page?: number; limit?: number; companyId?: string; isActive?: boolean }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [data, total] = await Promise.all([
      this.prisma.pfSubscription.findMany({ where, skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.pfSubscription.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPfSubscription(id: string) {
    const item = await this.prisma.pfSubscription.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('PF subscription not found');
    return item;
  }

  async createPfSubscription(data: Record<string, unknown>) {
    return this.prisma.pfSubscription.create({ data: data as any });
  }

  async updatePfSubscription(id: string, data: Record<string, unknown>) {
    const existing = await this.prisma.pfSubscription.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('PF subscription not found');
    return this.prisma.pfSubscription.update({ where: { id }, data: data as any });
  }

  async deletePfSubscription(id: string) {
    const existing = await this.prisma.pfSubscription.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('PF subscription not found');
    return this.prisma.pfSubscription.delete({ where: { id } });
  }
}

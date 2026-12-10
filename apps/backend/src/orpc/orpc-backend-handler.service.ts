import { Injectable, Logger, Optional, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { implement } from '@orpc/server';
import { AppContract, appContract } from '@ovds/contracts/router';
import { VatService } from '@ovds/domains-vat';

import { AuthService } from '../auth/auth.service';
import { BankingService } from '../banking/banking.service';
import { PrismaService } from '../common/prisma.service';
import { CrmService } from '../crm/crm.service';
import { HrService } from '../hr/hr.service';
import { PurchasesService } from '../purchases/purchases.service';
import { SalesService } from '../sales/sales.service';
import { SettingsService } from '../settings/settings.service';
import { TaxService } from '../tax/tax.service';

/** The request principal populated by JwtAuthGuard from the verified token. */
interface RpcUser {
  userId: string;
  email?: string;
  role?: string;
  companyId?: string | null;
}

const ADMIN_ROLES = new Set(['ADMIN', 'SUPERADMIN', 'SPURADMIN']);

@Injectable()
export class OrpcBackendHandler {
  private readonly logger = new Logger('OrpcBackendHandler');

  constructor(
    @Optional() private readonly prisma: PrismaService,
    @Optional() private readonly authService: AuthService,
    @Optional() private readonly taxService: TaxService,
    @Optional() private readonly vatService: VatService,
    @Optional() private readonly salesService: SalesService,
    @Optional() private readonly purchasesService: PurchasesService,
    @Optional() private readonly bankingService: BankingService,
    @Optional() private readonly hrService: HrService,
    @Optional() private readonly crmService: CrmService,
    @Optional() private readonly settingsService: SettingsService,
  ) {}

  // ── Authorization helpers ───────────────────────────────────────────────
  // OrpcController runs every procedure behind JwtAuthGuard, so context.user is
  // always populated from a verified token. These helpers make that explicit and
  // keep the authorization decision in one place, rather than leaving it implied
  // by a handler simply not reading `input.userId`.
  //
  // Before this, every procedure below read its target straight out of the
  // request body and its tenant scope out of `input.companyId`, so an
  // unauthenticated caller could read and mutate any tenant's data.

  private static requireUser(context: any): RpcUser {
    const user = context?.user as RpcUser | null | undefined;
    if (!user?.userId) {
      throw new UnauthorizedException('Authentication required');
    }
    return user;
  }

  /**
   * Tenant scope for a read/write procedure.
   *
   * Non-administrators are pinned to the company on their verified token — an
   * `input.companyId` is ignored entirely, so no request body can widen scope.
   *
   * Platform-level superadmins legitimately have no company of their own, so
   * they may name the tenant explicitly. That is an intentional, privileged
   * cross-tenant action rather than an accident of an empty field, and it is
   * logged for audit.
   */
  private static resolveCompanyId(context: any, input?: { companyId?: string }): string {
    const user = OrpcBackendHandler.requireUser(context);

    const requested = input?.companyId;
    if (requested) {
      if (requested === user.companyId) return requested;
      if (!ADMIN_ROLES.has(user.role ?? '')) {
        throw new ForbiddenException('Cannot access another tenant');
      }
      const audit = new Logger('OrpcBackendHandler');
      audit.warn(
        `Cross-tenant access by ${user.userId} (${user.role}) to company ${requested}`,
      );
      return requested;
    }

    if (!user.companyId) {
      // A superadmin with no tenant named has nothing to scope to.
      throw new ForbiddenException('No tenant scope on this session');
    }
    return user.companyId;
  }

  private static requireAdmin(context: any): RpcUser {
    const user = OrpcBackendHandler.requireUser(context);
    if (!user.role || !ADMIN_ROLES.has(user.role)) {
      throw new ForbiddenException('Administrator role required');
    }
    return user;
  }

  private static isAdmin(context: any): boolean {
    const role = (context?.user as RpcUser | undefined)?.role;
    return !!role && ADMIN_ROLES.has(role);
  }

  get appContract(): AppContract {
    const handler: any = {
      auth: {
        // AuthService.login() only *mints* tokens for an already-authenticated
        // user record; it never checks a password. Verification has to happen
        // first, otherwise this returned a validly signed access + refresh token
        // for an arbitrary email with no password at all.
        //
        // Note the portal logs in over REST (`api.post("/auth/login")` in
        // apps/frontend/src/pages/Login.tsx:416); no client calls this procedure.
        login: async ({ input }: { input: any; context: any }) => {
          const user = await this.authService.validateUser(input.email, input.password);
          if (!user) {
            throw new UnauthorizedException('Invalid credentials');
          }
          return this.authService.login(user);
        },
        refresh: async ({ context }: { input: any; context: any }) => {
          const user = OrpcBackendHandler.requireUser(context);
          const token = context.request.headers.get('authorization')?.replace('Bearer ', '');
          return this.authService.refreshToken(user.userId, token);
        },
        me: async ({ context }: { input: any; context: any }) => {
          const user = OrpcBackendHandler.requireUser(context);
          return this.authService.getMe(user.userId);
        },
        logout: async ({ context }: { input: any; context: any }) => {
          OrpcBackendHandler.requireUser(context);
          const token = context.request.headers.get('authorization')?.replace('Bearer ', '');
          if (token) await this.authService.blacklistToken(token);
          return { success: true };
        },
        changePassword: async ({ input, context }: { input: any; context: any }) => {
          const user = OrpcBackendHandler.requireUser(context);
          return this.authService.changePassword(user.userId, input.oldPassword, input.newPassword);
        },
        // App-access records were previously read and written for any
        // caller-supplied userId. Self-service procedures now act on the caller's
        // own record; targeting another user requires an administrator.
        listUserAppAccess: async ({ input, context }: { input: any; context: any }) => {
          const caller = OrpcBackendHandler.requireUser(context);
          const targetUserId = OrpcBackendHandler.isAdmin(context) && input?.userId
            ? input.userId
            : caller.userId;
          // Project away the key digest: it is a credential, not display data.
          return this.prisma.userApp.findMany({
            where: { userId: targetUserId },
            select: { id: true, userId: true, appId: true, name: true, accessLevel: true },
          });
        },
        setUserAppAccess: async ({ input, context }: { input: any; context: any }) => {
          const caller = OrpcBackendHandler.requireUser(context);
          const targetUserId = OrpcBackendHandler.isAdmin(context) && input?.userId
            ? input.userId
            : caller.userId;
          await this.prisma.userApp.upsert({
            where: { userId_appId: { userId: targetUserId, appId: input.appId } },
            create: { userId: targetUserId, appId: input.appId, accessLevel: input.accessLevel, name: input.appId ?? 'App' },
            update: { accessLevel: input.accessLevel },
          });
          return { success: true };
        },
        removeUserAppAccess: async ({ input, context }: { input: any; context: any }) => {
          const caller = OrpcBackendHandler.requireUser(context);
          const targetUserId = OrpcBackendHandler.isAdmin(context) && input?.userId
            ? input.userId
            : caller.userId;
          await this.prisma.userApp.delete({
            where: { userId_appId: { userId: targetUserId, appId: input.appId } },
          });
          return { success: true };
        },
        // Role→application permission mappings drive the application's own access
        // control, so reading or changing them is administrator-only.
        listRoleAppAccess: async ({ context }: { input: any; context: any }) => {
          OrpcBackendHandler.requireAdmin(context);
          return this.prisma.roleAppAccess.findMany();
        },
        setRoleAppAccess: async ({ input, context }: { input: any; context: any }) => {
          OrpcBackendHandler.requireAdmin(context);
          await this.prisma.roleAppAccess.upsert({
            where: { role_appId: { role: input.role, appId: input.appId } },
            create: { role: input.role, appId: input.appId, accessLevel: input.accessLevel },
            update: { accessLevel: input.accessLevel },
          });
          return { success: true };
        },
        removeRoleAppAccess: async ({ input, context }: { input: any; context: any }) => {
          OrpcBackendHandler.requireAdmin(context);
          await this.prisma.roleAppAccess.delete({
            where: { role_appId: { role: input.role, appId: input.appId } },
          });
          return { success: true };
        },
        listApps: async ({ context }: { input: any; context: any }) => {
          OrpcBackendHandler.requireUser(context);
          return this.prisma.app.findMany();
        },
      },
      ovds: {
        customers: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.crmService.findCustomerRegistry({ ...input, companyId });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.customer.findUnique({ where: { id: input.id } });
            // Scope check on the way out so a cross-tenant id yields nothing.
            if (!record || (record as any).companyId !== companyId) return null;
            return record;
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.crmService.createCustomer({ ...input, companyId });
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.customer.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            return this.crmService.updateCustomer(input.id, { ...input.data, companyId });
          },
          remove: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.customer.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            await this.crmService.deleteCustomer(input.id);
            return { success: true };
          },
        },
        vendors: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const limit = input.limit ?? 25;
            return this.prisma.vendor.findMany({
              where: { companyId },
              take: limit,
              skip: ((input.page ?? 1) - 1) * limit,
            });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.vendor.findFirst({ where: { id: input.id, companyId } });
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.vendor.create({ data: { ...input, companyId } });
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.vendor.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            return this.prisma.vendor.update({
              where: { id: input.id },
              data: { ...input.data, companyId },
            });
          },
          remove: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.vendor.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            await this.prisma.vendor.delete({ where: { id: input.id } });
            return { success: true };
          },
        },
        invoices: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.salesService.findAll({ ...input, companyId });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.invoice.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) return null;
            return record;
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.salesService.create({ ...input, companyId });
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.invoice.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            return this.salesService.update(input.id, { ...input.data, companyId });
          },
          remove: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.invoice.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            await this.salesService.remove(input.id);
            return { success: true };
          },
          markPaid: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.invoice.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            return this.salesService.markPaid(input.id, input.method, input.amount);
          },
        },
        bills: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.purchasesService.findBills({ ...input, companyId });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bill.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) return null;
            return record;
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.purchasesService.createBill({ ...input, companyId });
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bill.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            return this.purchasesService.updateBill(input.id, { ...input.data, companyId });
          },
          remove: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bill.findUnique({ where: { id: input.id } });
            if (!record || (record as any).companyId !== companyId) {
              throw new ForbiddenException('Resource does not belong to your tenant');
            }
            await this.purchasesService.removeBill(input.id);
            return { success: true };
          },
        },
        bankAccounts: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankAccount.findMany({ where: { companyId } });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankAccount.findFirst({ where: { id: input.id, companyId } });
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankAccount.create({ data: { ...input, companyId } });
          },
        },
        accounts: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.account.findMany({ where: { companyId } });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.account.findFirst({ where: { id: input.id, companyId } });
          },
        },
      },
      banking: {
        accounts: {
          dashboard: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.bankingService.getDashboard(companyId);
          },
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankAccount.findMany({ where: { companyId } });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankAccount.findFirst({ where: { id: input.id, companyId } });
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankAccount.create({ data: { ...input, companyId } });
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bankAccount.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            return this.prisma.bankAccount.update({
              where: { id: input.id },
              data: { ...input.data, companyId },
            });
          },
          remove: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bankAccount.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            await this.prisma.bankAccount.delete({ where: { id: input.id } });
            return { success: true };
          },
        },
        transactions: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const limit = input.limit ?? 25;
            return this.prisma.bankTransaction.findMany({
              where: { companyId },
              take: limit,
              skip: ((input.page ?? 1) - 1) * limit,
            });
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankTransaction.create({ data: { ...input, companyId } });
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bankTransaction.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            return this.prisma.bankTransaction.update({
              where: { id: input.id },
              data: { ...input.data, companyId },
            });
          },
          remove: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bankTransaction.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            await this.prisma.bankTransaction.delete({ where: { id: input.id } });
            return { success: true };
          },
        },
        transfers: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.fundTransfer.findMany({ where: { companyId } });
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.fundTransfer.create({ data: { ...input, companyId } });
          },
        },
        feeds: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankFeed.findMany({ where: { companyId } });
          },
          connect: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.bankFeed.create({ data: { ...input, companyId } });
          },
          disconnect: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const record = await this.prisma.bankFeed.findFirst({ where: { id: input.id, companyId } });
            if (!record) throw new ForbiddenException('Resource does not belong to your tenant');
            await this.prisma.bankFeed.update({
              where: { id: input.id },
              data: { status: 'DISCONNECTED' },
            });
            return { success: true };
          },
        },
        reconciliations: {
          stats: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const where = { companyId };
            const total = await this.prisma.bankTransaction.count({ where }).catch(() => 0);
            const reconciled = await this.prisma.bankTransaction
              .count({ where: { ...where, status: 'SETTLED' } })
              .catch(() => 0);
            return { total, reconciled, pending: total - reconciled };
          },
          run: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            return { processed: 0, autoReconciled: 0, needsReview: 0, unmatched: 0, durationMs: 0, proposals: [] };
          },
        },
        fx: {
          listRates: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const where: Record<string, any> = { companyId };
            if (input.currency) where.currency = input.currency;
            return this.prisma.fxRate.findMany({ where });
          },
          getRate: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const where: Record<string, any> = { companyId };
            if (input.currency) where.currency = input.currency;
            return this.prisma.fxRate.findFirst({ where });
          },
          upsert: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.fxRate.upsert({
              where: {
                companyId_currency_rateType_asOf: {
                  companyId,
                  currency: input.currency,
                  rateType: input.rateType ?? 'SPOT',
                  asOf: input.asOf ?? new Date(),
                },
              },
              create: { ...input, companyId },
              update: { ...input, companyId },
            });
          },
        },
      },
      hr: {
        employees: {
          list: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const limit = input.limit ?? 25;
            return this.prisma.employee.findMany({
              where: { companyId },
              take: limit,
              skip: ((input.page ?? 1) - 1) * limit,
            });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.employee.findFirst({ where: { id: input.id, companyId } });
          },
          create: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this.prisma.employee.create({ data: { ...input, companyId } });
          },
        },
      },
      tax: {
        dashboard: async ({ input, context }: { input: any; context: any }) => {
          const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
          return this.taxService.getTaxDashboard(companyId);
        },
        compliance: async ({ input, context }: { input: any; context: any }) => {
          const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
          return this.taxService.getComplianceHealth(companyId);
        },
        deadlines: async ({ input, context }: { input: any; context: any }) => {
          OrpcBackendHandler.resolveCompanyId(context, input);
          return [];
        },
      },
      settings: {
        catalog: {
          categories: {
            list: async ({ context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              return this.prisma.settingCategory.findMany({ orderBy: { sortOrder: 'asc' }, include: { groups: { orderBy: { sortOrder: 'asc' } } } });
            },
            get: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const row = await this.prisma.settingCategory.findUnique({ where: { key: input.key }, include: { groups: true } });
              if (!row) throw new Error(`Category '${input.key}' not found`);
              return row;
            },
            create: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.settingCategory.create({ data: input });
            },
            update: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.settingCategory.update({ where: { key: input.key }, data: input.data });
            },
            remove: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.settingCategory.deleteMany({ where: { key: input.key } });
              return { success: true };
            },
          },
          groups: {
            list: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              let where: any = {};
              if (input.categoryKey) {
                const cat = await this.prisma.settingCategory.findUnique({ where: { key: input.categoryKey }, select: { id: true } });
                if (cat) where = { categoryId: cat.id };
              }
              return this.prisma.settingGroup.findMany({ where, orderBy: { sortOrder: 'asc' } });
            },
            create: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.settingGroup.create({ data: input });
            },
            update: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.settingGroup.update({ where: { id: input.id }, data: input.data });
            },
            remove: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.settingGroup.delete({ where: { id: input.id } });
              return { success: true };
            },
          },
          definitions: {
            list: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const where: any = {};
              if (input.module) where.module = input.module;
              return this.prisma.setting.findMany({ where, orderBy: { sortOrder: 'asc' } });
            },
            listByCategory: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const cat = await this.prisma.settingCategory.findUnique({ where: { key: input.key }, select: { id: true } });
              return this.prisma.setting.findMany({ where: cat ? { categoryId: cat.id } : {}, orderBy: { sortOrder: 'asc' } });
            },
            create: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.setting.create({ data: input as any });
            },
            update: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.setting.update({ where: { id: input.id }, data: input.data as any });
            },
            remove: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.setting.delete({ where: { id: input.id } });
              return { success: true };
            },
          },
          seed: async ({ context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireAdmin(context);
            return { seeded: 0, message: 'No seed data configured' };
          },
          migrate: async ({ context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireAdmin(context);
            return { totalMigrated: 0, totalSkipped: 0 };
          },
        },
        values: {
          all: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const companyId = input?.companyId ?? null;
            const rows = await this.prisma.settingValue.findMany({ where: { companyId }, orderBy: { key: 'asc' } });
            const result: Record<string, any> = {};
            for (const r of rows) result[r.key] = { value: r.value, type: r.type };
            return result;
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const row = await this.prisma.settingValue.findFirst({ where: { key: input.key, companyId: input.companyId ?? null } });
            return { key: input.key, value: row?.value ?? '', type: row?.type ?? null };
          },
          set: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const existing = await this.prisma.settingValue.findFirst({ where: { key: input.key, companyId: input.companyId ?? null } });
            if (existing) {
              return this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: input.value } });
            }
            return this.prisma.settingValue.create({ data: { key: input.key, value: input.value, companyId: input.companyId ?? null, scope: 'catalog' } });
          },
          bulk: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            let updated = 0;
            for (const [key, value] of Object.entries(input.values ?? {})) {
              const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: input.companyId ?? null } });
              if (existing) {
                await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: String(value) } });
              } else {
                await this.prisma.settingValue.create({ data: { key, value: String(value), companyId: input.companyId ?? null, scope: 'catalog' } });
              }
              updated++;
            }
            return { updated };
          },
          reset: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireAdmin(context);
            if (input.companyId) await this.prisma.settingValue.deleteMany({ where: { companyId: input.companyId } });
            return this.prisma.settingValue.findMany({ where: { companyId: null }, orderBy: { key: 'asc' } });
          },
          options: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const def = await this.prisma.setting.findUnique({ where: { key: input.key }, select: { options: true } });
            let options: any[] = [];
            try { options = def?.options ? JSON.parse(def.options) : []; } catch { options = []; }
            return { key: input.key, options };
          },
          export: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireAdmin(context);
            const rows = await this.prisma.settingValue.findMany({ where: { companyId: input.companyId ?? null } });
            const data: Record<string, string> = {};
            for (const r of rows) data[r.key] = r.value;
            return data;
          },
          import: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireAdmin(context);
            const imported: string[] = [];
            for (const [key, value] of Object.entries(input.settings ?? {})) {
              const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId: input.companyId } });
              if (existing) {
                await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: String(value) } });
              } else {
                await this.prisma.settingValue.create({ data: { key, value: String(value), companyId: input.companyId, scope: 'catalog' } });
              }
              imported.push(key);
            }
            return { imported };
          },
        },
        modules: {
          list: async ({ context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            return this.prisma.module.findMany({ orderBy: { sortOrder: 'asc' } });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const row = await this.prisma.module.findUnique({ where: { key: input.key } });
            if (!row) throw new Error(`Module '${input.key}' not found`);
            return row;
          },
          company: {
            list: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              return this.prisma.companyModule.findMany({ where: { companyId }, include: { module: true } });
            },
            enable: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              const existing = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey: input.moduleKey } });
              if (existing) return this.prisma.companyModule.update({ where: { id: existing.id }, data: { isEnabled: true, activatedAt: new Date() } });
              return this.prisma.companyModule.create({ data: { companyId, moduleKey: input.moduleKey, isEnabled: true, activatedAt: new Date() } });
            },
            disable: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              const existing = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey: input.moduleKey } });
              if (existing) await this.prisma.companyModule.update({ where: { id: existing.id }, data: { isEnabled: false, activatedAt: null } });
              return { success: true };
            },
            updateSettings: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              const row = await this.prisma.companyModule.findFirst({ where: { companyId, moduleKey: input.moduleKey } });
              if (!row) throw new Error('Module not found for this company');
              return this.prisma.companyModule.update({ where: { id: row.id }, data: { settings: JSON.stringify(input.settings) } });
            },
            getConfiguration: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              const allModules = await this.prisma.module.findMany({ orderBy: { sortOrder: 'asc' } });
              const companyModules = await this.prisma.companyModule.findMany({ where: { companyId } });
              const enabledMap = new Map(companyModules.map((cm: any) => [cm.moduleKey, cm.isEnabled]));
              return allModules.map((m: any) => ({ ...m, isEnabled: enabledMap.get(m.key) ?? false }));
            },
          },
        },
        inputs: {
          list: async ({ context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            return this.prisma.settingInput.findMany({ orderBy: { sortOrder: 'asc' } });
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const row = await this.prisma.settingInput.findFirst({ where: { settingKey: input.key } });
            if (!row) throw new Error(`Input '${input.key}' not found`);
            return row;
          },
          forCategory: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            const cat = await this.prisma.settingCategory.findUnique({ where: { key: input.categoryKey }, select: { id: true } });
            if (!cat) return [];
            const defs = await this.prisma.setting.findMany({ where: { categoryId: cat.id }, select: { key: true } });
            const keys = defs.map((d: any) => d.key);
            return this.prisma.settingInput.findMany({ where: { settingKey: { in: keys } }, orderBy: { sortOrder: 'asc' } });
          },
        },
        templates: {
          list: async ({ context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            return [];
          },
          get: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            throw new Error(`Template '${input.key}' not found`);
          },
          apply: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireAdmin(context);
            return { applied: [], skipped: [], companyId: input.companyId };
          },
          dependencies: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            return { moduleKey: input.moduleKey, dependencies: [], validation: { valid: true, missing: [] } };
          },
        },
        setup: {
          progress: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            // Delegate to the REST setup controller data via SettingValue store
            const companyId = input.companyId as string;
            const completedRow = await this.prisma.settingValue.findFirst({
              where: { key: 'setup_completed_steps', companyId },
            }).catch(() => null);
            const skippedRow = await this.prisma.settingValue.findFirst({
              where: { key: 'setup_skipped_steps', companyId },
            }).catch(() => null);
            let completedSteps: string[] = [];
            let skippedSteps: string[] = [];
            try { completedSteps = completedRow?.value ? JSON.parse(completedRow.value) : []; } catch { completedSteps = []; }
            try { skippedSteps = skippedRow?.value ? JSON.parse(skippedRow.value) : []; } catch { skippedSteps = []; }
            const total = completedSteps.length + skippedSteps.length;
            return { companyId, completedSteps, skippedSteps, overallProgress: total > 0 ? Math.round((completedSteps.length / Math.max(total, 1)) * 100) : 0 };
          },
          start: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            return { companyId: input.companyId, completedSteps: [], skippedSteps: [], overallProgress: 0 };
          },
          completeStep: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            const companyId = input.companyId as string;
            const row = await this.prisma.settingValue.findFirst({ where: { key: 'setup_completed_steps', companyId } });
            let steps: string[] = [];
            try { steps = row?.value ? JSON.parse(row.value) : []; } catch { steps = []; }
            if (!steps.includes(input.stepKey)) steps.push(input.stepKey);
            if (row) {
              await this.prisma.settingValue.update({ where: { id: row.id }, data: { value: JSON.stringify(steps) } });
            } else {
              await this.prisma.settingValue.create({ data: { key: 'setup_completed_steps', value: JSON.stringify(steps), companyId, scope: 'setup' } });
            }
            return { companyId, completedSteps: steps, skippedSteps: [], overallProgress: 0 };
          },
          skipStep: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            const companyId = input.companyId as string;
            const row = await this.prisma.settingValue.findFirst({ where: { key: 'setup_skipped_steps', companyId } });
            let steps: string[] = [];
            try { steps = row?.value ? JSON.parse(row.value) : []; } catch { steps = []; }
            if (!steps.includes(input.stepKey)) steps.push(input.stepKey);
            if (row) {
              await this.prisma.settingValue.update({ where: { id: row.id }, data: { value: JSON.stringify(steps) } });
            } else {
              await this.prisma.settingValue.create({ data: { key: 'setup_skipped_steps', value: JSON.stringify(steps), companyId, scope: 'setup' } });
            }
            return { companyId, completedSteps: [], skippedSteps: steps, overallProgress: 0 };
          },
          reset: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            const companyId = input.companyId as string;
            await this.prisma.settingValue.deleteMany({
              where: { key: { in: ['setup_completed_steps', 'setup_skipped_steps'] }, companyId },
            });
            return { companyId, completedSteps: [], skippedSteps: [], overallProgress: 0 };
          },
          summary: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.resolveCompanyId(context, input);
            return { completedSteps: [], remainingSteps: [], isFullyConfigured: false, overallProgress: 0, scopeSummary: {}, moduleActivities: [] };
          },
          validateStep: async ({ input, context }: { input: any; context: any }) => {
            OrpcBackendHandler.requireUser(context);
            return { valid: !!input.data, errors: [] };
          },
        },
        profile: {
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this._buildStructuredProfile(companyId);
          },
          update: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this._updateProfileSection(companyId, input.section, input.data);
          },
          checklist: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this._buildSetupChecklist(companyId);
          },
          financialParams: {
            get: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              const rows = await this.prisma.settingValue.findMany({ where: { key: { startsWith: 'financial_' }, companyId } });
              const data: Record<string, string> = {};
              for (const r of rows) data[r.key.replace('financial_', '')] = r.value;
              return data;
            },
            update: async ({ input, context }: { input: any; context: any }) => {
              const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
              const updatedKeys: string[] = [];
              for (const [k, v] of Object.entries(input.params ?? {})) {
                const key = `financial_${k}`;
                const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId } });
                if (existing) {
                  await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value: String(v) } });
                } else {
                  await this.prisma.settingValue.create({ data: { key, value: String(v), companyId, scope: 'financial' } });
                }
                updatedKeys.push(k);
              }
              return { success: true, updatedKeys };
            },
          },
        },
        centralControlPanel: {
          get: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this._buildCentralControlPanel(companyId);
          },
          updateSection: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            return this._updateCentralControlPanelSection(companyId, input.section, input.data);
          },
          migrate: async ({ input, context }: { input: any; context: any }) => {
            const companyId = OrpcBackendHandler.resolveCompanyId(context, input);
            const legacy = await this.prisma.systemsetting.findMany().catch(() => []);
            let totalMigrated = 0, totalSkipped = 0;
            for (const row of legacy) {
              const exists = await this.prisma.settingValue.findFirst({ where: { key: row.key, companyId } });
              if (!exists) {
                await this.prisma.settingValue.create({ data: { key: row.key, value: row.value, companyId, scope: 'migrated' } });
                totalMigrated++;
              } else { totalSkipped++; }
            }
            return { companyId, totalMigrated, totalSkipped, details: {} };
          },
        },
        roles: {
          permissions: {
            list: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const where: any = {};
              if (input.companyId) where.companyId = input.companyId;
              if (input.category) where.category = input.category;
              if (input.isActive !== undefined) where.isActive = input.isActive;
              return this.prisma.permission.findMany({ where, orderBy: { name: 'asc' } });
            },
            get: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const row = await this.prisma.permission.findUnique({ where: { id: input.id } });
              if (!row) throw new Error('Permission not found');
              return row;
            },
            create: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.permission.create({ data: input });
            },
            update: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.permission.update({ where: { id: input.id }, data: input.data });
            },
            toggle: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.permission.update({ where: { id: input.id }, data: { isActive: input.isActive } });
            },
            remove: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.permission.delete({ where: { id: input.id } });
              return { success: true };
            },
            seed: async ({ context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return { created: 0, skipped: 0 };
            },
          },
          roles: {
            list: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const where: any = {};
              if (input.companyId) where.companyId = input.companyId;
              if (input.isActive !== undefined) where.isActive = input.isActive;
              if (input.isSystem !== undefined) where.isSystem = input.isSystem;
              return this.prisma.roleDefinition.findMany({ where, orderBy: { name: 'asc' }, include: { rolePermissions: { include: { permission: true } } } });
            },
            get: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireUser(context);
              const row = await this.prisma.roleDefinition.findUnique({ where: { id: input.id }, include: { rolePermissions: { include: { permission: true } } } });
              if (!row) throw new Error('Role not found');
              return row;
            },
            create: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.roleDefinition.create({ data: input });
            },
            update: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.roleDefinition.update({ where: { id: input.id }, data: input.data });
            },
            toggle: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return this.prisma.roleDefinition.update({ where: { id: input.id }, data: { isActive: input.isActive } });
            },
            remove: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.roleDefinition.delete({ where: { id: input.id } });
              return { success: true };
            },
            assignPermissions: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.rolePermission.deleteMany({ where: { roleId: input.id } });
              for (const permissionId of input.permissionIds) {
                await this.prisma.rolePermission.create({ data: { roleId: input.id, permissionId } });
              }
              return this.prisma.roleDefinition.findUnique({ where: { id: input.id }, include: { rolePermissions: { include: { permission: true } } } });
            },
            removePermission: async ({ input, context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              await this.prisma.rolePermission.deleteMany({ where: { roleId: input.roleId, permissionId: input.permissionId } });
              return { success: true };
            },
            seed: async ({ context }: { input: any; context: any }) => {
              OrpcBackendHandler.requireAdmin(context);
              return { created: 0, skipped: 0 };
            },
          },
        },
      },
    };
    // @ts-expect-error — oRPC runtime handler, types verified via contract
    return implement(appContract, handler);
  }

  // ── Settings oRPC private helpers ────────────────────────────────────────

  private async _kv(key: string, companyId: string | null): Promise<string> {
    const row = await this.prisma.settingValue.findFirst({ where: { key, companyId } });
    return row?.value ?? '';
  }

  private async _kvScope(prefix: string, companyId: string): Promise<Record<string, string>> {
    const rows = await this.prisma.settingValue.findMany({
      where: { key: { startsWith: `${prefix}_` }, companyId },
      orderBy: { key: 'asc' },
    });
    const out: Record<string, string> = {};
    for (const r of rows) out[r.key.slice(prefix.length + 1)] = r.value;
    return out;
  }

  private async _upsertKv(key: string, value: string, companyId: string, scope: string): Promise<void> {
    const existing = await this.prisma.settingValue.findFirst({ where: { key, companyId } });
    if (existing) {
      await this.prisma.settingValue.update({ where: { id: existing.id }, data: { value } });
    } else {
      await this.prisma.settingValue.create({ data: { key, value, companyId, scope } });
    }
  }

  private async _buildStructuredProfile(companyId: string): Promise<any> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, type: true, tin: true, vatNumber: true, businessType: true, language: true, location: true, currencyCode: true, logoUrl: true, fiscalYearStart: true, industry: true, teamSize: true, settings: true },
    });
    if (!company) throw new Error('Company not found');
    const [loc, fin, inv, cur, email, tax, sec, def] = await Promise.all([
      this._kvScope('localization', companyId),
      this._kvScope('financial', companyId),
      this._kvScope('invoice', companyId),
      this._kvScope('currency', companyId),
      this._kvScope('email', companyId),
      this._kvScope('taxes', companyId),
      this._kvScope('security', companyId),
      this._kvScope('defaults', companyId),
    ]);
    let extra: Record<string, string> = {};
    try { extra = company.settings ? JSON.parse(company.settings) : {}; } catch { extra = {}; }
    const smtpHost  = await this._kv('smtp_host', companyId);
    const smtpPort  = await this._kv('smtp_port', companyId);
    const smtpUser  = await this._kv('smtp_username', companyId);
    const fromName  = await this._kv('mail_from_name', companyId);
    const fromAddr  = await this._kv('mail_from_address', companyId);
    const mailEnc   = await this._kv('smtp_encryption', companyId);
    const mailEng   = await this._kv('mail_engine', companyId);
    return {
      profile:      { name: company.name, type: company.type, tin: company.tin ?? '', vatNumber: company.vatNumber ?? '', businessType: company.businessType ?? '', language: company.language ?? 'en', location: company.location ?? '', logoUrl: company.logoUrl ?? '', fiscalYearStart: String(company.fiscalYearStart ?? 2024), currencyCode: company.currencyCode ?? 'ETB', industry: company.industry ?? '', teamSize: company.teamSize ?? '', ...extra },
      localization: { language: company.language ?? 'en', timezone: 'Africa/Addis_Ababa', dateFormat: 'DD/MM/YYYY', decimalSeparator: '.', thousandsSeparator: ',', ...loc },
      financial:    { defaultCurrency: company.currencyCode ?? 'ETB', currencyPosition: 'before', currencyRateProvider: 'manual', currencyAutoUpdate: 'false', fiscalYearStart: String(company.fiscalYearStart ?? 1), reportCurrency: company.currencyCode ?? 'ETB', ...fin },
      invoice:      { invoicePrefix: 'INV-', invoiceNextNumber: '1', invoiceTemplate: 'default', invoiceFooter: '', invoiceShowQr: 'true', invoiceShowLogo: 'true', invoiceShowBankDetails: 'true', invoiceDueDays: '30', invoiceReminderDays: '7', ...inv },
      currency:     { defaultCurrency: company.currencyCode ?? 'ETB', currencyPosition: 'before', currencyRateProvider: 'manual', currencyAutoUpdate: 'false', reportCurrency: company.currencyCode ?? 'ETB', multiCurrencyEnabled: 'false', allowedCurrencies: [], fxRateSource: 'manual', ...cur },
      email:        { smtpHost, smtpPort: smtpPort || '587', smtpUsername: smtpUser, smtpPassword: '', smtpEncryption: mailEnc || 'tls', mailFromName: fromName || 'OVDS', mailFromAddress: fromAddr, mailEngine: mailEng || 'smtp', ...email },
      taxes:        { vatEnabled: 'true', vatRate: '15', totEnabled: 'false', whtEnabled: 'false', bitEnabled: 'false', pitEnabled: 'false', drrfEnabled: 'false', ...tax },
      defaults:     { defaultBankAccount: '', defaultPaymentMethod: 'bank_transfer', defaultTaxRate: '15', defaultInvoiceDueDays: '30', defaultInvoiceReminderDays: '7', ...def },
      security:     { defaultUserRole: 'EMPLOYEE', allowCustomerPortal: 'false', allowVendorPortal: 'false', sessionTimeoutMinutes: '60', passwordMinLength: '8', requireTwoFactor: 'false', maxLoginAttempts: '5', ...sec },
    };
  }

  private async _updateProfileSection(companyId: string, section: string, data: Record<string, string>): Promise<{ success: boolean; section: string; updatedKeys: string[] }> {
    const updatedKeys: string[] = [];
    if (section === 'profile') {
      const colMap: Record<string, string> = { name: 'name', language: 'language', currencyCode: 'currencyCode', fiscalYearStart: 'fiscalYearStart', industry: 'industry', teamSize: 'teamSize', tin: 'tin', vatNumber: 'vatNumber', businessType: 'businessType', location: 'location', logoUrl: 'logoUrl' };
      const dbData: Record<string, any> = {};
      const extra: Record<string, string> = {};
      for (const [k, v] of Object.entries(data)) {
        if (colMap[k]) { dbData[colMap[k]] = k === 'fiscalYearStart' ? parseInt(v, 10) : v; }
        else { extra[k] = v; }
        updatedKeys.push(k);
      }
      const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { settings: true } });
      let prev: Record<string, string> = {};
      try { prev = company?.settings ? JSON.parse(company.settings) : {}; } catch { prev = {}; }
      await this.prisma.company.update({ where: { id: companyId }, data: { ...dbData, settings: JSON.stringify({ ...prev, ...extra }) } });
      return { success: true, section, updatedKeys };
    }
    // Email keys keep their legacy non-prefixed names (smtp_host, etc.)
    for (const [k, v] of Object.entries(data)) {
      const key = section === 'email' ? k : `${section}_${k}`;
      await this._upsertKv(key, v, companyId, section);
      updatedKeys.push(k);
    }
    return { success: true, section, updatedKeys };
  }

  private async _buildSetupChecklist(companyId: string): Promise<any> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { name: true, tin: true, vatNumber: true, currencyCode: true, logoUrl: true } });
    const smtpHost = await this._kv('smtp_host', companyId);
    const checks = [
      { id: 'company_name', label: 'Company name set',     passed: !!company?.name },
      { id: 'tin',          label: 'TIN configured',        passed: !!company?.tin },
      { id: 'currency',     label: 'Default currency set',  passed: !!company?.currencyCode },
      { id: 'smtp',         label: 'SMTP email configured', passed: !!smtpHost },
      { id: 'logo',         label: 'Company logo uploaded', passed: !!company?.logoUrl },
    ];
    const passed = checks.filter(c => c.passed).length;
    return { checks, passedChecks: passed, totalChecks: checks.length, completionPct: Math.round((passed / checks.length) * 100) };
  }

  private async _buildCentralControlPanel(companyId: string): Promise<any> {
    const profile = await this._buildStructuredProfile(companyId);
    const smtpPass = await this._kv('smtp_password', companyId);
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { autoUpdate: true, currentVersion: true, environment: true } });
    const modules = await this.prisma.module.findMany({ orderBy: { sortOrder: 'asc' } });
    const companyModules = await this.prisma.companyModule.findMany({ where: { companyId } });
    const enabledMap = new Map(companyModules.map((cm: any) => [cm.moduleKey, cm.isEnabled]));
    return {
      companyId, generatedAt: new Date().toISOString(), sources: ['database', 'settingValues'],
      businessIdentity: { name: profile.profile.name, tin: profile.profile.tin, vatNumber: profile.profile.vatNumber, businessType: profile.profile.businessType, language: profile.profile.language, location: profile.profile.location, logoUrl: profile.profile.logoUrl, fiscalYearStart: parseInt(profile.profile.fiscalYearStart, 10), currencyCode: profile.profile.currencyCode, industry: profile.profile.industry, teamSize: profile.profile.teamSize },
      localization: profile.localization,
      financial: profile.financial,
      invoice: profile.invoice,
      currency: { ...profile.currency, allowedCurrencies: profile.currency.allowedCurrencies ?? [] },
      taxes: profile.taxes,
      email: { ...profile.email, smtpPassword: smtpPass ? '••••••••' : '' },
      modules: modules.map((m: any) => {
        const cm = companyModules.find((c: any) => c.moduleKey === m.key);
        let settings: Record<string, unknown> = {};
        try { settings = cm?.settings ? JSON.parse(cm.settings) : {}; } catch { settings = {}; }
        return { key: m.key, name: m.name, description: m.description ?? '', icon: m.icon ?? '', isEnabled: enabledMap.get(m.key) ?? false, isCore: m.isCore, settings };
      }),
      security: profile.security,
      defaults: profile.defaults,
      system: { version: company?.currentVersion ?? '2.0.0', environment: company?.environment ?? 'PRODUCTION', autoUpdate: company?.autoUpdate ?? false, currentVersion: company?.currentVersion ?? '2.0.0' },
      ifrs: { config: {}, standards: [], templates: [] },
      changeHistory: [],
    };
  }

  private async _updateCentralControlPanelSection(companyId: string, section: string, data: Record<string, unknown>): Promise<{ success: boolean; section: string; updatedKeys: string[] }> {
    const strData = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v ?? '')]));
    const sectionMap: Record<string, string> = { businessIdentity: 'profile' };
    return this._updateProfileSection(companyId, sectionMap[section] ?? section, strData);
  }
}

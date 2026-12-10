import { isSuperUser } from '@ovds/shared';

/**
 * Shared company-membership lookups (G1) used by TenantContextInterceptor,
 * ModuleGuard and CompaniesController so tenant-access decisions cannot
 * drift between copies. All helpers fail safe pre-migration:
 * P2021 (company_user table missing) → not a member / no memberships.
 * The client parameter is `any` because PrismaService's tenant-extended
 * delegate types are not structurally assignable to a narrow interface.
 */
export async function isCompanyMember(
  prisma: any,
  userId: string,
  companyId: string,
): Promise<boolean> {
  try {
    const row = await prisma.companyUser.findFirst({
      where: { userId, companyId },
      select: { userId: true },
    });
    return !!row;
  } catch (err: any) {
    if (err?.code === 'P2021') return false; // company_user table not migrated yet
    throw err;
  }
}

export async function listMembershipCompanyIds(
  prisma: any,
  userId?: string,
): Promise<string[]> {
  if (!userId) return [];
  try {
    const rows = await prisma.companyUser.findMany({
      where: { userId },
      select: { companyId: true },
    });
    return rows.map((r: any) => r.companyId);
  } catch (err: any) {
    if (err?.code === 'P2021') return []; // company_user table not migrated yet
    throw err;
  }
}

/**
 * Resolve the company ModuleGuard should enforce modules for.
 *
 * TENANT_CONTEXT is stamped by TenantContextInterceptor, but Nest runs
 * guards BEFORE interceptors, so the store is normally empty when a guard
 * executes. Fall back to header/JWT with the same membership validation
 * the interceptor applies (super → header; JWT company; member company;
 * otherwise JWT company — the interceptor 403s true cross-tenant attempts
 * immediately after guards run).
 */
export async function resolveGuardCompanyId(
  prisma: any,
  request: any,
): Promise<string | null> {
  const user = request?.user;
  const headerCompanyId =
    (request?.headers?.['x-company-id'] as string | undefined)?.trim() || null;

  if (!headerCompanyId) return user?.companyId || null;

  const role: string = ((user?.role ?? '') as string).toUpperCase();
  if (isSuperUser(role as any)) return headerCompanyId;
  if (user?.companyId && headerCompanyId === user.companyId) return headerCompanyId;
  if (user?.userId && (await isCompanyMember(prisma, user.userId, headerCompanyId))) {
    return headerCompanyId;
  }
  return user?.companyId || null;
}

---
name: ovds-rbac
description: Role-Based Access Control for OVDS ecosystem - 12-role permission matrix with Principle of Least Privilege, RBAC guards for NestJS, frontend route protection, permission constants from @ovds/shared. Use when implementing authorization for any of the 13+ actors (MoR, ERCA, Banks, Taxpayers, Auditors, Justice, Land, Insurance, E-Commerce, etc.) across backend APIs and frontend portals.
---

# OVDS Role-Based Access Control (RBAC)

You are implementing the **comprehensive RBAC system** for the OVDS ecosystem with **12 distinct roles** following the **Principle of Least Privilege**. This system governs access across all backend APIs, frontend portals, and external actor integrations.

---

## Role Hierarchy (30 Roles from @ovds/shared)

### Platform / Admin Roles
| Role | Level | Description |
|------|-------|-------------|
| `SPURADMIN` | 1 | Super Administrator - Full system access |
| `SUPERADMIN` | 2 | System Administrator - Tenant management, config |
| `ADMIN` | 3 | Organization Administrator - Company-level admin |

### Finance / Accounting Roles
| Role | Level | Description |
|------|-------|-------------|
| `FINANCE` | 4 | Finance Director - Financial statements, budgets |
| `ACCOUNTING` | 4 | Chief Accountant - Ledger, journal entries, reconciliations |
| `AUDITOR` | 4 | Internal Auditor - Read-only audit access |
| `EXTERNAL_AUDITOR` | 4 | External Auditor - ISA-compliant audit access |
| `IFRS_OFFICER` | 4 | IFRS Compliance Officer - IFRS/IPSAS validation |

### Operations Roles
| Role | Level | Description |
|------|-------|-------------|
| `HR` | 5 | HR Manager - Employee, payroll, leave |
| `SALES` | 5 | Sales Manager - Invoices, customers, revenue |
| `PURCHASES` | 5 | Procurement Manager - Bills, vendors, expenses |
| `CRM` | 5 | CRM Manager - Leads, opportunities, customers |
| `PROJECT_MANAGER` | 5 | Project Manager - Projects, tasks, resources |
| `BANK_LIAISON` | 5 | Bank Liaison - Banking reconciliation, payments |

### User Roles
| Role | Level | Description |
|------|-------|-------------|
| `EMPLOYEE` | 6 | General Employee - Basic self-service |
| `DATA_CLERK` | 6 | Data Entry Clerk - Limited create/read |

### Tax / Portal Roles
| Role | Level | Description |
|------|-------|-------------|
| `TAXPAYER` | 7 | Registered Taxpayer - VAT filing, invoices |
| `VERIFIED_TAXPAYER` | 7 | Verified Taxpayer - Enhanced privileges |
| `MOR_COLLECTOR` | 8 | MoR Tax Collector - Field collection |
| `MOR_OFFICER` | 8 | MoR Officer - Tax administration |

### external-auditor / Audit Roles
| Role | Level | Description |
|------|-------|-------------|
| `VERIFIED_AUDITOR` | 8 | Verified External Auditor - Full audit access |

### Integration Roles
| Role | Level | Description |
|------|-------|-------------|
| `DEVELOPER` | 9 | API Developer - Sandbox access |
| `CLIENT` | 9 | API Client - Limited endpoints |
| `PARTNER` | 9 | Integration Partner - Specific scopes |
| `POS_SYNC_MACHINE` | 10 | POS Device - Sync only |
| `VERIFIED_POS_SYNC` | 10 | Verified POS - Enhanced sync |

### Pending Roles
| Role | Level | Description |
|------|-------|-------------|
| `GUEST_PENDING_VERIFICATION` | 11 | Unverified user - Minimal access |
| `OVDS` | 12 | OVDS System Role - Internal automation |

---

## Permission Matrix (From Blueprint)

| # | Role | Create / Approve | Read / Verify | Restricted / Denied |
|---|------|------------------|---------------|---------------------|
| 1 | **MoR** (Ministry of Revenue) | Tax laws, clearances, IRN generation | All taxpayer data, bank data, customs data | Direct ledger entries without legal order |
| 2 | **ERCA** (Customs) | Customs declarations, guarantees | Trade/investment profiles, bank LCs | Taxpayer ledger access, audit interference |
| 3 | **Business/Investor** | Business/investment licenses, capital registration | TIN, Fayda ID, MoR tax clearance | Tax evasion, audit obstruction |
| 4 | **Justice Bureau** | Legal contracts, stamps, deeds | Asset ownership, entity legal status | Financial ledger access |
| 5 | **AABE** (Capital Market) | IFRS/IPSAS rules, auditor levels | All entities' annual financial reports | Transaction-level interference |
| 6 | **External Auditors** | Audit opinions, governance letters | Full entity books, bank confirmations | Direct ledger write access |
| 7 | **Land Admin** | Title deeds, land tax, leases | Fayda ID, TIN, Justice deeds | Business licenses, bank loans |
| 8 | **Banks/Microfinance** | Fund transfers (ISO 20022), loans, Disaster Fund | TIN, business license, land titles | Tax evasion, audit reports |
| 9 | **Insurance** | Policies, claims/guarantees | Asset valuation, customs values, TIN | Bank ledger access |
| 10 | **Taxpayer** | VAT invoices, tax returns | Own transactions, payments, bank statements | IRN modification, deletion |
| 11 | **E-Commerce** | Online orders, e-waybills | Customer orders, payment confirmations | Operations without TIN/legal docs |
| 12 | **Customer** | Payments, disaster donations | Own purchases, QR verification | Other entity data access |

---

## Backend RBAC Implementation (NestJS)

### Role Constants (@ovds/shared)

```typescript
// packages/shared/src/types/roles.ts
export const Role = {
  // Platform / Admin
  SPURADMIN: 'SPURADMIN',
  SUPERADMIN: 'SUPERADMIN',
  ADMIN: 'ADMIN',
  
  // Finance / Accounting
  FINANCE: 'FINANCE',
  ACCOUNTING: 'ACCOUNTING',
  AUDITOR: 'AUDITOR',
  EXTERNAL_AUDITOR: 'EXTERNAL_AUDITOR',
  IFRS_OFFICER: 'IFRS_OFFICER',
  
  // Operations
  HR: 'HR',
  SALES: 'SALES',
  PURCHASES: 'PURCHASES',
  CRM: 'CRM',
  PROJECT_MANAGER: 'PROJECT_MANAGER',
  BANK_LIAISON: 'BANK_LIAISON',
  
  // User
  EMPLOYEE: 'EMPLOYEE',
  DATA_CLERK: 'DATA_CLERK',
  
  // Tax / Portal
  TAXPAYER: 'TAXPAYER',
  VERIFIED_TAXPAYER: 'VERIFIED_TAXPAYER',
  MOR_COLLECTOR: 'MOR_COLLECTOR',
  MOR_OFFICER: 'MOR_OFFICER',
  
  // external-auditor / Audit
  VERIFIED_AUDITOR: 'VERIFIED_AUDITOR',
  
  // Integration
  DEVELOPER: 'DEVELOPER',
  CLIENT: 'CLIENT',
  PARTNER: 'PARTNER',
  POS_SYNC_MACHINE: 'POS_SYNC_MACHINE',
  VERIFIED_POS_SYNC: 'VERIFIED_POS_SYNC',
  
  // Pending
  GUEST_PENDING_VERIFICATION: 'GUEST_PENDING_VERIFICATION',
  OVDS: 'OVDS'
} as const;

export type Role = typeof Role[keyof typeof Role];

// Role Hierarchy (higher number = more privilege)
export const ROLE_HIERARCHY: Record<Role, number> = {
  SPURADMIN: 1,
  SUPERADMIN: 2,
  ADMIN: 3,
  FINANCE: 4,
  ACCOUNTING: 4,
  AUDITOR: 4,
  EXTERNAL_AUDITOR: 4,
  IFRS_OFFICER: 4,
  HR: 5,
  SALES: 5,
  PURCHASES: 5,
  CRM: 5,
  PROJECT_MANAGER: 5,
  BANK_LIAISON: 5,
  EMPLOYEE: 6,
  DATA_CLERK: 6,
  TAXPAYER: 7,
  VERIFIED_TAXPAYER: 7,
  MOR_COLLECTOR: 8,
  MOR_OFFICER: 8,
  VERIFIED_AUDITOR: 8,
  DEVELOPER: 9,
  CLIENT: 9,
  PARTNER: 9,
  POS_SYNC_MACHINE: 10,
  VERIFIED_POS_SYNC: 10,
  GUEST_PENDING_VERIFICATION: 11,
  OVDS: 12
};

// Super user roles (bypass most checks)
export const SUPER_USER_ROLES = [Role.SPURADMIN, Role.SUPERADMIN];

// Role groups for convenience
export const ADMIN_ROLES = [Role.SPURADMIN, Role.SUPERADMIN, Role.ADMIN];
export const FINANCE_ROLES = [Role.FINANCE, Role.ACCOUNTING, Role.AUDITOR, Role.EXTERNAL_AUDITOR, Role.IFRS_OFFICER];
export const OPERATIONS_ROLES = [Role.HR, Role.SALES, Role.PURCHASES, Role.CRM, Role.PROJECT_MANAGER, Role.BANK_LIAISON];
export const USER_ROLES = [Role.EMPLOYEE, Role.DATA_CLERK];
export const TAX_ROLES = [Role.TAXPAYER, Role.VERIFIED_TAXPAYER, Role.MOR_COLLECTOR, Role.MOR_OFFICER];
export const AUDIT_ROLES = [Role.AUDITOR, Role.EXTERNAL_AUDITOR, Role.VERIFIED_AUDITOR];
export const INTEGRATION_ROLES = [Role.DEVELOPER, Role.CLIENT, Role.PARTNER, Role.POS_SYNC_MACHINE, Role.VERIFIED_POS_SYNC];
```

### Permission Definitions

```typescript
// packages/shared/src/types/permissions.ts
export const Permission = {
  // Entity Management
  ENTITY_CREATE: 'entity:create',
  ENTITY_READ: 'entity:read',
  ENTITY_UPDATE: 'entity:update',
  ENTITY_DELETE: 'entity:delete',
  ENTITY_VERIFY: 'entity:verify',
  
  // Fiscal Transactions
  INVOICE_CREATE: 'invoice:create',
  INVOICE_READ: 'invoice:read',
  INVOICE_UPDATE: 'invoice:update',
  INVOICE_DELETE: 'invoice:delete',
  INVOICE_APPROVE: 'invoice:approve',
  INVOICE_SUBMIT: 'invoice:submit',
  INVOICE_VERIFY_IRN: 'invoice:verify_irn',
  
  // VAT/WHT/TOT
  VAT_FILE: 'vat:file',
  VAT_READ: 'vat:read',
  VAT_APPROVE: 'vat:approve',
  WHT_FILE: 'wht:file',
  WHT_READ: 'wht:read',
  TOT_FILE: 'tot:file',
  TOT_READ: 'tot:read',
  
  // Ledger
  LEDGER_CREATE: 'ledger:create',
  LEDGER_READ: 'ledger:read',
  LEDGER_POST: 'ledger:post',
  LEDGER_REVERSE: 'ledger:reverse',
  LEDGER_LOCK_PERIOD: 'ledger:lock_period',
  TRIAL_BALANCE_READ: 'trial_balance:read',
  FINANCIAL_STATEMENTS_READ: 'financial_statements:read',
  FINANCIAL_STATEMENTS_GENERATE: 'financial_statements:generate',
  
  // Banking
  BANK_ACCOUNT_CREATE: 'bank_account:create',
  BANK_ACCOUNT_READ: 'bank_account:read',
  BANK_RECONCILE: 'bank:reconcile',
  BANK_TRANSFER: 'bank:transfer',
  PAYMENT_INITIATE: 'payment:initiate',
  PAYMENT_APPROVE: 'payment:approve',
  
  // Disaster Fund
  DISASTER_DONATE: 'disaster:donate',
  DISASTER_READ: 'disaster:read',
  DISASTER_DISBURSE_REQUEST: 'disaster:disburse_request',
  DISASTER_DISBURSE_APPROVE: 'disaster:disburse_approve',
  DISASTER_REPORT_READ: 'disaster:report_read',
  DISASTER_REPORT_GENERATE: 'disaster:report_generate',
  
  // Compliance
  IFRS_VALIDATE: 'ifrs:validate',
  IPSAS_VALIDATE: 'ipsas:validate',
  AABE_COMPLIANCE: 'aabe:compliance',
  AUDIT_READ: 'audit:read',
  AUDIT_PERFORM: 'audit:perform',
  AUDIT_OPINION: 'audit:opinion',
  
  // Licenses & Legal
  LICENSE_CREATE: 'license:create',
  LICENSE_READ: 'license:read',
  LICENSE_APPROVE: 'license:approve',
  LAND_TITLE_CREATE: 'land_title:create',
  LAND_TITLE_READ: 'land_title:read',
  COURT_ORDER_CREATE: 'court_order:create',
  COURT_ORDER_READ: 'court_order:read',
  
  // Customs
  CUSTOMS_DECLARE: 'customs:declare',
  CUSTOMS_READ: 'customs:read',
  CUSTOMS_GUARANTEE: 'customs:guarantee',
  
  // Admin
  USER_MANAGE: 'user:manage',
  ROLE_ASSIGN: 'role:assign',
  ROLE_REVOKE: 'role:revoke',
  MODULE_ENABLE: 'module:enable',
  MODULE_DISABLE: 'module:disable',
  CONFIG_READ: 'config:read',
  CONFIG_WRITE: 'config:write',
  AUDIT_LOG_READ: 'audit_log:read',
  SYSTEM_HEALTH: 'system:health',
  
  // Integration
  API_KEY_CREATE: 'api_key:create',
  WEBHOOK_REGISTER: 'webhook:register',
  EVENT_PUBLISH: 'event:publish',
  EVENT_SUBSCRIBE: 'event:subscribe'
} as const;

export type Permission = typeof Permission[keyof typeof Permission];
```

### Role-Permission Mapping

```typescript
// packages/shared/src/types/role-permissions.ts
import { Role, Permission } from './roles';

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  // Super Admins - All permissions
  [Role.SPURADMIN]: Object.values(Permission),
  [Role.SUPERADMIN]: Object.values(Permission),
  
  // Admin
  [Role.ADMIN]: [
    Permission.ENTITY_CREATE, Permission.ENTITY_READ, Permission.ENTITY_UPDATE,
    Permission.USER_MANAGE, Permission.ROLE_ASSIGN, Permission.ROLE_REVOKE,
    Permission.MODULE_ENABLE, Permission.MODULE_DISABLE,
    Permission.CONFIG_READ, Permission.CONFIG_WRITE,
    Permission.AUDIT_LOG_READ, Permission.SYSTEM_HEALTH,
    Permission.API_KEY_CREATE, Permission.WEBHOOK_REGISTER
  ],
  
  // Finance Roles
  [Role.FINANCE]: [
    Permission.FINANCIAL_STATEMENTS_READ, Permission.FINANCIAL_STATEMENTS_GENERATE,
    Permission.TRIAL_BALANCE_READ, Permission.LEDGER_READ,
    Permission.VAT_READ, Permission.VAT_APPROVE,
    Permission.WHT_READ, Permission.TOT_READ,
    Permission.BANK_ACCOUNT_READ, Permission.BANK_RECONCILE,
    Permission.AUDIT_LOG_READ
  ],
  
  [Role.ACCOUNTING]: [
    Permission.LEDGER_CREATE, Permission.LEDGER_READ, Permission.LEDGER_POST,
    Permission.LEDGER_REVERSE, Permission.LEDGER_LOCK_PERIOD,
    Permission.TRIAL_BALANCE_READ, Permission.FINANCIAL_STATEMENTS_READ,
    Permission.INVOICE_READ, Permission.INVOICE_APPROVE,
    Permission.VAT_READ, Permission.WHT_READ, Permission.TOT_READ,
    Permission.BANK_RECONCILE, Permission.PAYMENT_APPROVE,
    Permission.AUDIT_LOG_READ
  ],
  
  [Role.AUDITOR]: [
    Permission.LEDGER_READ, Permission.TRIAL_BALANCE_READ,
    Permission.FINANCIAL_STATEMENTS_READ, Permission.AUDIT_READ,
    Permission.INVOICE_READ, Permission.VAT_READ, Permission.WHT_READ,
    Permission.BANK_ACCOUNT_READ, Permission.AUDIT_LOG_READ,
    Permission.ENTITY_READ, Permission.LICENSE_READ
  ],
  
  [Role.EXTERNAL_AUDITOR]: [
    Permission.AUDIT_READ, Permission.AUDIT_PERFORM, Permission.AUDIT_OPINION,
    Permission.LEDGER_READ, Permission.FINANCIAL_STATEMENTS_READ,
    Permission.INVOICE_READ, Permission.VAT_READ, Permission.WHT_READ,
    Permission.BANK_ACCOUNT_READ, Permission.BANK_RECONCILE,
    Permission.ENTITY_READ, Permission.LICENSE_READ,
    Permission.LAND_TITLE_READ, Permission.COURT_ORDER_READ
  ],
  
  [Role.IFRS_OFFICER]: [
    Permission.IFRS_VALIDATE, Permission.IPSAS_VALIDATE,
    Permission.FINANCIAL_STATEMENTS_READ, Permission.FINANCIAL_STATEMENTS_GENERATE,
    Permission.AABE_COMPLIANCE, Permission.AUDIT_LOG_READ
  ],
  
  // Operations
  [Role.HR]: [
    Permission.ENTITY_READ, Permission.ENTITY_UPDATE,
    Permission.LEDGER_READ, Permission.PAYMENT_INITIATE
  ],
  
  [Role.SALES]: [
    Permission.INVOICE_CREATE, Permission.INVOICE_READ, Permission.INVOICE_UPDATE,
    Permission.INVOICE_SUBMIT, Permission.INVOICE_VERIFY_IRN,
    Permission.ENTITY_READ, Permission.ENTITY_CREATE,
    Permission.VAT_FILE, Permission.VAT_READ,
    Permission.CUSTOMER_READ, Permission.CUSTOMER_CREATE
  ],
  
  [Role.PURCHASES]: [
    Permission.INVOICE_CREATE, Permission.INVOICE_READ, Permission.INVOICE_UPDATE,
    Permission.INVOICE_SUBMIT, Permission.INVOICE_VERIFY_IRN,
    Permission.ENTITY_READ, Permission.ENTITY_CREATE,
    Permission.WHT_FILE, Permission.WHT_READ,
    Permission.VENDOR_READ, Permission.VENDOR_CREATE,
    Permission.EXPENSE_CLAIM_CREATE, Permission.EXPENSE_CLAIM_APPROVE
  ],
  
  [Role.CRM]: [
    Permission.ENTITY_READ, Permission.ENTITY_CREATE, Permission.ENTITY_UPDATE,
    Permission.LEAD_READ, Permission.LEAD_CREATE, Permission.LEAD_UPDATE,
    Permission.OPPORTUNITY_READ, Permission.OPPORTUNITY_CREATE
  ],
  
  [Role.PROJECT_MANAGER]: [
    Permission.ENTITY_READ, Permission.PROJECT_READ, Permission.PROJECT_CREATE,
    Permission.PROJECT_UPDATE, Permission.TASK_READ, Permission.TASK_CREATE,
    Permission.LEDGER_READ
  ],
  
  [Role.BANK_LIAISON]: [
    Permission.BANK_ACCOUNT_READ, Permission.BANK_RECONCILE,
    Permission.PAYMENT_READ, Permission.PAYMENT_INITIATE,
    Permission.LEDGER_READ, Permission.INVOICE_READ
  ],
  
  // User Roles
  [Role.EMPLOYEE]: [
    Permission.ENTITY_READ, Permission.LEDGER_READ,
    Permission.EXPENSE_CLAIM_CREATE, Permission.LEAVE_REQUEST
  ],
  
  [Role.DATA_CLERK]: [
    Permission.ENTITY_CREATE, Permission.ENTITY_READ,
    Permission.INVOICE_CREATE, Permission.INVOICE_READ,
    Permission.LEDGER_CREATE, Permission.LEDGER_READ
  ],
  
  // Tax Roles
  [Role.TAXPAYER]: [
    Permission.INVOICE_CREATE, Permission.INVOICE_READ, Permission.INVOICE_SUBMIT,
    Permission.INVOICE_VERIFY_IRN, Permission.VAT_FILE, Permission.VAT_READ,
    Permission.WHT_FILE, Permission.WHT_READ, Permission.TOT_FILE, Permission.TOT_READ,
    Permission.PAYMENT_INITIATE, Permission.PAYMENT_READ,
    Permission.ENTITY_READ, Permission.BANK_ACCOUNT_READ,
    Permission.DISASTER_DONATE, Permission.DISASTER_READ
  ],
  
  [Role.VERIFIED_TAXPAYER]: [
    ...ROLE_PERMISSIONS[Role.TAXPAYER],
    Permission.INVOICE_UPDATE, Permission.LICENSE_READ
  ],
  
  [Role.MOR_COLLECTOR]: [
    Permission.ENTITY_READ, Permission.ENTITY_VERIFY,
    Permission.INVOICE_READ, Permission.INVOICE_VERIFY_IRN,
    Permission.VAT_READ, Permission.WHT_READ, Permission.TOT_READ,
    Permission.CUSTOMS_READ, Permission.PAYMENT_READ,
    Permission.DISASTER_READ, Permission.AUDIT_LOG_READ
  ],
  
  [Role.MOR_OFFICER]: [
    ...ROLE_PERMISSIONS[Role.MOR_COLLECTOR],
    Permission.INVOICE_APPROVE, Permission.VAT_APPROVE,
    Permission.LICENSE_CREATE, Permission.LICENSE_APPROVE,
    Permission.CUSTOMS_DECLARE, Permission.CUSTOMS_GUARANTEE,
    Permission.DISASTER_DISBURSE_APPROVE, Permission.DISASTER_REPORT_GENERATE,
    Permission.USER_MANAGE, Permission.ROLE_ASSIGN
  ],
  
  // external-auditor / Audit
  [Role.VERIFIED_AUDITOR]: [
    ...ROLE_PERMISSIONS[Role.EXTERNAL_AUDITOR],
    Permission.AUDIT_OPINION, Permission.AABE_COMPLIANCE
  ],
  
  // Integration
  [Role.DEVELOPER]: [
    Permission.API_KEY_CREATE, Permission.WEBHOOK_REGISTER,
    Permission.EVENT_SUBSCRIBE, Permission.ENTITY_READ,
    Permission.INVOICE_READ, Permission.LEDGER_READ
  ],
  
  [Role.CLIENT]: [
    Permission.API_KEY_CREATE, Permission.ENTITY_READ,
    Permission.INVOICE_READ, Permission.INVOICE_CREATE,
    Permission.PAYMENT_INITIATE
  ],
  
  [Role.PARTNER]: [
    Permission.API_KEY_CREATE, Permission.WEBHOOK_REGISTER,
    Permission.EVENT_PUBLISH, Permission.EVENT_SUBSCRIBE,
    Permission.ENTITY_READ, Permission.INVOICE_READ,
    Permission.LEDGER_READ, Permission.BANK_ACCOUNT_READ
  ],
  
  [Role.POS_SYNC_MACHINE]: [
    Permission.INVOICE_CREATE, Permission.INVOICE_READ,
    Permission.PAYMENT_INITIATE, Permission.ENTITY_READ
  ],
  
  [Role.VERIFIED_POS_SYNC]: [
    ...ROLE_PERMISSIONS[Role.POS_SYNC_MACHINE],
    Permission.INVOICE_UPDATE, Permission.INVOICE_VERIFY_IRN
  ],
  
  // Pending
  [Role.GUEST_PENDING_VERIFICATION]: [
    Permission.ENTITY_READ
  ],
  
  [Role.OVDS]: [
    Permission.EVENT_PUBLISH, Permission.EVENT_SUBSCRIBE,
    Permission.ENTITY_READ, Permission.INVOICE_READ,
    Permission.LEDGER_READ, Permission.AUDIT_LOG_READ
  ]
};
```

---

## NestJS Guards

### Roles Guard

```typescript
// packages/shared-domains/src/infra/guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionService: PermissionService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>('roles', [
      context.getHandler(),
      context.getClass()
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // No role restriction
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.roles) {
      return false;
    }

    // Check if user has any of the required roles
    const hasRole = user.roles.some((role: Role) => requiredRoles.includes(role));
    
    if (!hasRole) {
      throw new ForbiddenException(`Required roles: ${requiredRoles.join(', ')}`);
    }

    return true;
  }
}

// Usage
@Controller('vat')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VatController {
  @Post('filings')
  @Roles(Role.TAXPAYER, Role.VERIFIED_TAXPAYER, Role.MOR_OFFICER)
  async fileVatReturn(@Body() dto: VatFilingDto, @CurrentUser() user: User) {
    // Only taxpayers and MoR officers can file VAT
  }

  @Get('dashboard')
  @Roles(Role.TAXPAYER, Role.VERIFIED_TAXPAYER, Role.MOR_OFFICER, Role.FINANCE, Role.ACCOUNTING)
  async getVatDashboard(@CurrentUser() user: User) {
    // Taxpayers, MoR, and finance can view dashboard
  }
}
```

### Permissions Guard

```typescript
// packages/shared-domains/src/infra/guards/permissions.guard.ts
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionService: PermissionService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>('permissions', [
      context.getHandler(),
      context.getClass()
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.permissions) {
      return false;
    }

    // Super users bypass permission checks
    if (SUPER_USER_ROLES.some(r => user.roles.includes(r))) {
      return true;
    }

    const hasPermission = requiredPermissions.every((perm: Permission) =>
      user.permissions.includes(perm)
    );

    if (!hasPermission) {
      throw new ForbiddenException(`Required permissions: ${requiredPermissions.join(', ')}`);
    }

    return true;
  }
}

// Usage
@Controller('disaster-fund')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DisasterFundController {
  @Post('donations')
  @Permissions(Permission.DISASTER_DONATE)
  async donate(@Body() dto: DonationDto) { }

  @Post('disbursements')
  @Permissions(Permission.DISASTER_DISBURSE_REQUEST)
  async requestDisbursement(@Body() dto: DisbursementRequestDto) { }

  @Post('disbursements/:id/approve')
  @Permissions(Permission.DISASTER_DISBURSE_APPROVE)
  @Roles(Role.MOR_OFFICER, Role.ADMIN, Role.SUPERADMIN)
  async approveDisbursement(@Param('id') id: string) { }

  @Get('reports')
  @Permissions(Permission.DISASTER_REPORT_READ)
  @Roles(Role.MOR_OFFICER, Role.ADMIN, Role.VERIFIED_AUDITOR, Role.FINANCE)
  async getReports() { }
}
```

### Module Subscription Guard

```typescript
// packages/shared-domains/src/infra/guards/module-subscription.guard.ts
@Injectable()
export class ModuleSubscriptionGuard implements CanActivate {
  constructor(
    private moduleRegistry: ModuleRegistry,
    private reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredModules = this.reflector.getAllAndOverride<string[]>('modules', [
      context.getHandler(),
      context.getClass()
    ]);

    if (!requiredModules || requiredModules.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const companyId = request.headers['x-company-id'] || user.companyId;

    if (!companyId) {
      throw new BadRequestException('Company context required');
    }

    // Check if company has all required modules enabled
    const enabledModules = await this.moduleRegistry.getEnabledModules(companyId);
    const hasModules = requiredModules.every(m => enabledModules.includes(m));

    if (!hasModules) {
      throw new ForbiddenException(
        `Required modules not enabled: ${requiredModules.filter(m => !enabledModules.includes(m)).join(', ')}`
      );
    }

    return true;
  }
}

// Usage
@Controller('hr')
@UseGuards(JwtAuthGuard, ModuleSubscriptionGuard)
@Modules('hr', 'payroll')
export class HrController { }
```

---

## Frontend RBAC (React)

### Auth Context

```typescript
// apps/frontend/src/rbac/AuthContext.tsx
interface AuthContextValue {
  user: User | null;
  permissions: Permission[];
  roles: Role[];
  companyId: string | null;
  can: (permission: Permission) => boolean;
  canAny: (permissions: Permission[]) => boolean;
  canAll: (permissions: Permission[]) => boolean;
  is: (...roles: Role[]) => boolean;
  isAtLeast: (role: Role) => boolean;
  vatLevel: () => VatAccessLevel;
  accessLevel: () => AccessLevel;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  // Load user from token
  useEffect(() => {
    const token = getToken();
    if (token) {
      const decoded = jwtDecode(token);
      setUser(decoded);
      setRoles(decoded.roles || []);
      setPermissions(computePermissions(decoded.roles));
    }
  }, []);

  const can = useCallback((permission: Permission) => permissions.includes(permission), [permissions]);
  const canAny = useCallback((perms: Permission[]) => perms.some(p => permissions.includes(p)), [permissions]);
  const canAll = useCallback((perms: Permission[]) => perms.every(p => permissions.includes(p)), [permissions]);
  const is = useCallback((...roles: Role[]) => roles.some(r => roles.includes(r)), [roles]);
  const isAtLeast = useCallback((role: Role) => 
    roles.some(r => ROLE_HIERARCHY[r] <= ROLE_HIERARCHY[role]), [roles]);

  return (
    <AuthContext.Provider value={{ user, permissions, roles, can, canAny, canAll, is, isAtLeast, vatLevel, accessLevel }}>
      {children}
    </AuthContext.Provider>
  );
}
```

### Route Guards

```typescript
// apps/frontend/src/rbac/ProtectedRoute.tsx
interface ProtectedRouteProps {
  children: React.ReactNode;
  permissions?: Permission[];
  roles?: Role[];
  modules?: string[];
  fallback?: React.ReactNode;
}

export function ProtectedRoute({ children, permissions, roles, modules, fallback }: ProtectedRouteProps) {
  const { can, canAll, is, isAtLeast } = useAuth();
  const { activeModules } = useModuleRegistry();

  // Check permissions
  if (permissions && !canAll(permissions)) {
    return <>{fallback || <AccessDenied />}</>;
  }

  // Check roles
  if (roles && !is(...roles)) {
    return <>{fallback || <AccessDenied />}</>;
  }

  // Check modules
  if (modules && !modules.every(m => activeModules.includes(m))) {
    return <>{fallback || <ModuleNotEnabled modules={modules} />}</>;
  }

  return <>{children}</>;
}

// Usage in routes
<Routes>
  <Route path="/vat/*" element={
    <ProtectedRoute permissions={[Permission.VAT_READ]}>
      <VatRoutes />
    </ProtectedRoute>
  } />
  
  <Route path="/disaster-fund/*" element={
    <ProtectedRoute permissions={[Permission.DISASTER_READ]}>
      <DisasterFundRoutes />
    </ProtectedRoute>
  } />
  
  <Route path="/admin/*" element={
    <ProtectedRoute roles={[Role.ADMIN, Role.SUPERADMIN, Role.SPURADMIN]}>
      <AdminRoutes />
    </ProtectedRoute>
  } />
  
  <Route path="/hr/*" element={
    <ProtectedRoute modules={['hr']} permissions={[Permission.ENTITY_READ]}>
      <HrRoutes />
    </ProtectedRoute>
  } />
</Routes>
```

### Permission-Based UI Rendering

```typescript
// apps/frontend/src/hooks/usePermissions.ts
export function usePermissions() {
  const { can, canAny, canAll, is, isAtLeast } = useAuth();
  
  return {
    // Components
    canCreateInvoice: () => can(Permission.INVOICE_CREATE),
    canApproveInvoice: () => can(Permission.INVOICE_APPROVE),
    canFileVat: () => can(Permission.VAT_FILE),
    canViewFinancials: () => can(Permission.FINANCIAL_STATEMENTS_READ),
    canManageDisasterFund: () => can(Permission.DISASTER_DISBURSE_APPROVE),
    canAudit: () => can(Permission.AUDIT_PERFORM),
    
    // Roles
    isTaxpayer: () => is(Role.TAXPAYER, Role.VERIFIED_TAXPAYER),
    isMoROfficer: () => is(Role.MOR_OFFICER, Role.MOR_COLLECTOR),
    isAuditor: () => is(Role.AUDITOR, Role.EXTERNAL_AUDITOR, Role.VERIFIED_AUDITOR),
    isAdmin: () => is(Role.ADMIN, Role.SUPERADMIN, Role.SPURADMIN),
    isFinance: () => is(Role.FINANCE, Role.ACCOUNTING),
    
    // Hierarchy
    isAtLeastFinance: () => isAtLeast(Role.FINANCE),
    isAtLeastMoR: () => isAtLeast(Role.MOR_OFFICER),
    
    // Raw checkers
    can,
    canAny,
    canAll,
    is,
    isAtLeast
  };
}

// Usage in components
function InvoiceActions({ invoice }: { invoice: Invoice }) {
  const { canApproveInvoice, canCreateInvoice, isAuditor } = usePermissions();
  
  return (
    <div className="flex gap-2">
      {canCreateInvoice() && <Button onClick={createInvoice}>Create Invoice</Button>}
      {canApproveInvoice() && invoice.status === 'SUBMITTED' && (
        <Button onClick={() => approveInvoice(invoice.id)}>Approve</Button>
      )}
      {isAuditor() && (
        <Button variant="ghost" onClick={() => auditInvoice(invoice.id)}>Audit</Button>
      )}
    </div>
  );
}
```

---

## Database RBAC Tables

```prisma
model Role {
  id          String   @id @default(uuid()) @db.Uuid
  code        String   @unique @db.VarChar(50)  // Matches Role enum
  name        String   @db.VarChar(100)
  description String?  @db.Text
  level       Int      // Hierarchy level (1 = highest)
  isSystem    Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  permissions RolePermission[]
  userRoles   UserRole[]
  
  @@schema("ovds_core")
}

model Permission {
  id          String   @id @default(uuid()) @db.Uuid
  code        String   @unique @db.VarChar(100)  // Matches Permission enum
  name        String   @db.VarChar(200)
  description String?  @db.Text
  category    String   @db.VarChar(50)  // ENTITY, FISCAL, LEDGER, BANK, etc.
  createdAt   DateTime @default(now())
  
  roles       RolePermission[]
  
  @@schema("ovds_core")
}

model RolePermission {
  id           String     @id @default(uuid()) @db.Uuid
  roleId       String     @db.Uuid
  permissionId String     @db.Uuid
  grantedAt    DateTime   @default(now())
  grantedBy    String?    @db.Uuid
  
  role         Role       @relation(fields: [roleId], references: [id])
  permission   Permission @relation(fields: [permissionId], references: [id])
  
  @@unique([roleId, permissionId])
  @@schema("ovds_core")
}

model UserRole {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String   @db.Uuid  // UniversalEntity ID
  roleId    String   @db.Uuid
  companyId String?  @db.Uuid  // Company-scoped role
  tenantId  String?  @db.Uuid  // Tenant-scoped role
  assignedAt DateTime @default(now())
  assignedBy String? @db.Uuid
  expiresAt DateTime?
  
  role      Role     @relation(fields: [roleId], references: [id])
  
  @@unique([userId, roleId, companyId, tenantId])
  @@index([userId])
  @@index([companyId])
  @@index([tenantId])
  @@schema("ovds_core")
}
```

---

## Testing RBAC

```typescript
// test/rbac/permissions.spec.ts
describe('RBAC Permissions', () => {
  let permissionService: PermissionService;
  
  beforeEach(() => {
    permissionService = new PermissionService();
  });

  describe('Role Hierarchy', () => {
    it('SPURADMIN should have all permissions', () => {
      const perms = permissionService.getPermissionsForRole(Role.SPURADMIN);
      expect(perms).toHaveLength(Object.values(Permission).length);
    });

    it('TAXPAYER should have invoice create but not approve', () => {
      const perms = permissionService.getPermissionsForRole(Role.TAXPAYER);
      expect(perms).toContain(Permission.INVOICE_CREATE);
      expect(perms).toContain(Permission.INVOICE_SUBMIT);
      expect(perms).not.toContain(Permission.INVOICE_APPROVE);
    });

    it('MOR_OFFICER should have disaster fund approve', () => {
      const perms = permissionService.getPermissionsForRole(Role.MOR_OFFICER);
      expect(perms).toContain(Permission.DISASTER_DISBURSE_APPROVE);
      expect(perms).toContain(Permission.DISASTER_REPORT_GENERATE);
    });
  });

  describe('Permission Computation', () => {
    it('should compute permissions from multiple roles', () => {
      const perms = permissionService.computePermissions([Role.TAXPAYER, Role.SALES]);
      expect(perms).toContain(Permission.INVOICE_CREATE);
      expect(perms).toContain(Permission.VAT_FILE);
      expect(perms).toContain(Permission.CUSTOMER_CREATE);
    });
  });

  describe('Guards', () => {
    it('RolesGuard should allow matching role', () => {
      const context = createMockContext({ roles: [Role.TAXPAYER] });
      const guard = new RolesGuard(mockReflector, permissionService);
      
      // @Roles(Role.TAXPAYER) on handler
      mockReflector.getAllAndOverride.mockReturnValue([Role.TAXPAYER]);
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('RolesGuard should deny non-matching role', () => {
      const context = createMockContext({ roles: [Role.EMPLOYEE] });
      const guard = new RolesGuard(mockReflector, permissionService);
      
      mockReflector.getAllAndOverride.mockReturnValue([Role.TAXPAYER]);
      
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });
});
```

---

## Related Skills

- `ovds-core-identifiers` — TIN/Fayda ID used in authentication
- `ovds-nestjs-backend` — Guard integration in NestJS controllers
- `ovds-api-spec` — RBAC metadata in API contracts
- `ovds-database-schema` — Role/Permission/UserRole tables
- `ovds-test-suite` — RBAC testing patterns
- `ovds-docker-cicd` — RBAC migration deployment
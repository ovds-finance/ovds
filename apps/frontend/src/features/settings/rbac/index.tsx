/* eslint-disable */
/**
 * RBAC feature barrel — exports all views, panels, badges, and the data hook.
 * Extracted from RolePermissions.tsx for maintainability.
 */

// Data hook + helper functions (useRbacStaticData, applyTemplate, calcRiskScore, etc.)
export * from './rbac-data';

// Primitive badges and chips
export { RoleBadge, RiskBadge, MfaBadge, PermChip } from './rbac-badges';

// Role + matrix views
export { ByRoleView, MatrixView, DiffView, GroupView, CoverageView, RoutesView } from './rbac-role-views';

// Compliance views
export { IFRSView, OvdsView, SmartRulesView, RiskView, SodView, SimulateView, AuditView } from './rbac-compliance-views';

// Policy views
export { PolicyView, AppAccessView, OverridesView } from './rbac-policy-views';

// Policy panels
export { SecurityPolicyPanel, PolicySimulatePanel, PolicyHistoryPanel, AllCompaniesPanel } from './rbac-policy-panels';

// Hierarchy panels
export { AbacBadge, RoleHierarchyPanel, PolicyRoleCheckPanel } from './rbac-hierarchy-panels';

// CRUD views
export { PermissionsCrudView, CustomRolesCrudView } from './rbac-crud-views';

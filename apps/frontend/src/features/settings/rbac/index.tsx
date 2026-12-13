/* eslint-disable */
/**
 * RBAC feature barrel — exports all views, panels, badges, and the data hook.
 * Extracted from RolePermissions.tsx for maintainability.
 */

// Data hook + helper functions (useRbacStaticData, applyTemplate, calcRiskScore, etc.)
export * from './rbac-data';

// Primitive badges and chips
export { default as RoleBadge }  from './rbac-badges';
export { default as RiskBadge }  from './rbac-badges';
export { default as MfaBadge }   from './rbac-badges';
export { default as PermChip }   from './rbac-badges';

// Role + matrix views
export { default as ByRoleView }    from './rbac-role-views';
export { default as MatrixView }    from './rbac-role-views';
export { default as DiffView }      from './rbac-role-views';
export { default as GroupView }     from './rbac-role-views';
export { default as CoverageView }  from './rbac-role-views';
export { default as RoutesView }    from './rbac-role-views';

// Compliance views
export { default as IFRSView }       from './rbac-compliance-views';
export { default as OvdsView }       from './rbac-compliance-views';
export { default as SmartRulesView } from './rbac-compliance-views';
export { default as RiskView }       from './rbac-compliance-views';
export { default as SodView }        from './rbac-compliance-views';
export { default as SimulateView }   from './rbac-compliance-views';
export { default as AuditView }      from './rbac-compliance-views';

// Policy views
export { default as PolicyView }    from './rbac-policy-views';
export { default as AppAccessView } from './rbac-policy-views';
export { default as OverridesView } from './rbac-policy-views';

// Policy panels
export { default as SecurityPolicyPanel }  from './rbac-policy-panels';
export { default as PolicySimulatePanel }  from './rbac-policy-panels';
export { default as PolicyHistoryPanel }   from './rbac-policy-panels';
export { default as AllCompaniesPanel }    from './rbac-policy-panels';

// Hierarchy panels
export { default as AbacBadge }              from './rbac-hierarchy-panels';
export { default as RoleHierarchyPanel }     from './rbac-hierarchy-panels';
export { default as PolicyRoleCheckPanel }   from './rbac-hierarchy-panels';

// CRUD views
export { default as PermissionsCrudView } from './rbac-crud-views';
export { default as CustomRolesCrudView } from './rbac-crud-views';

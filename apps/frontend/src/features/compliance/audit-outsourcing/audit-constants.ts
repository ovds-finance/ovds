/* eslint-disable */
// Extracted from AuditOutsourcing.tsx — types & constants
export const ENGAGEMENT_STEPS: EngagementStatus[] = [ 'CONSULTATION', 'PLANNING', 'FIELDWORK', 'REPORTING', 'FOLLOWUP', 'COMPLETED',];
export const ENGAGEMENT_LABELS: Record<EngagementStatus, string> = { CONSULTATION: 'Consultation', PLANNING: 'Planning', FIELDWORK: 'Fieldwork', REPORTING: 'Reporting', FOLLOWUP: 'Follow-up', COMPLETED: 'Completed' };
export const ENGAGEMENT_COLORS: Record<EngagementStatus, string> = { CONSULTATION: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300', PLANNING: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', FIELDWORK: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', REPORTING: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', FOLLOWUP: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300', COMPLETED: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300' };
export const ENGAGEMENT_DOT: Record<EngagementStatus, string> = { CONSULTATION: 'bg-teal-500', PLANNING: 'bg-[var(--pro-azure-50)]0', FIELDWORK: 'bg-amber-500', REPORTING: 'bg-orange-500', FOLLOWUP: 'bg-cyan-500', COMPLETED: 'bg-[var(--pro-azure-50)]0' };
export const ENGAGEMENT_BORDER: Record<EngagementStatus, string> = { CONSULTATION: 'border-t-teal-400', PLANNING: 'border-t-[var(--pro-azure)]', FIELDWORK: 'border-t-amber-400', REPORTING: 'border-t-orange-400', FOLLOWUP: 'border-t-cyan-400', COMPLETED: 'border-t-[var(--pro-azure)]' };
export const SEVERITY_COLORS: Record<Severity, string> = { LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300', MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', HIGH: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', CRITICAL: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' };
export const FINDING_STATUS_COLORS: Record<string, string> = { OPEN: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300', IN_PROGRESS: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', RESOLVED: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300' };
export const INPUT_CLS = 'w-full border border-slate-200 dark:border-slate-600 rounded-xl px-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400';
export const AUDIT_TYPE_LABELS: Record<AuditType, string> = { FINANCIAL_STATEMENT: 'Financial Statement', COMPLIANCE: 'Compliance', RISK_ASSESSMENT: 'Risk Assessment', INTERNAL_CONTROL: 'Internal Control', TAX_COMPLIANCE: 'Tax Compliance', INTERNAL: 'Internal Audit', OTHER: 'Other' };
export const AUDIT_TYPE_COLORS: Record<AuditType, string> = { FINANCIAL_STATEMENT: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', COMPLIANCE: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300', RISK_ASSESSMENT: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', INTERNAL_CONTROL: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300', TAX_COMPLIANCE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', INTERNAL: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', OTHER: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300' };
export const RISK_COLORS: Record<RiskLevel, string> = { LOW: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', MEDIUM: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', HIGH: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' };
export const fmt = (n: number) => new Intl.NumberFormat().format(n);// Best-practice checklist items (static, no backend needed)
export const BEST_PRACTICES = [ 'Define clear audit objectives and scope before engagement', 'Select a firm with proven industry expertise', 'Ensure data security protocols are agreed upon in writing', 'Schedule regular check-ins throughout the audit process', 'Review the audit report thoroughly before filing', 'Track all findings and assign owners for remediation', 'Prepare documentation and records well in advance', 'Follow up on all open findings within 30 days',];

// -- Helpers -------------------------------------------------------------------
export const isOverdue = (eng: AuditEngagement) => eng.status !== 'COMPLETED' && !!eng.endDate && new Date(eng.endDate) < new Date();
export const daysLeft = (endDate: string) => Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
export const fmtDate = (d: string) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

// -- Shared UI -----------------------------------------------------------------
export interface BadgeProps {
  label: string;
  className?: string;
}

// -- Domain types (moved from AuditOutsourcing.tsx) -----------------------------
export type FirmStatus = 'ACTIVE' | 'INACTIVE';
export type EngagementStatus = 'CONSULTATION' | 'PLANNING' | 'FIELDWORK' | 'REPORTING' | 'FOLLOWUP' | 'COMPLETED';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AuditType = 'FINANCIAL_STATEMENT' | 'COMPLIANCE' | 'RISK_ASSESSMENT' | 'INTERNAL_CONTROL' | 'TAX_COMPLIANCE' | 'INTERNAL' | 'OTHER';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export interface AuditFirm { id: string; name: string; contactPerson?: string; email?: string; phone?: string; industry?: string; notes?: string; status: FirmStatus; rating?: number; createdAt: string; _count?: { engagements: number };}
export interface Attachment { id: string; filename: string; mimeType: string; fileSize: number; description?: string; createdAt: string; uploadedBy?: string;}
export interface AuditEngagement { id: string; firmId?: string | null; title: string; scope?: string; status: EngagementStatus; auditType?: AuditType; riskLevel?: RiskLevel; startDate?: string; endDate?: string; notes?: string; reportSummary?: string; budget?: number; actualCost?: number; referenceDocUrl?: string; createdAt: string; firm?: { id: string; name: string } | null; _count?: { findings: number; comments: number }; attachments?: Attachment[];}
export interface AuditComment { id: string; engagementId: string; content: string; authorName?: string; createdAt: string;}
export interface AuditFinding { id: string; engagementId: string; title: string; description?: string; severity: Severity; recommendation?: string; resolution?: string; status: string; dueDate?: string; assignedTo?: string; referenceDocUrl?: string; createdAt: string; attachments?: Attachment[];}
export interface Analytics { byStatus: Record<string, number>; byType: Record<string, number>; findingsBySeverity: Record<string, number>; findingsByStatus: Record<string, number>; totalBudget: number; totalActual: number; monthlyTrend: { label: string; count: number }[];}
export interface Stats { firms: number; totalEngagements: number; active: number; completed: number; openFindings: number; overdue: number; criticalFindings: number;}

/* eslint-disable */
// Extracted from Reports.tsx — ApprovalsTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { useAuth } from '../../../../rbac/AuthContext';
import { AlertCircle, Btn, CheckCircle, ChevronRight, Clock, GitBranch, Icon, ShieldCheck, approveRequest, formatReportCurrency, rejectRequest, seedApprovalRules, toast, useApprovalRules, usePendingApprovals, prompt } from './shared-imports';

const ApprovalsTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const { user } = useAuth();
  const [view, setView] = React.useState<'pending' | 'rules'>('pending');
  const [seeding, setSeeding] = React.useState(false);
  const [acting, setActing] = React.useState<Record<string, boolean>>({});
  const { rules, loading: rulesLoading, refetch: refetchRules } = useApprovalRules(companyId);
  const { requests, loading: pendingLoading, refetch: refetchPending } = usePendingApprovals(companyId);
  const fmt = (n: number) => formatReportCurrency(n, currency);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const result = await seedApprovalRules(companyId);
      toast.success(`${result.seeded ?? 0} default approval rules created`);
      refetchRules();
    } catch { toast.error('Failed to seed rules'); }
    finally { setSeeding(false); }
  };

  const handleApprove = async (requestId: string) => {
    setActing(prev => ({ ...prev, [requestId]: true }));
    try {
      const result = await approveRequest(requestId, companyId);
      toast.success(result.fullyApproved ? 'Fully approved ✓' : `Approved — now at level ${result.nextLevel}`);
      refetchPending();
    } catch (err: any) { toast.error(err?.response?.data?.message ?? 'Failed to approve'); }
    finally { setActing(prev => ({ ...prev, [requestId]: false })); }
  };

  const handleReject = async (requestId: string) => {
    const reason = await prompt({ title: 'Rejection reason:', message: 'Please provide a reason for rejecting this request.' });
    if (!reason) return;
    setActing(prev => ({ ...prev, [requestId]: true }));
    try {
      await rejectRequest(requestId, reason, companyId);
      toast.success('Request rejected');
      refetchPending();
    } catch { toast.error('Failed to reject'); }
    finally { setActing(prev => ({ ...prev, [requestId]: false })); }
  };

  const STATUS_COLORS: Record<string, string> = {
    PENDING:   'bg-amber-50 text-amber-700 border-amber-200',
    APPROVED:  'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
    REJECTED:  'bg-rose-50 text-rose-700 border-rose-200',
    ESCALATED: 'bg-violet-50 text-violet-700 border-violet-200',
    CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
  };

  const RESOURCE_ICONS: Record<string, 'INVOICE' | 'MONEY' | 'CHART' | 'REFRESH' | 'EMPLOYEE' | 'ITEM'> = {
    INVOICE: 'INVOICE', BILL: 'INVOICE', EXPENSE: 'MONEY',
    JOURNAL_ENTRY: 'CHART', FUND_TRANSFER: 'REFRESH',
    PAYROLL: 'EMPLOYEE', PURCHASE_ORDER: 'ITEM',
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <GitBranch size={16} className="text-[var(--pro-azure)]" />
            Approval Workflow Engine
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Multi-level, amount-threshold-aware approvals for all financial documents
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-xl border border-slate-200 overflow-hidden">
            {(['pending', 'rules'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-3 py-1.5 text-xs font-bold capitalize transition-colors ${view === v ? 'bg-[var(--pro-azure)] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>
                {v === 'pending' ? `Pending (${requests.length})` : 'Rules'}
              </button>
            ))}
          </div>
          {view === 'rules' && (
            <Btn variant="secondary" size="sm" onClick={handleSeed} disabled={seeding}>
              {seeding ? 'Seeding…' : 'Seed Defaults'}
            </Btn>
          )}
        </div>
      </div>

      {/* PENDING APPROVALS VIEW */}
      {view === 'pending' && (
        <div className="space-y-4">
          {pendingLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))
          ) : requests.length === 0 ? (
            <div className="ovds-empty py-16">
              <ShieldCheck size={28} className="text-[var(--pro-azure)] mb-2" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">No pending approvals</p>
              <p className="text-[11px] text-slate-400 mt-1">All documents for your role have been processed</p>
            </div>
          ) : requests.map(req => {
            const currentLevel = req.levels.find(l => l.level === req.currentLevel);
            const isMyLevel = currentLevel?.requiredRole === user?.role || user?.role === 'ADMIN';
            return (
              <div key={req.id} className="ovds-widget-card p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[var(--pro-azure-50)] dark:bg-green-950/20 border border-[var(--pro-azure-100)] dark:border-green-800 flex items-center justify-center shrink-0">
                      <Icon name={RESOURCE_ICONS[req.resourceType ?? 'ITEM'] ?? 'ITEM' as any} size={15} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{req.resourceType}</p>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_COLORS[req.status] ?? ''}`}>{req.status}</span>
                        <span className="text-[10px] text-slate-400">Level {req.currentLevel}/{req.levels.length}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 font-mono">Ref: {req.resourceId?.slice(0, 12) ?? ''}…</p>
                      {req.notes && <p className="text-[11px] text-slate-400 mt-1 italic">{req.notes}</p>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-black tabular-nums text-slate-800 dark:text-slate-100">{fmt(req.amount ?? 0)}</p>
                    {currentLevel && (
                      <p className="text-[10px] text-slate-400 mt-0.5">Awaiting: <span className="font-bold text-amber-600">{currentLevel.label}</span></p>
                    )}
                  </div>
                </div>

                {/* Level progress */}
                <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {req.levels.map((l, i) => (
                    <React.Fragment key={l.level}>
                      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold border ${l.status === 'APPROVED' ? 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]' : l.status === 'REJECTED' ? 'bg-rose-50 text-rose-700 border-rose-200' : l.level === req.currentLevel ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-white text-slate-400 border-slate-200'}`}>
                        {l.status === 'APPROVED' ? <CheckCircle size={10} /> : l.status === 'REJECTED' ? <AlertCircle size={10} /> : <Clock size={10} />}
                        {l.label}
                      </div>
                      {i < req.levels.length - 1 && <ChevronRight size={12} className="text-slate-300 shrink-0" />}
                    </React.Fragment>
                  ))}
                </div>

                {/* Action buttons */}
                {isMyLevel && req.status === 'PENDING' && (
                  <div className="flex items-center gap-2 mt-3">
                    <Btn
                      variant="primary" size="sm"
                      onClick={() => handleApprove(req.id)}
                      disabled={acting[req.id]}
                      icon={<CheckCircle size={11} />}
                    >
                      {acting[req.id] ? 'Approving…' : 'Approve'}
                    </Btn>
                    <Btn
                      variant="ghost" size="sm"
                      onClick={() => handleReject(req.id)}
                      disabled={acting[req.id]}
                      className="text-rose-600 hover:bg-rose-50 border-rose-200"
                    >
                      Reject
                    </Btn>
                    <p className="text-[10px] text-slate-400 ml-auto">
                      Submitted {new Date(req.createdAt).toLocaleDateString('en-ET')}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* RULES VIEW */}
      {view === 'rules' && (
        <div className="space-y-4">
          {rulesLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))
          ) : rules.length === 0 ? (
            <div className="ovds-empty py-16">
              <GitBranch size={28} className="text-slate-400 mb-2" />
              <p className="font-semibold text-slate-700">No approval rules configured</p>
              <p className="text-[11px] text-slate-400 mt-1 mb-4">Seed the defaults to get started</p>
              <Btn variant="primary" size="sm" onClick={handleSeed} disabled={seeding}>
                {seeding ? 'Seeding…' : 'Seed Default Rules'}
              </Btn>
            </div>
          ) : rules.map(rule => (
            <div key={rule.id} className="ovds-widget-card p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border border-[var(--pro-azure-100)]">{rule.resourceType}</span>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{rule.name}</p>
                    {!rule.isActive && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">INACTIVE</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Applies when amount ≥ {fmt(rule.minAmount ?? 0)}{rule.maxAmount ? ` and < ${fmt(rule.maxAmount)}` : ''}
                    · <span className={`font-bold ${rule.rejectionPolicy === 'STOP' ? 'text-rose-600' : 'text-amber-600'}`}>{rule.rejectionPolicy}</span>
                  </p>
                </div>
                <span className="text-[10px] text-slate-400">{rule.levels.length} level{rule.levels.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {rule.levels.map((l, i) => (
                  <React.Fragment key={l.level}>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px]">
                      <span className="w-4 h-4 rounded-full bg-[var(--pro-azure)] text-white text-[9px] font-black flex items-center justify-center">{l.level}</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{l.label}</span>
                      <span className="text-slate-400">({l.requiredRole})</span>
                      {(l.timeoutHours ?? 0) > 0 && <span className="text-[9px] text-amber-500">{l.timeoutHours}h timeout</span>}
                      {l.minAmount && <span className="text-[9px] text-slate-400">≥{fmt(l.minAmount)}</span>}
                    </div>
                    {i < rule.levels.length - 1 && <ChevronRight size={12} className="text-slate-300 shrink-0" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// SAF-T Export Tab — Standard Audit File for Tax (ERCA compliance)
// ══════════════════════════════════════════════════════════════════════════════

export default ApprovalsTab;

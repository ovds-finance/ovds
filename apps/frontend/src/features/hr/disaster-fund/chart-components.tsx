/* eslint-disable */
// Extracted from DisasterFund.tsx — ShortcutsModal, Skeleton, StatsSkeleton, SortIcon, MiniBarChart, DonutChart
import { ChevronDown, ChevronRight, ChevronUp, History, Search, X } from 'lucide-react';
import type { AuditEntry, FundCategory, FundStatus, SortDir, TrendPoint } from './types-and-constants';
import { CATEGORY_LABELS, CAT_COLORS, STATUS_CLS, fmt } from './disaster-fund-components';
import { useState } from 'react';

export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    onClick={onClose}
  >
    <div
      className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-sm shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">Keyboard Shortcuts</h3>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-900 transition-colors"
        >
          <X size={16} />
        </button>
      </div>
      <div className="p-4 space-y-1.5">
        {[
          ['N', 'New contribution'],
          ['?', 'Toggle shortcuts panel'],
          ['Esc', 'Close modal / collapse row'],
          ['Enter', 'Confirm inline edit'],
          ['↑ / ↓', 'Sort column (click header)'],
        ].map(([key, desc]) => (
          <div
            key={key}
            className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
          >
            <span className="ovds-caption">{desc}</span>
            <kbd className="px-2 py-0.5 bg-slate-200 border border-slate-300 rounded text-[10px] text-slate-600 font-mono">
              {key}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// -- Skeleton loader -----------------------------------------------------------
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 rounded-lg ${className}`} />
);
export const StatsSkeleton = () => (
  <div className="ovds-grid-layout cols-4">
    {[...Array(4)].map((_, i) => (
      <div
        key={i}
        className="bg-white border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm p-4 space-y-3"
      >
        <Skeleton className="w-8 h-8 rounded-lg" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-6 w-32" />
      </div>
    ))}
  </div>
);

// -- Sort icon -----------------------------------------------------------------
export const SortIcon: React.FC<{
  col: string;
  sortCol: string;
  sortDir: SortDir;
}> = ({ col, sortCol, sortDir }) => {
  if (col !== sortCol)
    return <ChevronDown size={10} className="text-slate-400 ml-0.5" />;
return sortDir === 'asc' ? (
    <ChevronUp size={10} className="text-[var(--pro-azure)] ml-0.5" />
  ) : (
    <ChevronDown size={10} className="text-[var(--pro-azure)] ml-0.5" />
  );}

// -- Mini bar chart ------------------------------------------------------------
export const MiniBarChart: React.FC<{ data: TrendPoint[] }> = ({ data }) => {
  if (!data.length)
    return (
      <p className="text-slate-400 text-xs text-center py-6">
        No trend data yet.
      </p>
    );
const max = Math.max(...data.map((d, i) => d.total), 1);
return (
    <div className="flex items-end gap-1.5 h-28 w-full">
      {data.slice(-12).map((d, i) => (
        <div
          key={d.period}
          className="flex-1 flex flex-col items-center gap-0.5 group relative"
        >
          <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-white border border-slate-200 text-slate-900 shadow-lg text-[10px] px-2.5 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-10 shadow-xl">
            <p className="font-bold mb-0.5">{d.period}</p>
            <p>Total: ETB {fmt(d.total)}</p>
            <p className="text-[var(--pro-azure)]">Remitted: ETB {fmt(d.remitted)}</p>
            <p className="text-amber-600">Pending: ETB {fmt(d.pending)}</p>
            {d.overdue > 0 && (
              <p className="text-rose-600">Overdue: ETB {fmt(d.overdue)}</p>
            )}
          </div>
          <div
            className="w-full rounded-t-sm bg-slate-100 relative overflow-hidden rounded-t-sm"
            style={{ height: `${(d.total / max) * 100}%`, minHeight: 4 }}
          >
            <div
              className="absolute bottom-0 left-0 right-0 bg-[var(--pro-azure-50)]0 rounded-t-sm"
              style={{
                height: `${(d.remitted / Math.max(d.total, 1)) * 100}%` }}
            />
          </div>
          <span className="text-[8px] text-slate-400 truncate w-full text-center">
            {d.period.replace(/\d{4}-/, '')}
          </span>
        </div>
      ))}
    </div>
  );}

// -- Donut chart ---------------------------------------------------------------
export const DonutChart: React.FC<{ data: Record<string, number> }> = ({ data }) => {
  const entries = Object.entries(data)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
const total = entries.reduce((s, [, v]) => s + v, 0);
if (!total)
    return (
      <p className="text-slate-400 text-xs text-center py-6">No data yet.</p>
    );
let cumAngle = -90;
const r = 60;
const cx = 80;
const cy = 80;
const slices = entries.map(([cat, val], i) => {
    const angle = (val / total) * 360;
const start = cumAngle;
    cumAngle += angle;
const toRad = (a: number) => (a * Math.PI) / 180;
const x1 = cx + r * Math.cos(toRad(start));
const y1 = cy + r * Math.sin(toRad(start));
const x2 = cx + r * Math.cos(toRad(start + angle));
const y2 = cy + r * Math.sin(toRad(start + angle));
return {
      cat,
      val,
      color: CAT_COLORS[i % CAT_COLORS.length],
      path: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${angle > 180 ? 1 : 0},1 ${x2},${y2} Z` };
  });
return (
    <div className="flex items-center gap-4 flex-wrap">
      <svg width="160" height="160" className="shrink-0">
        {slices.map((s, i) => (
          <path key={s.cat} d={s.path} fill={s.color} opacity={0.85} />
        ))}
        <circle cx={cx} cy={cy} r={38} fill="#0f172a" />
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="9"
          fontWeight="bold"
        >
          TOTAL
        </text>
        <text
          x={cx}
          y={cy + 8}
          textAnchor="middle"
          fill="white"
          fontSize="8"
          fontWeight="bold"
        >
          ETB {fmt(total)}
        </text>
      </svg>
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        {slices.slice(0, 8).map((s, i) => (
          <div key={s.cat} className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ background: s.color }}
            />
            <span className="text-[11px] text-slate-500 truncate flex-1">
              {CATEGORY_LABELS[s.cat as FundCategory] ?? s.cat}
            </span>
            <span className="text-[11px] text-slate-900 font-mono shrink-0">
              {((s.val / total) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );}

// -- Audit drawer --------------------------------------------------------------
export const AuditDrawer: React.FC<{
  logs: AuditEntry[];
  onClose: () => void;
  title: string;
}> = ({ logs, onClose, title }) => {
  const [auditFilter, setAuditFilter] = useState('');
const filtered = auditFilter
    ? logs.filter(
        (l) =>
          l.action.toLowerCase().includes(auditFilter.toLowerCase()) ||
          (l.performedBy ?? '')
            .toLowerCase()
            .includes(auditFilter.toLowerCase()) ||
          (l.detail ?? '').toLowerCase().includes(auditFilter.toLowerCase()),
      )
    : logs;
return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History size={16} className="text-[var(--pro-azure)]" />
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            <span className="text-[10px] text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded">
              {logs.length}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        {logs.length > 4 && (
          <div className="px-4 py-2.5 border-b border-slate-100">
            <div className="relative">
              <Search
                size={11}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Filter by action, user, detail..."
                className="w-full bg-white border border-slate-200 rounded-lg pl-7 pr-3 py-1.5 text-xs text-slate-600 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <p className="text-slate-400 text-xs text-center py-8">
              {auditFilter ? 'No matching entries.' : 'No audit entries.'}
            </p>
          ) : (
            filtered.map((l, i) => (
              <div key={l.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-2 h-2 rounded-full mt-1 shrink-0 ${l.action === 'CREATED' ? 'bg-[var(--pro-azure-light)]' : l.action === 'DELETED' ? 'bg-rose-400' : l.action === 'STATUS_CHANGED' ? 'bg-orange-400' : 'bg-slate-500'}`}
                  />
                  {i < filtered.length - 1 && (
                    <div className="w-px flex-1 bg-slate-200/60 mt-1" />
                  )}
                </div>
                <div className="pb-3 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900">
                      {l.action.replace(/_/g, ' ')}
                    </span>
                    {l.fromStatus && l.toStatus && (
                      <span className="flex items-center gap-1 text-[10px] text-slate-500">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${STATUS_CLS[l.fromStatus as FundStatus] ?? 'bg-slate-200 text-slate-500 border-slate-300'}`}
                        >
                          {l.fromStatus}
                        </span>
                        <ChevronRight size={10} />
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${STATUS_CLS[l.toStatus as FundStatus] ?? 'bg-slate-200 text-slate-500 border-slate-300'}`}
                        >
                          {l.toStatus}
                        </span>
                      </span>
                    )}
                  </div>
                  {l.detail && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {l.detail}
                    </p>
                  )}
                  <p className="ovds-caption mt-0.5">
                    {l.performedBy && (
                      <span className="text-slate-400 mr-1">
                        {l.performedBy} ·
                      </span>
                    )}
                    {new Date(l.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );}

// -- Detail slide-over ---------------------------------------------------------

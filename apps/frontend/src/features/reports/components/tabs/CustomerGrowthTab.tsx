/* eslint-disable */
// Extracted from Reports.tsx — CustomerGrowthTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AppKpi, Card, Icon, Select, api, formatReportCurrency } from './shared-imports';

const CustomerGrowthTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [year, setYear] = React.useState(new Date().getFullYear());
  const fmt = (n: number) => formatReportCurrency(n, currency, 0);

  React.useEffect(() => {
    setLoading(true);
    const cq = companyId ? `&companyId=${companyId}` : '';
    api.get(`/ovds/reports/customer-growth?year=${year}${cq}`, { headers: { 'x-background': '1' } } as any)
      .then((r: any) => setData(r.data?.data ?? r.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [year, companyId]);

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const rows: any[] = data?.monthly ?? months.map((m, i) => ({ month: m, newCustomers: 0, totalRevenue: 0, avgOrderValue: 0 }));
  const totals = rows.reduce((acc, r) => ({
    newCustomers: acc.newCustomers + (r.newCustomers ?? 0),
    totalRevenue: acc.totalRevenue + (r.totalRevenue ?? 0),
  }), { newCustomers: 0, totalRevenue: 0 });

  const maxCustomers = Math.max(1, ...rows.map(r => r.newCustomers ?? 0));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Icon name="TREND_UP" className="text-[var(--pro-azure)]" />
            Customer Growth & Trends
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">New customers acquired, revenue growth, and retention trends over time</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Analysis Year:</span>
          <Select value={String(year)} onChange={e => setYear(Number(e))} className="w-32 h-10 font-bold">
            {[year - 2, year - 1, year, year + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </Select>
        </div>
      </div>

      {/* KPI summary */}
      <div className="ovds-grid-layout cols-4">
        <AppKpi cells={[{ label: `New Customers — FY ${year}`, value: loading ? '—' : totals.newCustomers, color: 'green' }]} />
        <AppKpi cells={[{ label: 'Total Revenue (From New Customers)', value: loading ? '—' : fmt(totals.totalRevenue), color: 'green' }]} />
        <AppKpi cells={[{ label: 'Avg per Month (Acquisition Rate)', value: loading ? '—' : Math.round(totals.newCustomers / 12), color: 'slate' }]} />
        <AppKpi cells={[{ label: 'Total Customers (Cumulative)', value: loading ? '—' : (data?.totalCustomers ?? '—'), color: 'amber' }]} />
      </div>

      {/* Bar chart */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-8">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <span className="w-2 h-2 bg-[var(--pro-azure-50)]0 rounded-full animate-pulse" />
            Monthly Acquisition — {year}
          </p>
        </div>
        <div className="flex items-end gap-3 h-48 px-2">
          {rows.map((r, i) => {
            const pct = maxCustomers > 0 ? ((r.newCustomers ?? 0) / maxCustomers) * 100 : 0;
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-3 group">
                <div className="relative w-full flex items-end justify-center h-40">
                  <div
                    className="w-full bg-slate-100 dark:bg-slate-800/50 rounded-t-md transition-all duration-500 group-hover:bg-[var(--pro-azure-dark)] group-hover:shadow-lg group-hover:shadow-green-500/20 cursor-pointer origin-bottom scale-y-100 hover:scale-y-105"
                    style={{ height: `${Math.max(4, pct)}%`, backgroundColor: pct > 0 ? undefined : '' }}
                    title={`${r.month}: ${r.newCustomers ?? 0} new customers`}
                  />
                  {(r.newCustomers ?? 0) > 0 && (
                    <div className="absolute -top-8 bg-slate-900 text-white text-[9px] font-black px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0 whitespace-nowrap z-10">
                      {r.newCustomers} New
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-colors">{r.month}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Monthly table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Growth Metrics Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
              <tr>
                {['Month', 'New Customers', 'Revenue', 'Avg Order Value', 'Growth'].map(h => (
                  <th key={h} className={`px-5 py-3 ovds-label ${h === 'Revenue' || h === 'Avg Order Value' || h === 'Growth' ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-5 py-4"><div className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse w-2/3" /></td>
                    ))}
                  </tr>
                ))
              ) : rows.map((r, i) => {
                const prev = rows[i - 1];
                const growth = prev && prev.newCustomers > 0
                  ? Math.round(((r.newCustomers - prev.newCustomers) / prev.newCustomers) * 100)
                  : null;
                return (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-4 text-xs font-bold text-slate-700 dark:text-slate-300">{r.month}</td>
                    <td className="px-5 py-4 text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">{r.newCustomers ?? 0}</td>
                    <td className="px-5 py-4 text-xs font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] tabular-nums text-right">{fmt(r.totalRevenue ?? 0)}</td>
                    <td className="px-5 py-4 text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums text-right">{r.avgOrderValue ? fmt(r.avgOrderValue) : '—'}</td>
                    <td className="px-5 py-4 text-right">
                      {growth !== null ? (
                        <div className={`flex items-center justify-end gap-1 text-[10px] font-black ${growth >= 0 ? 'text-[var(--pro-azure)]' : 'text-rose-600'}`}>
                          <Icon name={growth >= 0 ? 'TREND_UP' : 'TREND_DOWN'} size={10} />
                          {Math.abs(growth)}%
                        </div>
                      ) : <span className="text-slate-300 text-[10px]">—</span>}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50/80 dark:bg-slate-800/50 border-t-2 border-slate-200 dark:border-slate-700">
                <td className="px-5 py-4 text-[10px] font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest">Total</td>
                <td className="px-5 py-4 text-sm font-black text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] tabular-nums">{totals.newCustomers}</td>
                <td className="px-5 py-4 text-sm font-black text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] tabular-nums text-right">{fmt(totals.totalRevenue)}</td>
                <td colSpan={2} className="px-5 py-4" />
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Top customers */}
      {(data?.topCustomers ?? []).length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Top Customers by Revenue — {year}</h3>
          </div>
          <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
            {data.topCustomers.slice(0, 10).map((c: any, i: number) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-black text-slate-500 shrink-0 group-hover:bg-[var(--pro-azure-50)] group-hover:text-[var(--pro-azure)] transition-colors">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{c.customerName}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{c.invoiceCount} invoices generated</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] tabular-nums">{fmt(c.totalRevenue)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

// -- Notes to Financial Statements Tab (IAS 1.112) -----------------------------

export default CustomerGrowthTab;

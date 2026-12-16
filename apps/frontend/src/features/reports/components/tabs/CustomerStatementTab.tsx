/* eslint-disable */
// Extracted from Reports.tsx — CustomerStatementTab
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AppKpi, Btn, Card, DOMPurify, FormField, Icon, Input, Select, StatusBadge, api, downloadBlob, formatReportCurrency, toast } from './shared-imports';

const CustomerStatementTab: React.FC<{ currency: string; companyId?: string }> = ({ currency, companyId }) => {
  const [customers, setCustomers] = React.useState<any[]>([]);
  const [selected, setSelected] = React.useState<string>('');
  const [statement, setStatement] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(false);
  const [listLoading, setListLoading] = React.useState(true);
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const fmt = (n: number) => formatReportCurrency(n, currency);

  React.useEffect(() => {
    const cq = companyId ? `?companyId=${companyId}` : '';
    api.get(`/ovds/reports/customers${cq}`, { headers: { 'x-background': '1' } } as any)
      .then((r: any) => setCustomers(r.data?.data ?? r.data ?? []))
      .catch(() => {})
      .finally(() => setListLoading(false));
  }, [companyId]);

  const loadStatement = async () => {
    if (!selected) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const r = await api.get(`/ovds/reports/customers/${selected}?${params}`);
      setStatement(r.data?.data ?? r.data);
    } catch { toast.error('Failed to load statement'); }
    finally { setLoading(false); }
  };

  const exportCSV = () => {
    if (!statement) return;
    const header = 'Date,Type,Reference,Description,Debit,Credit,Balance\n';
    const rows = (statement.transactions ?? []).map((t: any) =>
      `"${new Date(t.date).toLocaleDateString()}","${t.type}","${t.reference ?? ''}","${t.description ?? ''}",${t.debit ?? 0},${t.credit ?? 0},${t.balance ?? 0}`
    ).join('\n');
    downloadBlob(new Blob([header + rows], { type: 'text/csv' }), `statement_${statement.customerName?.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.csv`);
  };

  const printStatement = () => {
    if (!statement) return;
    const w = window.open('', '_blank');
    if (!w) return;
    const esc = (v: any) => DOMPurify.sanitize(String(v ?? ''));
    const rows = (statement.transactions ?? []).map((t: any) =>
      `<tr><td>${esc(new Date(t.date).toLocaleDateString())}</td><td>${esc(t.type)}</td><td>${esc(t.reference ?? '')}</td><td>${esc(t.description ?? '')}</td><td>${t.debit ? fmt(t.debit) : ''}</td><td>${t.credit ? fmt(t.credit) : ''}</td><td>${fmt(t.balance ?? 0)}</td></tr>`
    ).join('');
    w.document.write(`<!DOCTYPE html><html><head><title>Customer Statement</title>
    <style>body{font-family:Arial,sans-serif;padding:20px;color:#1e293b}h1{font-size:18px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #e2e8f0;padding:8px;text-align:left}th{background:#f8fafc;font-weight:700}tr:nth-child(even){background:#f8fafc}.total{font-weight:700;background:#f0fff8}</style>
    </head><body>
    <h1>Customer Statement — ${esc(statement.customerName ?? '')}</h1>
    <p style="font-size:12px;color:#64748b">Period: ${esc(dateFrom || 'All time')} to ${esc(dateTo || 'Today')} · Generated: ${esc(new Date().toLocaleDateString())}</p>
    <table><thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Description</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead>
    <tbody>${rows}
    <tr class="total"><td colspan="4">Closing Balance</td><td>${fmt(statement.totalDebit ?? 0)}</td><td>${fmt(statement.totalCredit ?? 0)}</td><td>${fmt(statement.closingBalance ?? 0)}</td></tr>
    </tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Icon name="FILE_TEXT" className="text-amber-500" />
            Customer Statement
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Full transaction history, invoices, payments, and running balance per customer</p>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-wrap gap-3 items-end border-t-4 border-t-amber-500">
        <div className="flex-1 min-w-[240px]">
          <FormField label="Customer">
            <Select value={selected} onChange={e => { setSelected(e); setStatement(null); }}>
              <option value="">— Select customer —</option>
              {listLoading ? <option disabled>Loading…</option> : customers.map((c: any) => (
                <option key={c.customerId ?? c.id} value={c.customerId ?? c.id}>{c.customerName ?? c.name}</option>
              ))}
            </Select>
          </FormField>
        </div>
        <div className="w-40">
          <FormField label="From">
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </FormField>
        </div>
        <div className="w-40">
          <FormField label="To">
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </FormField>
        </div>
        <Btn onClick={loadStatement} disabled={!selected || loading} variant="primary" loading={loading} icon={!loading && <Icon name="REFRESH" size={14} />}>
          Generate
        </Btn>
        {statement && (
          <div className="flex items-center gap-2">
            <Btn onClick={exportCSV} variant="secondary" icon={<Icon name="DOWNLOAD" size={14} />}>
              CSV
            </Btn>
            <Btn onClick={printStatement} variant="secondary" icon={<Icon name="PRINTER" size={14} />}>
              Print
            </Btn>
          </div>
        )}
      </Card>

      {/* Statement */}
      {statement && (
        <>
          {/* Summary cards */}
          <div className="ovds-grid-layout cols-4">
            <AppKpi cells={[{ label: 'Opening Balance', value: fmt(statement.openingBalance ?? 0), color: 'slate' }]} />
            <AppKpi cells={[{ label: 'Total Invoiced', value: fmt(statement.totalDebit ?? 0), color: 'green' }]} />
            <AppKpi cells={[{ label: 'Total Paid', value: fmt(statement.totalCredit ?? 0), color: 'green' }]} />
            <AppKpi cells={[{ label: 'Closing Balance', value: fmt(statement.closingBalance ?? 0), color: (statement.closingBalance ?? 0) > 0 ? 'amber' : 'indigo' }]} />
          </div>

          {/* Transaction table */}
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/20">
              <div>
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">{statement.customerName}</h3>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mt-0.5">Customer Statement</p>
              </div>
              {statement.customerTin && (
                <div className="px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold text-slate-500 uppercase mr-2">TIN:</span>
                  <span className="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">{statement.customerTin}</span>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[800px]">
                <thead className="bg-white dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    {['Date', 'Type', 'Reference', 'Description', 'Debit', 'Credit', 'Balance'].map(h => (
                      <th key={h} className="px-4 py-3 text-left ovds-label">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                  {(statement.transactions ?? []).length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-400 text-sm">No transactions in this period</td></tr>
                  ) : (statement.transactions ?? []).map((t: any, i: number) => (
                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{new Date(t.date).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <StatusBadge 
                          status={t.type} 
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">{t.reference ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-[200px] truncate">{t.description ?? '—'}</td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums text-right">{t.debit ? fmt(t.debit) : '—'}</td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums text-right">{t.credit ? fmt(t.credit) : '—'}</td>
                      <td className="px-4 py-3 text-xs font-black tabular-nums text-slate-800 dark:text-slate-100 text-right">{fmt(t.balance ?? 0)}</td>
                    </tr>
                  ))}
                  <tr className="bg-white dark:bg-slate-800/50 border-t-2 border-slate-200 dark:border-slate-700">
                    <td colSpan={4} className="px-4 py-4 font-black text-slate-800 dark:text-slate-100 text-[10px] uppercase tracking-widest text-right">Closing Balance</td>
                    <td className="px-4 py-4 font-black text-slate-800 dark:text-slate-100 tabular-nums text-xs text-right border-l border-slate-200/50 dark:border-slate-700/50">{fmt(statement.totalDebit ?? 0)}</td>
                    <td className="px-4 py-4 font-black text-slate-800 dark:text-slate-100 tabular-nums text-xs text-right border-l border-slate-200/50 dark:border-slate-700/50">{fmt(statement.totalCredit ?? 0)}</td>
                    <td className="px-4 py-4 font-black tabular-nums text-xs text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] text-right border-l border-slate-200/50 dark:border-slate-700/50">{fmt(statement.closingBalance ?? 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {!statement && !loading && selected && (
        <div className="flex items-center justify-center h-32 text-slate-400 text-sm">Click Generate to load the statement</div>
      )}
      {!selected && (
        <div className="flex items-center justify-center h-32 text-slate-400 text-sm">Select a customer to generate their statement</div>
      )}
    </div>
  );
};

// -- Customer Growth Tab -------------------------------------------------------

export default CustomerStatementTab;

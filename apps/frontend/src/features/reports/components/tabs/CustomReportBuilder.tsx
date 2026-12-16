/* eslint-disable */
// Extracted from Reports.tsx — CustomReportBuilder
// See shared-imports.tsx for common dependencies
import React from 'react';
import { AlertTriangle, Amount, AppTable, AppTd, AppTh, AppTr, BarChart3, Btn, Card, EmptyState, FileText, FormField, Icon, Input, Select, StatusBadge, api, formatReportCurrency, toast } from './shared-imports';
import { BUILDER_SOURCES, SOURCE_FIELDS } from './SalesTaxSummaryTab';
import type { BuilderField, BuilderFilter, BuilderViewMode } from './SalesTaxSummaryTab';

const CustomReportBuilder: React.FC<{ currency: string }> = ({ currency }) => {
  const [source, setSource]               = React.useState('invoices');
  const [selectedFields, setSelectedFields] = React.useState<string[]>(['invoiceNumber', 'customerName', 'date', 'totalAmount', 'status']);
  const [filters, setFilters]             = React.useState<BuilderFilter[]>([]);
  const [sortField, setSortField]         = React.useState('date');
  const [sortDir, setSortDir]             = React.useState<'asc' | 'desc'>('desc');
  const [rawData, setRawData]             = React.useState<any[]>([]);
  const [loading, setLoading]             = React.useState(false);
  const [ran, setRan]                     = React.useState(false);
  const [reportName, setReportName]       = React.useState('My Custom Report');
  const [viewMode, setViewMode]           = React.useState<BuilderViewMode>('table');
  const [showChart, setShowChart]         = React.useState(false);
  const [deleteTarget, setDeleteTarget]   = React.useState<string | null>(null);
  const [savedReports, setSavedReports]   = React.useState<{ name: string; config: any }[]>(() => {
    try { return JSON.parse(localStorage.getItem('ovds_saved_reports') || '[]'); }
    catch { return []; }
  });
  const fields = SOURCE_FIELDS[source] ?? [];
  const fmt = (v: any, type: BuilderField['type']) => {
    if (v === null || v === undefined) return '—';
    if (type === 'currency') return formatReportCurrency(v, currency);
    if (type === 'date') return v ? new Date(v).toLocaleDateString('en-ET') : '—';
    return String(v);
  };

  const runReport = async () => {
    setLoading(true); setRan(false);
    try {
      const src = BUILDER_SOURCES.find(s => s.key === source)!;
      const res = await api.get(src.endpoint, { headers: { 'x-background': '1' } } as any);
      const raw = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setRawData(Array.isArray(raw) ? raw : []);
      setRan(true);
    } catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  // Apply filters + sort
  const results = React.useMemo(() => {
    let rows = [...rawData];
    filters.forEach(f => {
      rows = rows.filter(row => {
        const val = String(row[f.field] ?? '').toLowerCase();
        const fv  = f.value.toLowerCase();
        if (f.op === 'eq')       return val === fv;
        if (f.op === 'contains') return val.includes(fv);
        if (f.op === 'gt')       return Number(row[f.field]) > Number(f.value);
        if (f.op === 'lt')       return Number(row[f.field]) < Number(f.value);
        if (f.op === 'between')  return Number(row[f.field]) >= Number(f.value) && Number(row[f.field]) <= Number(f.value2 ?? f.value);
        return true;
      });
    });
    rows.sort((a, b) => {
      const av = a[sortField] ?? '', bv = b[sortField] ?? '';
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [rawData, filters, sortField, sortDir]);

  // Aggregates for currency fields
  const aggregates = React.useMemo(() => {
    const agg: Record<string, number> = {};
    selectedFields.forEach(fk => {
      const fd = fields.find(f => f.key === fk);
      if (fd?.type === 'currency') agg[fk] = results.reduce((s, r) => s + Number(r[fk] ?? 0), 0);
    });
    return agg;
  }, [results, selectedFields, fields]);

  // Status breakdown for summary view
  const statusBreakdown = React.useMemo(() => {
    const map: Record<string, number> = {};
    results.forEach(r => { const s = String(r.status ?? 'Unknown'); map[s] = (map[s] ?? 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [results]);

  // Mini bar chart data — first currency field grouped by date (monthly buckets)
  const chartData = React.useMemo(() => {
    const currencyField = selectedFields.find(fk => fields.find(f => f.key === fk)?.type === 'currency');
    if (!currencyField) return [];
    const buckets: Record<string, number> = {};
    results.forEach(r => {
      const raw = r.date ?? r.dueDate ?? '';
      const label = raw ? new Date(raw).toLocaleDateString('en-ET', { month: 'short', year: '2-digit' }) : 'N/A';
      buckets[label] = (buckets[label] ?? 0) + Number(r[currencyField] ?? 0);
    });
    const entries = Object.entries(buckets).slice(-12);
    const max = Math.max(...entries.map(e => e[1]), 1);
    return entries.map(([label, value]) => ({ label, value, pct: Math.round((value / max) * 100) }));
  }, [results, selectedFields, fields]);

  const toggleField = (key: string) => {
    setSelectedFields(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };
  const addFilter = () => {
    setFilters(prev => [...prev, { field: fields[0]?.key ?? '', op: 'contains', value: '' }]);
  };
  const exportCSV = () => {
    const header = selectedFields.map(fk => fields.find(f => f.key === fk)?.label ?? fk).join(',');
    const rows   = results.map(row =>
      selectedFields.map(fk => {
        const fd = fields.find(f => f.key === fk);
        const v  = row[fk];
        if (fd?.type === 'currency') return Number(v ?? 0).toFixed(2);
        if (fd?.type === 'date')     return v ? new Date(v).toLocaleDateString('en-ET') : '';
        return `"${String(v ?? '').replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');
    const blob = new Blob([header + '\n' + rows], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `${reportName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };
  const saveReport = () => {
    const config  = { source, selectedFields, filters, sortField, sortDir };
    const updated = [...savedReports.filter(r => r.name !== reportName), { name: reportName, config }];
    setSavedReports(updated);
    localStorage.setItem('ovds_saved_reports', JSON.stringify(updated));
    toast.success('Report saved');
  };
  const deleteSavedReport = (name: string) => {
    const updated = savedReports.filter(r => r.name !== name);
    setSavedReports(updated);
    localStorage.setItem('ovds_saved_reports', JSON.stringify(updated));
    setDeleteTarget(null);
    toast.success('Report deleted');
  };
  const loadReport = (r: { name: string; config: any }) => {
    setReportName(r.name);
    setSource(r.config.source);
    setSelectedFields(r.config.selectedFields);
    setFilters(r.config.filters ?? []);
    setSortField(r.config.sortField);
    setSortDir(r.config.sortDir);
    setRan(false);
  };
  const srcMeta  = BUILDER_SOURCES.find(s => s.key === source)!; // used in desc below
  return (
    <div className="space-y-5">

      {/* ── Hero header ──────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-700 via-violet-600 to-indigo-700 p-5 text-white shadow-lg">
        <div className="pointer-events-none absolute -top-8 -right-8 w-40 h-40 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-6 -left-6 w-28 h-28 rounded-full bg-white/5" />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center">
                <BarChart3 size={14} className="text-white" />
              </div>
              <h2 className="text-lg font-black tracking-tight">Custom Report Builder</h2>
            </div>
            <p className="text-sm text-white/70 max-w-lg">
              Pick a data source, choose columns, add filters, then run. Export to CSV or print — no code needed.
            </p>
          </div>
          {savedReports.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">Saved</span>
              {savedReports.map(r => (
                <div key={r.name} className="flex items-center gap-0.5">
                  <button onClick={() => loadReport(r)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-l-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold text-white transition-all">
                    <FileText size={9} /> {r.name}
                  </button>
                  <button onClick={() => setDeleteTarget(r.name)}
                    className="px-1.5 py-1 rounded-r-lg bg-white/10 hover:bg-rose-500/60 border border-white/20 text-white/60 hover:text-white transition-all">
                    <Icon name="CLOSE" size={10} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-xl max-w-sm w-full mx-4">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">Delete saved report?</p>
            <p className="text-xs text-slate-500 mb-4">"{deleteTarget}" will be removed from local storage.</p>
            <div className="flex gap-2 justify-end">
              <Btn onClick={() => setDeleteTarget(null)} variant="secondary" size="sm">Cancel</Btn>
              <Btn onClick={() => deleteSavedReport(deleteTarget)} variant="danger" size="sm">Delete</Btn>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ── Config panel ─────────────────────────────── */}
        <div className="lg:col-span-1 space-y-3">
          <Card className="p-4">
            <FormField label="Report Name">
              <Input value={reportName} onChange={e => setReportName(e.target.value)}
                className="font-bold" placeholder="Untitled Report" />
            </FormField>
          </Card>

          {/* Data source */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Data Source</p>
              {ran && <span className="text-[9px] font-bold text-violet-500">{results.length} rows</span>}
            </div>
            <div className="space-y-1.5">
              {BUILDER_SOURCES.map(s => {
                const active = source === s.key;
                return (
                  <button key={s.key}
                    onClick={() => { setSource(s.key); setSelectedFields(SOURCE_FIELDS[s.key]?.slice(0, 4).map(f => f.key) ?? []); setRan(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left border ${active ? 'bg-violet-600 border-violet-500 text-white shadow-sm' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-white' : 'bg-slate-300 dark:bg-slate-600'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="truncate">{s.label}</p>
                      <p className={`text-[9px] font-normal truncate mt-0.5 ${active ? 'text-white/70' : 'text-slate-400'}`}>{s.desc}</p>
                    </div>
                    {active && <Icon name="CHECK" size={11} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Column picker */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Columns</p>
              <div className="flex items-center gap-2">
                <button onClick={() => setSelectedFields(fields.map(f => f.key))} className="text-[9px] font-bold text-violet-600 dark:text-violet-400 hover:underline">All</button>
                <span className="text-slate-200 dark:text-slate-700">|</span>
                <button onClick={() => setSelectedFields([])} className="text-[9px] font-bold text-slate-400 hover:underline">None</button>
              </div>
            </div>
            <div className="space-y-0.5">
              {fields.map(f => (
                <label key={f.key} className="flex items-center gap-2.5 cursor-pointer group px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors">
                  <input type="checkbox" checked={selectedFields.includes(f.key)} onChange={() => toggleField(f.key)}
                    className="w-3.5 h-3.5 rounded border-slate-300 accent-violet-600" />
                  <span className={`text-xs font-semibold transition-colors flex-1 ${selectedFields.includes(f.key) ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-600'}`}>{f.label}</span>
                  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full border ${
                    f.type === 'currency' ? 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)] dark:bg-green-950/30 dark:text-[var(--pro-azure-light)] dark:border-green-800'
                    : f.type === 'date'   ? 'bg-sky-50 text-sky-700 border-sky-100 dark:bg-sky-950/30 dark:text-sky-400 dark:border-sky-800'
                    : f.type === 'number' ? 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800'
                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                  }`}>{f.type}</span>
                </label>
              ))}
            </div>
          </Card>

          {/* Filters */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Filters
                {filters.length > 0 && (
                  <span className="ml-2 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400">{filters.length}</span>
                )}
              </p>
              <button onClick={addFilter} className="text-[10px] font-bold text-violet-600 dark:text-violet-400 hover:underline flex items-center gap-1">
                <Icon name="ADD" size={10} /> Add
              </button>
            </div>
            {filters.length === 0
              ? <p className="text-[10px] text-slate-400 italic text-center py-3 bg-slate-50/50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">No filters — showing all rows</p>
              : filters.map((f, i) => (
                <div key={i} className="space-y-1.5 p-3 bg-white dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700">
                  <div className="flex gap-1.5">
                    <Select value={f.field} onChange={e => setFilters(prev => prev.map((ff, ii) => ii === i ? { ...ff, field: e } : ff))} className="text-[11px] h-7 flex-1">
                      {fields.map(fd => <option key={fd.key} value={fd.key}>{fd.label}</option>)}
                    </Select>
                    <Select value={f.op} onChange={e => setFilters(prev => prev.map((ff, ii) => ii === i ? { ...ff, op: e as any } : ff))} className="text-[11px] h-7 w-28">
                      <option value="contains">Contains</option>
                      <option value="eq">Equals</option>
                      <option value="gt">&gt; Greater</option>
                      <option value="lt">&lt; Less</option>
                      <option value="between">Between</option>
                    </Select>
                    <button onClick={() => setFilters(prev => prev.filter((_, ii) => ii !== i))}
                      className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors shrink-0">
                      <Icon name="CLOSE" size={11} />
                    </button>
                  </div>
                  <Input value={f.value} onChange={e => setFilters(prev => prev.map((ff, ii) => ii === i ? { ...ff, value: e.target.value } : ff))}
                    placeholder={f.op === 'between' ? 'Min value…' : 'Value…'} className="text-[11px] h-7" />
                  {f.op === 'between' && (
                    <Input value={f.value2 ?? ''} onChange={e => setFilters(prev => prev.map((ff, ii) => ii === i ? { ...ff, value2: e.target.value } : ff))}
                      placeholder="Max value…" className="text-[11px] h-7" />
                  )}
                </div>
              ))
            }
          </Card>
          {/* Sort */}
          <Card className="p-4 space-y-3">
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Sort</p>
            <div className="flex gap-2">
              <Select value={sortField} onChange={e => setSortField(e)} className="flex-1">
                {fields.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
              </Select>
              <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')}
                className="px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors font-bold text-xs flex items-center gap-1">
                {sortDir === 'asc' ? <><Icon name="CHEVRON_UP" size={12} /> ASC</> : <><Icon name="CHEVRON_DOWN" size={12} /> DESC</>}
              </button>
            </div>
          </Card>

          <Btn onClick={runReport} disabled={loading || selectedFields.length === 0} variant="primary"
            className="w-full py-3 text-sm font-bold"
            loading={loading} icon={!loading ? <BarChart3 size={15} /> : undefined}>
            {loading ? 'Loading…' : 'Run Report'}
          </Btn>
        </div>

        {/* ── Results panel ─────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          {!ran && !loading && (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-14 flex flex-col items-center justify-center text-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-800 flex items-center justify-center">
                <svg width="44" height="36" viewBox="0 0 44 36" fill="none">
                  <rect x="1"  y="20" width="8" height="15" rx="2" className="fill-violet-200 dark:fill-violet-800" />
                  <rect x="12" y="10" width="8" height="25" rx="2" className="fill-violet-400 dark:fill-violet-600" />
                  <rect x="23" y="15" width="8" height="20" rx="2" className="fill-violet-300 dark:fill-violet-700" />
                  <rect x="34" y="4"  width="8" height="31" rx="2" className="fill-violet-600 dark:fill-violet-400" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Configure and run your report</p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Choose a data source, select columns, add optional filters, then hit <strong className="text-violet-600">Run Report</strong>.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {BUILDER_SOURCES.map(s => (
                  <button key={s.key}
                    onClick={() => { setSource(s.key); setSelectedFields(SOURCE_FIELDS[s.key]?.slice(0, 4).map(f => f.key) ?? []); }}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${source === s.key ? 'bg-violet-600 text-white border-violet-500 shadow-sm' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-violet-400 dark:hover:border-violet-600'}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {loading && (
            <div className="space-y-3 animate-pulse">
              <div className="grid grid-cols-3 gap-3">
                {[1,2,3].map(i => <div key={i} className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800" />)}
              </div>
              <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800" />
            </div>
          )}

          {ran && !loading && (
            <>
              {/* KPI aggregates */}
              {Object.keys(aggregates).length > 0 && (
                <div className={`grid gap-3 ${Object.keys(aggregates).length >= 3 ? 'grid-cols-3' : Object.keys(aggregates).length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {Object.entries(aggregates).map(([fk, total], idx) => {
                    const fd = fields.find(f => f.key === fk);
                    const colors = ['indigo','violet','sky','amber','rose'];
                    const c = colors[idx % colors.length];
                    return (
                      <div key={fk} className={`rounded-2xl border p-4 bg-${c}-50/50 dark:bg-${c}-950/10 border-${c}-200 dark:border-${c}-800`}>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-1">{fd?.label}</p>
                        <p className={`text-xl font-black text-${c}-700 dark:text-${c}-400 leading-tight`}>
                          <Amount value={total} currency={currency} />
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{results.length} records</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Toolbar */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {results.length} rows
                    {rawData.length !== results.length && <span className="text-slate-400 font-normal"> (filtered from {rawData.length})</span>}
                    <span className="text-slate-400 font-normal"> · {selectedFields.length} cols</span>
                  </span>
                  <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                    {(['table', 'summary'] as BuilderViewMode[]).map(mode => (
                      <button key={mode} onClick={() => setViewMode(mode)}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold capitalize transition-all ${viewMode === mode ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
                        {mode}
                      </button>
                    ))}
                  </div>
                  {chartData.length > 0 && (
                    <button onClick={() => setShowChart(v => !v)}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${showChart ? 'bg-violet-600 text-white border-violet-500' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-violet-400'}`}>
                      <BarChart3 size={11} /> Chart
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Btn onClick={saveReport} variant="secondary" size="sm" icon={<Icon name="SAVE" size={12} />}>Save</Btn>
                  <Btn onClick={exportCSV} variant="secondary" size="sm" icon={<Icon name="DOWNLOAD" size={12} />}>CSV</Btn>
                  <Btn onClick={() => window.print()} variant="secondary" size="sm" icon={<Icon name="PRINTER" size={12} />}>Print</Btn>
                </div>
              </div>

              {/* Mini bar chart */}
              {showChart && chartData.length > 0 && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">Monthly Trend</p>
                  <div className="flex items-end gap-1.5 h-28 overflow-x-auto pb-5">
                    {chartData.map(({ label, value, pct }) => (
                      <div key={label} className="flex flex-col items-center gap-1 min-w-[36px]">
                        <span className="text-[8px] text-slate-400 font-mono whitespace-nowrap">
                          {value >= 1_000_000 ? `${(value/1_000_000).toFixed(1)}M` : value >= 1_000 ? `${(value/1_000).toFixed(0)}K` : value.toFixed(0)}
                        </span>
                        <div className="w-full rounded-t-md bg-violet-500/80 dark:bg-violet-500 transition-all" style={{ height: `${Math.max(pct, 4)}%`, minHeight: '4px' }} />
                        <span className="text-[8px] text-slate-400 font-mono whitespace-nowrap">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary view */}
              {viewMode === 'summary' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {statusBreakdown.length > 0 && (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">By Status</p>
                      <div className="space-y-2">
                        {statusBreakdown.map(([status, count]) => (
                          <div key={status} className="flex items-center gap-2">
                            <StatusBadge status={status} />
                            <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${Math.round((count / results.length) * 100)}%` }} />
                            </div>
                            <span className="text-[10px] font-bold text-slate-500 w-6 text-right">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {(() => {
                    const textField = selectedFields.find(fk => fields.find(f => f.key === fk)?.type === 'text' && fk !== 'status');
                    if (!textField) return null;
                    const fd = fields.find(f => f.key === textField);
                    const top: Record<string, number> = {};
                    results.forEach(r => { const v = String(r[textField] ?? '—'); top[v] = (top[v] ?? 0) + 1; });
                    const topArr = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 8);
                    return (
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">Top {fd?.label}</p>
                        <div className="space-y-1.5">
                          {topArr.map(([name, count]) => (
                            <div key={name} className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate flex-1 max-w-[160px]">{name}</span>
                              <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div className="h-full bg-[var(--pro-azure-50)]0 rounded-full" style={{ width: `${Math.round((count / topArr[0][1]) * 100)}%` }} />
                              </div>
                              <span className="text-[10px] font-bold text-slate-500 w-6 text-right">{count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
              {/* Table view */}
              {viewMode === 'table' && (
                <>
                <AppTable>
                <thead>
                  <tr>
                    <AppTh width="36px">#</AppTh>
                    {selectedFields.map(fk => {
                      const fd = fields.find(f => f.key === fk);
                      const isSorted = sortField === fk;
                      return (
                        <AppTh key={fk} align={fd?.type === 'currency' ? 'right' : 'left'}>
                          <button onClick={() => { setSortField(fk); setSortDir(d => isSorted ? (d === 'asc' ? 'desc' : 'asc') : 'desc'); }}
                            className={`flex items-center gap-1.5 uppercase tracking-wider text-[9px] font-bold transition-colors ${isSorted ? 'text-violet-600 dark:text-violet-400' : 'hover:text-violet-600'}`}>
                            {fd?.label ?? fk}
                            {isSorted ? <Icon name={sortDir === 'asc' ? 'CHEVRON_UP' : 'CHEVRON_DOWN'} size={9} className="text-violet-500" /> : <Icon name="CHEVRON_DOWN" size={9} className="opacity-20" />}
                          </button>
                        </AppTh>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {results.length === 0
                    ? <tr><td colSpan={selectedFields.length + 1}><EmptyState title="No results match your filters" desc="Try loosening or removing a filter" /></td></tr>
                    : results.slice(0, 500).map((row, i) => (
                      <AppTr key={i}>
                        <AppTd className="text-[10px] text-slate-300 dark:text-slate-600 font-mono">{i + 1}</AppTd>
                        {selectedFields.map(fk => {
                          const fd = fields.find(f => f.key === fk);
                          const v  = row[fk];
                          return (
                            <AppTd key={fk} align={fd?.type === 'currency' ? 'right' : 'left'}>
                              {fd?.type === 'currency' ? (
                                <span className="font-bold text-[var(--pro-azure-dark)] dark:text-[var(--pro-azure-light)] tabular-nums"><Amount value={v ?? 0} currency={currency} /></span>
                              ) : fd?.type === 'date' ? (
                                <span className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">{fmt(v, 'date')}</span>
                              ) : fk === 'status' ? (
                                <StatusBadge status={v ?? '—'} />
                              ) : (
                                <span className="text-slate-700 dark:text-slate-300 text-[11px]">{fmt(v, fd?.type ?? 'text')}</span>
                              )}
                            </AppTd>
                          );
                        })}
                      </AppTr>
                    ))
                  }
                </tbody>
              </AppTable>
              {results.length > 500 && (
                <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl text-[10px] font-bold text-amber-700 dark:text-amber-400">
                  <AlertTriangle size={12} className="shrink-0" />
                  Showing first 500 of {results.length} rows. Export CSV for the full dataset.
                </div>
              )}
              </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// -- Customer Statement Tab ----------------------------------------------------

export default CustomReportBuilder;

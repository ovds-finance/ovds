/* eslint-disable */
// Extracted from DisasterFund.tsx — MultiYearChart, RemittanceModal, NotesPanel, ErcaSubmitModal, FundHealthWidget, ErcaComplianceChart
import api from '../../../services/api';
import toast from 'react-hot-toast';
import type { Contribution, ErcaComplianceYear, ErcaSubmission, FundCategory, FundNote, MonthlyHeatmapPoint, RemittanceRecord, Summary } from './types-and-constants';
import { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Globe, Send, Trash2, X } from 'lucide-react';
import { CATEGORY_LABELS, PAYMENT_METHODS, fmt } from './disaster-fund-components';
import { Skeleton } from './chart-components';

export const RemittanceModal: React.FC<{
  contribution: Contribution;
  onClose: () => void;
  onSaved: () => void;
}> = ({ contribution: c, onClose, onSaved }) => {
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
const [form, setForm] = useState({
    amount: String(c.levyAmount),
    bankName: '',
    referenceNo: '',
    remittedAt: new Date().toISOString().split('T')[0],
    notes: '' });
const [saving, setSaving] = useState(false);
const [records, setRecords] = useState<RemittanceRecord[]>([]);
useEffect(() => {
    api
      .get(`/disaster-fund/${c.id}/remittances`)
      .then((r: any) => setRecords(r.data.data))
      .catch(() => {});
  }, [c.id]);
const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
if (!form.amount || isNaN(Number(form.amount))) {
      toast.error('Enter a valid amount');
return;
    }
    setSaving(true);
try {
      await api.post(`/disaster-fund/${c.id}/remittances`, {
        ...form,
        amount: Number(form.amount) });
toast.success('Remittance recorded');
      onSaved();
      onClose();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to record remittance');
    }
finally {
      setSaving(false);
    }
  };
const handleDelete = async (id: string) => {
    try {
      await api.delete(`/disaster-fund/remittances/${id}`);
      setRecords((prev) => prev.filter((r) => r.id !== id));
toast.success('Remittance deleted');
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to delete');
    }
  };
return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-[var(--pro-azure)]" />
            <h2 className="text-base font-semibold text-slate-900">
              Record Bank Remittance
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mx-6 mt-4 bg-white border border-slate-200 rounded-xl shadow-sm p-3">
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-xs font-bold text-slate-900">
                {CATEGORY_LABELS[c.category]}
              </p>
              <p className="text-[10px] text-slate-500">
                {c.period} · {c.description || '—'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-[var(--pro-azure)]">
                ETB {fmt(c.levyAmount)}
              </p>
              <p className="ovds-caption">levy due</p>
            </div>
          </div>
          {records.length > 0 &&
            (() => {
              const paid = records.reduce((s, r) => s + r.amount, 0);
const pct = Math.min((paid / c.levyAmount) * 100, 100);
return (
                <div>
                  <div className="flex justify-between text-[9px] text-slate-400 mb-1">
                    <span>Coverage: ETB {fmt(paid)} paid</span>
                    <span
                      className={
                        pct >= 100
                          ? 'text-[var(--pro-azure)] font-bold'
                          : 'text-amber-600'
                      }
                    >
                      {pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-[var(--pro-azure-50)]0' : 'bg-amber-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })()}
        </div>{' '}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block ovds-label mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {PAYMENT_METHODS.map((m, i) => (
                <button
                  key={m.key}
type="button"
                  onClick={() => setPaymentMethod(m.key)}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center transition-all ${paymentMethod === m.key ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-slate-900' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <span className="text-xl leading-none">{m.icon}</span>
                  <span className="text-[9px] font-bold leading-tight">
                    {m.label}
                  </span>
                </button>
              ))}
            </div>
            {paymentMethod === 'TELECOM' && (
              <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-[var(--pro-azure-50)] border border-[var(--pro-azure-100)] rounded-xl">
                <span className="text-[var(--pro-azure)] text-sm">📱</span>
                <p className="text-[10px] text-[var(--pro-azure-dark)]">
                  Enter the Telebirr/CBE Birr transaction reference number
                  below.
                </p>
              </div>
            )}
            {paymentMethod === 'MOBILE_BANKING' && (
              <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-purple-50 border border-purple-500/20 rounded-xl">
                <span className="text-purple-400 text-sm">💳</span>
                <p className="text-[10px] text-purple-300">
                  Enter the mobile banking transaction ID (HelloCash, M-Pesa,
                  etc.) as the reference number.
                </p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Amount (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, amount: e.target.value }))
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-teal-400/50"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Remittance Date
              </label>
              <input
                type="date"
                value={form.remittedAt}
                onChange={(e) =>
                  setForm((f) => ({ ...f, remittedAt: e.target.value }))
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {paymentMethod === 'TELECOM'
                  ? 'Telecom Provider'
                  : paymentMethod === 'MOBILE_BANKING'
                    ? 'Mobile Service'
                    : 'Bank Name'}
              </label>
              <input
                value={form.bankName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bankName: e.target.value }))
                }
                placeholder={
                  paymentMethod === 'TELECOM'
                    ? 'e.g. Telebirr / CBE Birr'
                    : paymentMethod === 'MOBILE_BANKING'
                      ? 'e.g. HelloCash, M-Pesa'
                      : 'e.g. Commercial Bank of Ethiopia'
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {paymentMethod === 'TELECOM'
                  ? 'Transaction Ref.'
                  : paymentMethod === 'MOBILE_BANKING'
                    ? 'Transaction ID'
                    : 'Reference No.'}
              </label>
              <input
                value={form.referenceNo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, referenceNo: e.target.value }))
                }
                placeholder={
                  paymentMethod === 'TELECOM'
                    ? 'Telebirr transaction ref'
                    : paymentMethod === 'MOBILE_BANKING'
                      ? 'Mobile transaction ID'
                      : 'Bank transfer reference'
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Notes (optional)
            </label>
            <input
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              placeholder="Additional notes..."
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-sm"
            >
              <Send size={13} />
              {saving ? 'Saving...' : 'Record Remittance'}
            </button>
          </div>
        </form>
        {records.length > 0 && (
          <div className="px-6 pb-6 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                Previous Remittances
              </p>
              <div className="text-right">
                <span className="text-xs font-mono text-[var(--pro-azure)] font-bold">
                  ETB {fmt(records.reduce((s, r) => s + r.amount, 0))} paid
                </span>
                {records.reduce((s, r) => s + r.amount, 0) < c.levyAmount && (
                  <span className="ml-2 text-xs font-mono text-amber-600">
                    ETB{' '}
                    {fmt(
                      c.levyAmount - records.reduce((s, r) => s + r.amount, 0),
                    )}{' '}
                    remaining
                  </span>
                )}
              </div>
            </div>
            {records.map((r, i) => (
              <div
                key={r.id}
                className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl shadow-sm px-3 py-2.5 group"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[var(--pro-azure)]">
                      ETB {fmt(r.amount)}
                    </span>
                    {r.bankName && (
                      <span className="text-[10px] text-slate-500">
                        {r.bankName}
                      </span>
                    )}
                    {r.referenceNo && (
                      <span className="text-[10px] text-slate-400 font-mono">
                        #{r.referenceNo}
                      </span>
                    )}
                  </div>
                  <p className="text-[9px] text-slate-400 mt-0.5">
                    {new Date(r.remittedAt).toLocaleDateString()}
                    {r.remittedBy && ` · ${r.remittedBy}`}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(r.id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// -- Grade badge ---------------------------------------------------------------
const GradeBadge: React.FC<{ grade: string; score: number }> = ({
  grade,
  score }) => {
  const colors: Record<string, string> = {
    A: 'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border-[var(--pro-azure-100)]',
    B: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] border-[var(--pro-azure)]/40',
    C: 'bg-amber-500/20 text-amber-700 border-amber-500/40',
    D: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure)] border-[var(--pro-azure-light)]',
    F: 'bg-rose-100 text-rose-700 border-rose-500/40',
    'N/A': 'bg-slate-500/20 text-slate-500 border-slate-300' };
return (
    <div
      className={`flex flex-col items-center justify-center w-20 h-20 rounded-2xl border-2 ${colors[grade] ?? colors['N/A']}`}
    >
      <span className="text-3xl font-semibold leading-none">{grade}</span>
      <span className="text-[10px] font-bold mt-0.5 opacity-70">
        {score}/100
      </span>
    </div>
  );}

// -- Notes panel (inside detail slide-over) ------------------------------------
export const NotesPanel: React.FC<{ contributionId: string }> = ({
  contributionId }) => {
  const [notes, setNotes] = useState<FundNote[]>([]);
const [newNote, setNewNote] = useState('');
const [posting, setPosting] = useState(false);
const loadNotes = useCallback(async () => {
    try {
      const r = await api.get(`/disaster-fund/${contributionId}/notes`);
      setNotes(r.data.data);
    }
catch {
      /* silent */
    }
  }, [contributionId]);
useEffect(() => {
    loadNotes();
  }, [loadNotes]);
const post = async () => {
    if (!newNote.trim()) return;
    setPosting(true);
try {
      await api.post(`/disaster-fund/${contributionId}/notes`, {
        content: newNote.trim() });
      setNewNote('');
      loadNotes();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to post note');
    }
finally {
      setPosting(false);
    }
  };
const del = async (id: string) => {
    try {
      await api.delete(`/disaster-fund/notes/${id}`);
      loadNotes();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Failed to delete note');
    }
  };
return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
        Notes
      </p>
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {notes.length === 0 && (
          <p className="text-slate-400 text-xs text-center py-3">
            No notes yet.
          </p>
        )}
        {notes.map((n, i) => (
          <div
            key={n.id}
            className="bg-white rounded-xl border border-slate-100 px-3 py-2.5 group relative"
          >
            <p className="text-xs text-slate-600 leading-relaxed">
              {n.content}
            </p>
            <p className="text-[9px] text-slate-400 mt-1.5">
              {n.authorName && (
                <span className="text-slate-400 mr-1">{n.authorName} ·</span>
              )}
              {new Date(n.createdAt).toLocaleString()}
            </p>
            <button
              onClick={() => del(n.id)}
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all"
            >
              <X size={10} />
            </button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              post();
            }
          }}
          placeholder="Add a note... (Enter to post)"
          maxLength={500}
          className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
        />
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={post}
            disabled={posting || !newNote.trim()}
            className="px-3 py-2 rounded-xl bg-[var(--pro-azure-50)] hover:bg-[var(--pro-azure-100)] text-[var(--pro-azure)] text-xs font-bold transition-all disabled:opacity-40"
          >
            Post
          </button>
          {newNote.length > 0 && (
            <span
              className={`text-[9px] ${newNote.length > 450 ? 'text-amber-600' : 'text-slate-400'}`}
            >
              {newNote.length}/500
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// -- ERCA Submit Modal ---------------------------------------------------------
const ERCA_PAYMENT_METHODS = [
  {
    key: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    icon: '🏦',
    hint: 'CBE, Awash, Dashen, Abyssinia...' },
  {
    key: 'TELECOM',
    label: 'Telebirr',
    icon: '📱',
    hint: 'Ethio Telecom / CBE Birr' },
  {
    key: 'MOBILE_BANKING',
    label: 'Mobile Banking',
    icon: '💳',
    hint: 'HelloCash, M-Pesa, etc.' },
  {
    key: 'CASH',
    label: 'Cash',
    icon: '💵',
    hint: 'Direct cash at ERCA office' },
];
export const ErcaSubmitModal: React.FC<{
  submission: ErcaSubmission;
  onClose: () => void;
  onSubmitted: () => void;
}> = ({ submission: sub, onClose, onSubmitted }) => {
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
const [form, setForm] = useState({
    bankName: '',
    paymentReference: '',
    ercaReferenceNo: '',
    notes: '' });
const [submitting, setSubmitting] = useState(false);
const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
try {
      await api.post('/disaster-fund/erca/submit', {
        period: sub.period,
        paymentMethod,
        bankName: form.bankName || undefined,
        paymentReference: form.paymentReference || undefined,
        ercaReferenceNo: form.ercaReferenceNo || undefined,
        notes: form.notes || undefined });
toast.success(`ERCA submission for ${sub.period} submitted successfully`);
      onSubmitted();
    }
catch (err: any) {
      if (!err?.isRateLimited) toast.error('Submission failed');
    }
finally {
      setSubmitting(false);
    }
  };
return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Globe size={16} className="text-[var(--pro-azure)]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Submit to ERCA
              </h2>
              <p className="text-[10px] text-slate-500">
                Ethiopian Revenue and Customs Authority
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mx-6 mt-5 bg-[var(--pro-azure-50)] border border-[var(--pro-azure)]/20 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs font-bold text-slate-500">Period</p>
              <p className="text-lg font-semibold text-slate-900">{sub.period}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-slate-500">Total Levy Due</p>
              <p className="text-2xl font-semibold text-[var(--pro-azure)]">
                ETB {fmt(sub.totalLevy)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white rounded-lg border border-slate-100 p-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase">
                Remitted
              </p>
              <p className="text-xs font-bold text-[var(--pro-azure)] mt-0.5">
                ETB {fmt(sub.totalRemitted)}
              </p>
            </div>
            <div className="bg-white rounded-lg border border-slate-100 p-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase">
                Pending
              </p>
              <p className="text-xs font-bold text-amber-600 mt-0.5">
                ETB {fmt(sub.totalPending)}
              </p>
            </div>
            <div className="bg-white rounded-lg border border-slate-100 p-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase">
                Due Date
              </p>
              <p className="text-xs font-bold text-slate-900 mt-0.5">
                {new Date(sub.dueDate).toLocaleDateString()}
              </p>
            </div>
          </div>
          {sub.totalLevy > 0 && (
            <div className="mt-3">
              <div className="flex justify-between text-[9px] text-slate-400 mb-1">
                <span>Remittance coverage</span>
                <span
                  className={`font-bold ${sub.totalRemitted / sub.totalLevy >= 1 ? 'text-[var(--pro-azure)]' : 'text-amber-600'}`}
                >
                  {((sub.totalRemitted / sub.totalLevy) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-indigo-500 rounded-full transition-all"
                  style={{
                    width: `${Math.min((sub.totalRemitted / sub.totalLevy) * 100, 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block ovds-label mb-2">
              Payment Method to ERCA
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ERCA_PAYMENT_METHODS.map((m, i) => (
                <button
                  key={m.key}
type="button"
                  onClick={() => setPaymentMethod(m.key)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${paymentMethod === m.key ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-slate-900' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <span className="text-xl">{m.icon}</span>
                  <div>
                    <p className="text-xs font-bold">{m.label}</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">{m.hint}</p>
                  </div>
                  {paymentMethod === m.key && (
                    <CheckCircle2
                      size={12}
                      className="text-[var(--pro-azure)] ml-auto shrink-0"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {paymentMethod === 'TELECOM'
                  ? 'Telecom Provider'
                  : paymentMethod === 'MOBILE_BANKING'
                    ? 'Mobile Service'
                    : 'Bank Name'}
              </label>
              <input
                value={form.bankName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bankName: e.target.value }))
                }
                placeholder={
                  paymentMethod === 'TELECOM'
                    ? 'e.g. Telebirr'
                    : paymentMethod === 'MOBILE_BANKING'
                      ? 'e.g. HelloCash'
                      : 'e.g. Commercial Bank of Ethiopia'
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Payment Reference
              </label>
              <input
                value={form.paymentReference}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paymentReference: e.target.value }))
                }
                placeholder="Transaction / transfer ref"
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              ERCA Reference No. (if available)
            </label>
            <input
              value={form.ercaReferenceNo}
              onChange={(e) =>
                setForm((f) => ({ ...f, ercaReferenceNo: e.target.value }))
              }
              placeholder="ERCA receipt / confirmation number"
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Notes (optional)
            </label>
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
              rows={2}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-400/50 resize-none"
              placeholder="Additional submission notes..."
            />
          </div>
          <div className="bg-[var(--pro-azure-50)] border border-[var(--pro-azure-100)] rounded-xl px-4 py-3 text-[11px] text-[var(--pro-azure-dark)]">
            Submitting will mark all {sub.contributionIds.length} included
            contributions as{' '}
            <span className="font-bold text-[var(--pro-azure)]">REMITTED</span> and
            record this submission in the audit trail.
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl bg-white hover:bg-white border border-slate-200 text-slate-600 text-sm font-bold transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-sm shadow-lg shadow-green-500/20"
            >
              <Send size={13} />
              {submitting
                ? 'Submitting...'
                : `Submit ETB ${fmt(sub.totalLevy)} to ERCA`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );}

// -- Monthly heatmap -----------------------------------------------------------
const MonthlyHeatmap: React.FC<{
  data: MonthlyHeatmapPoint[];
  year: number;
}> = ({ data, year }) => {
  if (!data.length)
    return (
      <p className="text-slate-400 text-xs text-center py-6">
        No data for {year}.
      </p>
    );
const max = Math.max(...data.map((d, i) => d.total), 1);
const getIntensity = (val: number) => {
    const pct = val / max;
if (pct === 0) return 'bg-white border-slate-100';
if (pct < 0.2) return 'bg-[var(--pro-azure-50)] border-[var(--pro-azure)]/20';
if (pct < 0.4) return 'bg-[var(--pro-azure-100)] border-[var(--pro-azure-100)]';
if (pct < 0.6) return 'bg-[var(--pro-azure-50)]0/35 border-[var(--pro-azure-light)]';
if (pct < 0.8) return 'bg-[var(--pro-azure-50)]/605 border-[var(--pro-azure)]/50';
return 'bg-[var(--pro-azure-50)]0/80 border-[var(--pro-azure)]/70';}
return (
    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
      {data.map((d, i) => (
        <div
          key={d.label ?? d.month}
          className={`relative group rounded-xl border p-2 text-center cursor-default transition-all hover:scale-105 ${getIntensity(d.total)}`}
        >
          <p className="text-[9px] font-bold text-slate-500">{d.label}</p>
          <p className="text-[10px] font-semibold text-slate-900 mt-0.5">
            {d.count > 0 ? d.count : '—'}
          </p>
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-white border border-slate-300 rounded-xl px-3 py-2 text-left whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-20 shadow-xl min-w-[140px]">
            <p className="text-xs font-semibold text-slate-900 mb-1">
              {d.label} {year}
            </p>
            <p className="text-[10px] text-[var(--pro-azure)]">
              Total: ETB {fmt(d.total)}
            </p>
            <p className="text-[10px] text-[var(--pro-azure)]">
              Remitted: ETB {fmt(d.remitted)}
            </p>
            {d.pending > 0 && (
              <p className="text-[10px] text-amber-600">
                Pending: ETB {fmt(d.pending)}
              </p>
            )}
            {d.overdue > 0 && (
              <p className="text-[10px] text-rose-600">
                Overdue: ETB {fmt(d.overdue)}
              </p>
            )}
            {d.topCategory && (
              <p className="text-[9px] text-slate-400 mt-1">
                Top:{' '}
                {CATEGORY_LABELS[d.topCategory as FundCategory] ??
                  d.topCategory}
              </p>
            )}
            <p className="ovds-caption">{d.count} records</p>
          </div>
        </div>
      ))}
    </div>
  );}

// -- Progress ring -------------------------------------------------------------
const ProgressRing: React.FC<{
  pct: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}> = ({ pct, size = 64, stroke = 6, color = '#f97316', label }) => {
  const r = (size - stroke) / 2;
const circ = 2 * Math.PI * r;
const offset = circ - (Math.min(pct, 100) / 100) * circ;
return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#1e293b"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.7s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-semibold text-slate-900 leading-none">
          {Math.round(pct)}%
        </span>
        {label && (
          <span className="text-[8px] text-slate-400 mt-0.5 font-bold uppercase tracking-wide">
            {label}
          </span>
        )}
      </div>
    </div>
  );}

// -- Fund health widget --------------------------------------------------------
export const FundHealthWidget: React.FC<{
  summary: Summary | null;
  loading: boolean;
}> = ({ summary, loading }) => {
  if (loading || !summary) return <Skeleton className="h-28" />;
const remRate =
    summary.totalLevy > 0
      ? (summary.totalRemitted / summary.totalLevy) * 100
      : 100;
const ovdRate =
    summary.count.total > 0
      ? (summary.count.overdue / summary.count.total) * 100
      : 0;
const score = Math.max(0, Math.round(remRate * 0.7 - ovdRate * 1.5));
const grade =
    score >= 90
      ? 'A'
      : score >= 75
        ? 'B'
        : score >= 60
          ? 'C'
          : score >= 40
            ? 'D'
            : 'F';
const color =
    score >= 90
      ? '#00E784'
      : score >= 75
        ? '#00E784'
        : score >= 60
          ? '#f59e0b'
          : score >= 40
            ? '#f97316'
            : '#ef4444';
const label =
    score >= 90
      ? 'Excellent'
      : score >= 75
        ? 'Good'
        : score >= 60
          ? 'Fair'
          : score >= 40
            ? 'Poor'
            : 'Critical';
return (
    <div className="flex items-center gap-5">
      <ProgressRing pct={score} size={72} stroke={7} color={color} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-2xl font-semibold" style={{ color }}>
            {grade}
          </span>
          <span className="text-sm font-bold text-slate-900">{label}</span>
        </div>
        <div className="space-y-1">
          {[
            {
              label: 'Remittance rate',
              val: remRate,
              color:
                remRate >= 80
                  ? 'bg-[var(--pro-azure-50)]0'
                  : remRate >= 50
                    ? 'bg-amber-500'
                    : 'bg-rose-500' },
            {
              label: 'Overdue rate',
              val: ovdRate,
              color:
                ovdRate === 0
                  ? 'bg-[var(--pro-azure-50)]0'
                  : ovdRate < 10
                    ? 'bg-amber-500'
                    : 'bg-rose-500',
              invert: true },
          ].map((s, i) => (
            <div key={s.label}>
              <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                <span>{s.label}</span>
                <span
                  className={
                    s.invert
                      ? s.val === 0
                        ? 'text-[var(--pro-azure)]'
                        : s.val < 10
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      : s.val >= 80
                        ? 'text-[var(--pro-azure)]'
                        : s.val >= 50
                          ? 'text-amber-600'
                          : 'text-rose-600'
                  }
                >
                  {s.val.toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${s.color}`}
                  style={{ width: `${Math.min(s.val, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );}

// -- ERCA compliance history chart ---------------------------------------------
export const ErcaComplianceChart: React.FC<{ data: ErcaComplianceYear[] }> = ({
  data }) => {
  if (!data.length)
    return (
      <p className="text-slate-400 text-xs text-center py-6">
        No compliance data.
      </p>
    );
return (
    <div className="space-y-3">
      {data.map((d, i) => (
        <div key={d.year} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 w-12">{d.year}</span>
            <div className="flex gap-3 text-[10px]">
              <span className="text-[var(--pro-azure)]">
                Compliance: {d.complianceRate}%
              </span>
              <span className="text-[var(--pro-azure)]">On-time: {d.onTimeRate}%</span>
              <span className="text-slate-500">
                {d.submitted}/{d.total} submitted
              </span>
              <span className="text-[var(--pro-azure)] font-mono">
                ETB {fmt(d.totalLevy)}
              </span>
            </div>
          </div>
          <div className="w-full h-4 bg-slate-200 rounded-lg overflow-hidden flex gap-px">
            <div
              className="h-full bg-[var(--pro-azure-50)]0/70 rounded-l-lg transition-all"
              style={{ width: `${d.complianceRate}%` }}
              title={`Submitted: ${d.complianceRate}%`}
            />
            <div
              className="h-full bg-[var(--pro-azure-50)]0 transition-all"
              style={{
                width: `${Math.max(0, d.onTimeRate - d.complianceRate)}%` }}
              title="On-time bonus"
            />
          </div>
          <div className="flex gap-3 text-[9px] text-slate-400">
            <span>{d.acknowledged} acknowledged</span>
            <span>{d.onTime} on-time</span>
            <span>{d.total - d.submitted} pending/missed</span>
          </div>
        </div>
      ))}
      <div className="flex gap-4 pt-1">
        {[
          ['bg-[var(--pro-azure-50)]0/70', 'Submitted'],
          ['bg-[var(--pro-azure-50)]0', 'On-time'],
        ].map(([cls, label]) => (
          <span
            key={label}
            className="flex items-center gap-1.5 text-[10px] text-slate-500"
          >
            <span className={`w-3 h-2 rounded-sm ${cls}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );}

// -- Regulatory Compliance Timeline -------------------------------------------
const ComplianceTimeline: React.FC = () => {
  const deadlines = [
    {
      label: 'VAT Monthly Filing',
      date: '2026-04-30',
      type: 'VAT',
      status: 'PENDING',
      desc: 'Monthly VAT return for March 2026 due by end of April.' },
    {
      label: 'Income Tax Withholding',
      date: '2026-04-30',
      type: 'TAX',
      status: 'OVERDUE',
      desc: '2% Income tax withholding for March 2026 must be remitted.' },
    {
      label: 'Disaster Fund (Q1)',
      date: '2026-04-15',
      type: 'FUND',
      status: 'SUBMITTED',
      desc: 'Quarterly levy for Jan-Mar 2026 submitted to ERCA.' },
    {
      label: 'Business License Renewal',
      date: '2026-06-30',
      type: 'LICENSE',
      status: 'UPCOMING',
      desc: 'Annual trade license renewal period begins.' },
    {
      label: 'Employee Pension',
      date: '2026-04-15',
      type: 'PAYROLL',
      status: 'PENDING',
      desc: 'Pension contributions for March 2026 payroll.' },
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
return (
    <div className="space-y-4">
      {deadlines.map((d, i) => {
        const isPast =
          new Date(d.date) < new Date() && d.status !== 'SUBMITTED';
return (
          <div key={i} className="flex gap-4 group">
            <div className="flex flex-col items-center">
              <div
                className={`w-3 h-3 rounded-full border-2 border-slate-200 z-10 ${
                  d.status === 'SUBMITTED'
                    ? 'bg-[var(--pro-azure-50)]0'
                    : isPast
                      ? 'bg-rose-500'
                      : 'bg-slate-400'
                }`}
              />
              {i < deadlines.length - 1 && (
                <div className="w-px flex-1 bg-slate-200 my-1" />
              )}
            </div>
            <div
              className={`flex-1 pb-6 transition-all ${isPast ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'}`}
            >
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  {d.label}
                </p>
                <span className="text-[10px] font-mono text-slate-400">
                  {new Date(d.date).toLocaleDateString()}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed mb-2">
                {d.desc}
              </p>
              <div className="flex gap-2">
                <span
                  className={`text-[8px] font-semibold px-2 py-0.5 rounded-full border ${
                    d.status === 'SUBMITTED'
                      ? 'bg-[var(--pro-azure-50)] text-[var(--pro-azure)] border-[var(--pro-azure)]/20'
                      : d.status === 'OVERDUE' || isPast
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-white text-slate-400 border-slate-200'
                  }`}
                >
                  {isPast ? 'OVERDUE' : d.status}
                </span>
                <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full bg-white text-slate-500 border border-slate-200 uppercase tracking-tighter">
                  {d.type}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// -- Main component ------------------------------------------------------------

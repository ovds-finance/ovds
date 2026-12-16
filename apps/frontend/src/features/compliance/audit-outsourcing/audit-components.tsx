/* eslint-disable */
// Extracted from AuditOutsourcing.tsx — sub-components
import React, { useState, useRef, useEffect, useCallback } from 'react';
import api from '../../../services/api';
import toast from 'react-hot-toast';
import { AUDIT_TYPE_LABELS, BEST_PRACTICES, ENGAGEMENT_BORDER, ENGAGEMENT_COLORS, ENGAGEMENT_DOT, ENGAGEMENT_LABELS, ENGAGEMENT_STEPS, FINDING_STATUS_COLORS, INPUT_CLS, SEVERITY_COLORS, fmtDate, isOverdue } from './audit-constants';
import type { Attachment, AuditComment, AuditEngagement, AuditFinding, AuditFirm, AuditType, BadgeProps, EngagementStatus, Severity, Stats } from './audit-constants';
import { AlertTriangle, ArrowRight, Award, BarChart3, BookOpen, Building2, CalendarClock, CheckCircle2, CheckSquare, ChevronDown, ChevronRight, ChevronUp, DollarSign, Download, Edit2, FileCheck, FileText, Mail, MessageSquare, Paperclip, Phone, Plus, RefreshCw, Send, ShieldAlert, Square, Star, Trash2, TrendingUp, Upload, UserCheck, Users, X, Zap } from 'lucide-react';
import { useEscapeKey, useLocalStorage } from '../../../hooks';
import { Skeleton } from '@ovds/ui';
import { downloadCSV } from '../../../utils/download';
import { confirm } from '../../../utils/confirm';

export function Badge({ label, className = '' }: BadgeProps) { return (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-bold ${className}`}>
    {label}
  </span>
);
}
interface ProgressBarProps {
  status: EngagementStatus;
  compact?: boolean;
}
export function ProgressBar({ status, compact }: ProgressBarProps) {
  const idx = ENGAGEMENT_STEPS.indexOf(status);
const pct = Math.round((idx / (ENGAGEMENT_STEPS.length - 1)) * 100);
if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${ENGAGEMENT_DOT[status]}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[10px] text-slate-400 shrink-0">{pct}%</span>
      </div>
    );
  }
return (
    <div className="mt-2 space-y-1">
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>{ENGAGEMENT_LABELS[status]}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${ENGAGEMENT_DOT[status]}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between px-0.5">
        {ENGAGEMENT_STEPS.map((s, i) => (
          <div key={s} title={ENGAGEMENT_LABELS[s]} className={`w-1.5 h-1.5 rounded-full ${i <= idx ? ENGAGEMENT_DOT[status] : 'bg-slate-200 dark:bg-slate-600'}`} />
        ))}
      </div>
    </div>
  );}
interface SeverityBarProps { findings: AuditFinding[] };
export function SeverityBar({ findings }: SeverityBarProps) {
  if (!findings.length) return null;
const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 } as Record<Severity, number>;
  findings.forEach((f) => { counts[f.severity] = (counts[f.severity] ?? 0) + 1; });
const total = findings.length;
const bars: { sev: Severity; color: string }[] = [
    { sev: 'CRITICAL', color: 'bg-rose-500' },
    { sev: 'HIGH', color: 'bg-orange-400' },
    { sev: 'MEDIUM', color: 'bg-amber-400' },
    { sev: 'LOW', color: 'bg-slate-300 dark:bg-slate-500' },
  ];
return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Severity breakdown</p>
      <div className="flex h-2 rounded-full overflow-hidden gap-px">
        {bars.map(({ sev, color }) => counts[sev] > 0 ? (
          <div key={sev} title={`${sev}: ${counts[sev]}`} className={`${color}`} style={{ width: `${(counts[sev] / total) * 100}%` }} />
        ) : null)}
      </div>
      <div className="flex gap-3 flex-wrap">
        {bars.map(({ sev, color }) => counts[sev] > 0 ? (
          <span key={sev} className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <span className={`w-2 h-2 rounded-full ${color}`} />
            {sev[0]}{sev.slice(1).toLowerCase()} ({counts[sev]})
          </span>
        ) : null)}
      </div>
    </div>
  );}
interface StarRatingProps {
  value: number;
  onChange?: (v: number) => void;
  readonly?: boolean;
}
export function StarRating({ value, onChange, readonly }: StarRatingProps) { return (
  <div className="flex gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n}
type="button" disabled={readonly} onClick={() => onChange?.(n)} className={`transition-colors ${readonly ? 'cursor-default' : 'hover:scale-110'}`}>
        <Star size={13} className={n <= value ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'} />
      </button>
    ))}
  </div>
);
}

// -- Comments Panel ------------------------------------------------------------
interface CommentsPanelProps {
  engagement: AuditEngagement;
  currentUser: string;
  onClose(): void;
}
export function CommentsPanel({ engagement, currentUser, onClose }: CommentsPanelProps) { const [comments, setComments] = useState<AuditComment[]>([]);
const [loading, setLoading] = useState(true);
const [text, setText] = useState('');
const [sending, setSending] = useState(false);
const bottomRef = useRef<HTMLDivElement>(null); useEscapeKey(onClose);
const load = useCallback(async () => { setLoading(true);
try { const res = await api.get(`/audit-outsourcing/engagements/${engagement.id}/comments`); setComments(res.data); }
catch { toast.error('Failed to load comments'); }
finally { setLoading(false); } }, [engagement.id]);
useEffect(() => { load(); }, [load]);
useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [comments]);
const send = async () => { if (!text.trim()) return; setSending(true);
try { await api.post('/audit-outsourcing/comments', { engagementId: engagement.id, content: text.trim(), authorName: currentUser }); setText(''); load(); }
catch { toast.error('Failed to send'); }
finally { setSending(false); } };
const del = async (id: string) => { try { await api.delete(`/audit-outsourcing/comments/${id}`); setComments((p) => p.filter((c) => c.id !== id)); }
catch { toast.error('Failed to delete'); } };
return ( <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4"> <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col"> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <div> <div className="flex items-center gap-2">
<MessageSquare size={15} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" /> <h2 className="font-semibold text-slate-800 dark:text-white">Communication Log</h2> </div> <p className="text-xs text-slate-500 mt-0.5">{engagement.title}</p> </div> <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> <div className="flex-1 overflow-y-auto p-5 space-y-3"> {loading ? ( Array.from({ length: 3 }).map((_, i) =>
<Skeleton.Card key={i} />) ) : comments.length === 0 ? ( <div className="ovds-empty text-sm"> No messages yet. Start the conversation. </div> ) : ( comments.map((c, _i) => ( <div key={c.id} className="flex gap-3 group"> <div className="w-7 h-7 rounded-full bg-[var(--pro-azure-50)] dark:bg-green-950/20 flex items-center justify-center text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] text-xs font-semibold shrink-0 mt-0.5"> {(c.authorName ?? 'U')[0].toUpperCase()} </div> <div className="flex-1 min-w-0"> <div className="flex items-center gap-2"> <span className="text-xs font-bold text-slate-700 dark:text-white">{c.authorName ?? 'Unknown'}</span> <span className="ovds-caption">{fmtDate(c.createdAt)}</span> </div> <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{c.content}</p> </div> <button onClick={() => del(c.id)} className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-50 text-slate-300 hover:text-rose-500 transition-all shrink-0">
<Trash2 size={11} /> </button> </div> )) )} <div ref={bottomRef} /> </div> <div className="p-4 border-t border-slate-100 dark:border-slate-700"> <div className="flex gap-2"> <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Type a message... (Enter to send)" className={INPUT_CLS} /> <button onClick={send} disabled={sending || !text.trim()} className="px-3 py-2 rounded-xl bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 shrink-0">
<Send size={14} /> </button> </div> </div> </div> </div> );};

// -- Attachment Manager -------------------------------------------------------
interface AuditAttachmentManagerProps {
  attachableId: string;
  attachableType: 'AuditEngagement' | 'AuditFinding';
  title: string;
  onClose(): void;
}
export function AuditAttachmentManager({ attachableId, attachableType, title, onClose }: AuditAttachmentManagerProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
const [loading, setLoading] = useState(true);
const [uploading, setUploading] = useState(false);
const [file, setFile] = useState<File | null>(null);
const [description, setDescription] = useState(''); useEscapeKey(onClose);
const load = useCallback(async () => { setLoading(true);
try { const res = await api.get(`/ovds/attachments/${attachableType}/${attachableId}`); setAttachments(res.data); }
catch { toast.error('Failed to load attachments'); }
finally { setLoading(false); } }, [attachableId, attachableType]);
useEffect(() => { load(); }, [load]);
const handleUpload = async () => { if (!file) return; setUploading(true);
const formData = new FormData(); formData.append('file', file); formData.append('attachableId', attachableId); formData.append('attachableType', attachableType); formData.append('description', description);
try { await api.post('/ovds/attachments', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
toast.success('File uploaded'); load(); setFile(null); setDescription(''); }
catch { toast.error('Upload failed'); }
finally { setUploading(false); } };
const handleDownload = async (a: Attachment) => { try { const res = await api.get(`/ovds/attachments/${a.id}`, { responseType: 'blob' });
const url = window.URL.createObjectURL(new Blob([res.data]));
const link = document.createElement('a'); link.href = url; link.setAttribute('download', a.filename); document.body.appendChild(link); link.click(); link.remove(); }
catch { toast.error('Download failed'); } };
const handleDelete = async (id: string) => { if (!await confirm({ title: 'Delete Attachment', message: 'Delete this file?', variant: 'danger' })) return;
try { await api.delete(`/ovds/attachments/${id}`);
toast.success('Deleted'); load(); }
catch { toast.error('Delete failed'); } };
return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
          <div>
            <h2 className="font-semibold text-slate-800 dark:text-white flex items-center gap-2">
              <Plus size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" /> Attachments
            </h2>
            <p className="ovds-caption mt-0.5 uppercase tracking-wider">{title}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"><X size={16} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="bg-white dark:bg-slate-700/30 rounded-xl p-4 border border-slate-100 dark:border-slate-700 space-y-3">
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:font-semibold file:bg-[var(--pro-azure-50)]0 file:text-white hover:file:bg-[var(--pro-azure-dark)] cursor-pointer" />
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description (optional)" className={INPUT_CLS} />
            <button onClick={handleUpload} disabled={!file || uploading} className="w-full py-2 rounded-xl bg-[var(--pro-azure)] text-white text-xs font-semibold hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 transition-all flex items-center justify-center gap-2">
              {uploading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploading ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
          <div className="space-y-2">
            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
              Attached Files ({attachments.length})
            </p>
            {loading ? (
              <div className="space-y-2">
                <div className="h-12 bg-slate-100 dark:bg-slate-700/50 rounded-xl animate-pulse" />
                <div className="h-12 bg-slate-100 dark:bg-slate-700/50 rounded-xl animate-pulse" />
              </div>
            ) : attachments.length === 0 ? (
              <div className="ovds-empty text-xs border-2 border-dashed border-slate-100 dark:border-slate-700/50 rounded-2xl">
                No files attached yet.
              </div>
            ) : (
              attachments.map((a) => (
                <div key={a.id} className="flex items-center gap-3 p-3 ovds-widget-card group">
                  <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 flex items-center justify-center text-slate-400">
                    <FileText size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-700 dark:text-white truncate">{a.filename}</p>
                    <p className="text-[10px] text-slate-400 truncate">{a.description || 'No description'}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => handleDownload(a)} title="Download"
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] transition-colors">
                      <Download size={14} />
                    </button>
                    <button onClick={() => handleDelete(a.id)} title="Delete"
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );}

// -- Print Report --------------------------------------------------------------
export const downloadEngagementPdf = async (eng: AuditEngagement) => { try { const res = await api.get(`/audit-outsourcing/engagements/${eng.id}/pdf`, { responseType: 'blob' });
const url = window.URL.createObjectURL(new Blob([res.data]));
const link = document.createElement('a'); link.href = url; link.setAttribute('download', `audit-report-${eng.title.replace(/\s+/g, '-').toLowerCase()}.pdf`); document.body.appendChild(link); link.click(); link.remove(); }
catch { toast.error('Failed to download PDF report'); }};

// -- Compliance Certificate ----------------------------------------------------
export const downloadComplianceCertificate = async (eng: AuditEngagement) => { try { const res = await api.get(`/audit-outsourcing/engagements/${eng.id}/certificate`, { responseType: 'blob' });
const url = window.URL.createObjectURL(new Blob([res.data]));
const link = document.createElement('a'); link.href = url; link.setAttribute('download', `compliance-certificate-${eng.title.replace(/\s+/g, '-').toLowerCase()}.pdf`); document.body.appendChild(link); link.click(); link.remove(); }
catch { toast.error('Failed to download compliance certificate'); }};

// -- Best Practices Checklist Panel -------------------------------------------
interface BestPracticesPanelProps { onClose: () => void };
export function BestPracticesPanel({ onClose }: BestPracticesPanelProps) { const [checked, setChecked] = useLocalStorage<number[]>('audit_checklist', []); useEscapeKey(onClose);
const toggle = (i: number) => setChecked((prev) => prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]);
return ( <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"> <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md"> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <div className="flex items-center gap-2">
<BookOpen size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" /> <h2 className="font-semibold text-slate-800 dark:text-white">Best Practices Checklist</h2> </div> <div className="flex items-center gap-3"> <span className="text-xs text-slate-400">{checked.length}/{BEST_PRACTICES.length} done</span> <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> </div> {/* Progress */} <div className="px-5 pt-4"> <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"> <div className="h-full bg-[var(--pro-azure-50)]0 rounded-full transition-all duration-500" style={{ width: `${(checked.length / BEST_PRACTICES.length) * 100}%` }} /> </div> </div> <div className="p-5 space-y-2 max-h-80 overflow-y-auto"> {BEST_PRACTICES.map((item, i) => ( <button key={i} onClick={() => toggle(i)} className="w-full flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 text-left transition-colors group"> {checked.includes(i) ? <CheckSquare size={16} className="text-[var(--pro-azure)] shrink-0 mt-0.5" /> : <Square size={16} className="text-slate-300 dark:text-slate-600 shrink-0 mt-0.5 group-hover:text-slate-400" />} <span className={`text-sm leading-relaxed ${checked.includes(i) ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}> {item} </span> </button> ))} </div> <div className="flex justify-between items-center p-5 border-t border-slate-100 dark:border-slate-700"> <button onClick={() => setChecked([])} className="text-xs text-slate-400 hover:text-rose-500 transition-colors"> Reset all </button> <button onClick={() => setChecked(BEST_PRACTICES.map((_, i) => i))} className="text-xs font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] hover:underline"> Mark all done </button> </div> </div> </div> );}

// -- Firm Modal ----------------------------------------------------------------
interface FirmModalProps {
  firm?: AuditFirm | null;
  onClose(): void;
  onSaved(): void;
}
export function FirmModal({ firm, onClose, onSaved }: FirmModalProps) { const [form, setForm] = useState({ name: firm?.name ?? '', contactPerson: firm?.contactPerson ?? '', email: firm?.email ?? '', phone: firm?.phone ?? '', industry: firm?.industry ?? '', notes: firm?.notes ?? '', status: firm?.status ?? 'ACTIVE', rating: firm?.rating ?? 0 });
const [saving, setSaving] = useState(false);
const set = (k: string, v: string | number) => setForm((p) => ({ ...p, [k]: v })); useEscapeKey(onClose);
const save = async () => { if (!form.name.trim()) return toast.error('Firm name is required'); setSaving(true);
try { if (firm) { await api.patch(`/audit-outsourcing/firms/${firm.id}`, form); }
else { await api.post('/audit-outsourcing/firms', form); }
toast.success(firm ? 'Firm updated' : 'Firm added'); onSaved(); onClose(); }
catch { toast.error('Failed to save firm'); }
finally { setSaving(false); } };
return ( <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"> <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md"> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <h2 className="font-semibold text-slate-800 dark:text-white">{firm ? 'Edit Audit Firm' : 'Add Audit Firm'}</h2> <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> <div className="p-5 space-y-3"> {([ { label: 'Firm Name *', key: 'name', placeholder: 'e.g. Deloitte Ethiopia', icon: <Building2 size={13} /> }, { label: 'Contact Person', key: 'contactPerson', placeholder: 'Full name', icon: <Users size={13} /> }, { label: 'Email', key: 'email', placeholder: 'contact@firm.com', icon: <Mail size={13} /> }, { label: 'Phone', key: 'phone', placeholder: '+251...', icon: <Phone size={13} /> }, { label: 'Industry Specialization', key: 'industry', placeholder: 'e.g. ovds, Healthcare', icon: <BarChart3 size={13} /> }, ] as { label: string; key: string; placeholder: string; icon: React.ReactNode }[]).map(({ label, key, placeholder, icon }) => ( <div key={key}> <label className="block text-xs font-bold text-slate-500 mb-1">{label}</label> <div className="relative"> <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span> <input value={(form as any)[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} className="w-full border border-slate-200 dark:border-slate-600 rounded-xl pl-8 pr-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400" /> </div> </div> ))} <div> <label className="block text-xs font-bold text-slate-500 mb-1">Firm Rating</label>
<StarRating value={form.rating} onChange={(v) => set('rating', v)} /> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Notes</label> <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} className={INPUT_CLS + ' resize-none'} /> </div> {firm && ( <div> <label className="block text-xs font-bold text-slate-500 mb-1">Status</label> <select value={form.status} onChange={(e) => set('status', e.target.value)} className={INPUT_CLS}> <option value="ACTIVE">Active</option> <option value="INACTIVE">Inactive</option> </select> </div> )} </div> <div className="flex justify-end gap-2 p-5 border-t border-slate-100 dark:border-slate-700"> <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700">Cancel</button> <button onClick={save} disabled={saving} className="px-4 py-2 rounded-xl text-sm font-bold bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)] disabled:opacity-50"> {saving ? 'Saving...' : 'Save'} </button> </div> </div> </div> );};

// -- Firm Detail Drawer --------------------------------------------------------
interface FirmDrawerProps {
  firm: AuditFirm;
  engagements: AuditEngagement[];
  canWrite: boolean;
  onEdit(): void;
  onClose(): void;
  onViewEngagements(): void;
}
export function FirmDrawer({ firm, engagements, canWrite, onEdit, onClose, onViewEngagements }: FirmDrawerProps) { const firmEngs = engagements.filter((e) => e.firmId === firm.id);
const completed = firmEngs.filter((e) => e.status === 'COMPLETED').length;
const active = firmEngs.filter((e) => e.status !== 'COMPLETED').length; useEscapeKey(onClose);
return ( <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}> <div className="bg-white dark:bg-slate-800 w-full max-w-sm h-full shadow-2xl flex flex-col overflow-y-auto animate-in slide-in-from-right duration-200" onClick={(e) => e.stopPropagation()}> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <div className="flex items-center gap-3"> <div className="w-10 h-10 rounded-xl bg-[var(--pro-azure-50)] dark:bg-green-950/20 flex items-center justify-center text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] font-semibold text-lg"> {firm.name[0]} </div> <div> <p className="font-semibold text-slate-800 dark:text-white">{firm.name}</p> <div className="flex items-center gap-2 mt-0.5">
<Badge label={firm.status} className={firm.status === 'ACTIVE' ? 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : 'bg-slate-100 text-slate-500'} /> {(firm.rating ?? 0) > 0 && <StarRating value={firm.rating ?? 0} readonly />} </div> </div> </div> <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> <div className="p-5 space-y-5 flex-1"> <div className="space-y-2"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Contact</p> {firm.contactPerson && ( <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
<Users size={14} className="text-slate-400 shrink-0" /> {firm.contactPerson} </div> )} {firm.email && ( <a href={`mailto:${firm.email}`} className="flex items-center gap-2 text-sm text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] hover:underline">
<Mail size={14} className="shrink-0" /> {firm.email} </a> )} {firm.phone && ( <a href={`tel:${firm.phone}`} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Phone size={14} className="text-slate-400 shrink-0" /> {firm.phone} </a> )} {firm.industry && ( <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
<BarChart3 size={14} className="text-slate-400 shrink-0" /> {firm.industry} </div> )} </div> <div className="ovds-grid-layout cols-3 gap-sm"> {[ { label: 'Total', value: firmEngs.length, color: 'text-slate-700 dark:text-white' }, { label: 'Active', value: active, color: 'text-amber-600' }, { label: 'Done', value: completed, color: 'text-[var(--pro-azure)]' }, ].map(({ label, value, color }) => ( <div key={label} className="bg-white dark:bg-slate-700/50 rounded-xl p-3 text-center"> <p className={`text-xl font-semibold ${color}`}>{value}</p> <p className="ovds-caption mt-0.5">{label}</p> </div> ))} </div> {firmEngs.length > 0 && ( <div className="space-y-2"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Recent Engagements</p> {firmEngs.slice(0, 4).map((e, _i) => ( <div key={e.id} className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-700/50 rounded-xl"> <div className="min-w-0 flex-1"> <p className="text-xs font-bold text-slate-700 dark:text-white truncate">{e.title}</p> <div className="flex items-center gap-2 mt-0.5">
<Badge label={ENGAGEMENT_LABELS[e.status]} className={`text-[10px] ${ENGAGEMENT_COLORS[e.status]}`} /> {isOverdue(e) && <Badge label="Overdue" className="text-[10px] bg-rose-100 text-rose-6" />} </div> </div>
<ChevronRight size={14} className="text-slate-400 shrink-0 ml-2" /> </div> ))} {firmEngs.length > 4 && ( <button onClick={onViewEngagements} className="text-xs font-bold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] hover:underline w-full text-center pt-1"> View all {firmEngs.length} engagements → </button> )} </div> )} {firm.notes && ( <div> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Notes</p> <p className="ovds-body">{firm.notes}</p> </div> )} <div> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Added</p> <p className="ovds-caption">{fmtDate(firm.createdAt)}</p> </div> </div> {canWrite && ( <div className="p-5 border-t border-slate-100 dark:border-slate-700"> <button onClick={onEdit} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)]">
<Edit2 size={14} /> Edit Firm </button> </div> )} </div> </div> );}

// -- Engagement Modal ----------------------------------------------------------
interface EngagementModalProps {
  engagement?: AuditEngagement | null;
  firms: AuditFirm[];
  onClose(): void;
  onSaved(): void;
}
export function EngagementModal({ engagement, firms, onClose, onSaved }: EngagementModalProps) { const [form, setForm] = useState({ firmId: engagement?.firmId ?? '', title: engagement?.title ?? '', scope: engagement?.scope ?? '', status: engagement?.status ?? 'CONSULTATION', auditType: engagement?.auditType ?? 'OTHER', riskLevel: engagement?.riskLevel ?? 'MEDIUM', startDate: engagement?.startDate ? engagement.startDate.slice(0, 10) : '', endDate: engagement?.endDate ? engagement.endDate.slice(0, 10) : '', notes: engagement?.notes ?? '', reportSummary: engagement?.reportSummary ?? '', budget: engagement?.budget?.toString() ?? '', actualCost: engagement?.actualCost?.toString() ?? '', referenceDocUrl: engagement?.referenceDocUrl ?? '' });
const [saving, setSaving] = useState(false);
const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v })); useEscapeKey(onClose);
const save = async () => { if (!form.title.trim()) return toast.error('Title is required'); setSaving(true);
try { const payload = { ...form, firmId: form.firmId || null, budget: form.budget ? parseInt(form.budget) : undefined, actualCost: form.actualCost ? parseInt(form.actualCost) : undefined };
if (engagement) { await api.patch(`/audit-outsourcing/engagements/${engagement.id}`, payload); }
else { await api.post('/audit-outsourcing/engagements', payload); }
toast.success(engagement ? 'Engagement updated' : 'Engagement created'); onSaved(); onClose(); }
catch { toast.error('Failed to save engagement'); }
finally { setSaving(false); } };
return ( <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"> <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <h2 className="font-semibold text-slate-800 dark:text-white">{engagement ? 'Edit Engagement' : 'New Engagement'}</h2> <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> <div className="p-5 space-y-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Audit Firm (External)</label> <select value={form.firmId} onChange={(e) => { set('firmId', e.target.value);
if (!e.target.value) set('auditType', 'INTERNAL'); }} className={INPUT_CLS}> <option value="">Internal Audit (No External Firm)</option> {firms.filter((f) => f.status === 'ACTIVE').map((f, _i) => ( <option key={f.id} value={f.id}>{f.name}</option> ))} </select> <p className="text-[10px] text-slate-400 mt-1">Leave empty if this is an internal audit engagement.</p> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Engagement Title *</label> <input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. FY2025 Annual Financial Audit" className={INPUT_CLS} /> </div> <div className="grid grid-cols-2 gap-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Audit Type</label> <select value={form.auditType} onChange={(e) => set('auditType', e.target.value)} className={INPUT_CLS}> {(Object.keys(AUDIT_TYPE_LABELS) as AuditType[]).map((t, _i) => ( <option key={t} value={t}>{AUDIT_TYPE_LABELS[t]}</option> ))} </select> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Risk Level</label> <select value={form.riskLevel} onChange={(e) => set('riskLevel', e.target.value)} className={INPUT_CLS}> <option value="LOW">Low</option> <option value="MEDIUM">Medium</option> <option value="HIGH">High</option> </select> </div> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Scope of Work</label> <textarea value={form.scope} onChange={(e) => set('scope', e.target.value)} rows={2} placeholder="Describe what is included in this audit..." className={INPUT_CLS + ' resize-none'} /> </div> {engagement && ( <div> <label className="block text-xs font-bold text-slate-500 mb-1">Status</label> <select value={form.status} onChange={(e) => set('status', e.target.value)} className={INPUT_CLS}> {ENGAGEMENT_STEPS.map((s, _i) => ( <option key={s} value={s}>{ENGAGEMENT_LABELS[s]}</option> ))} </select> </div> )} <div className="grid grid-cols-2 gap-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Start Date</label> <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={INPUT_CLS} /> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">End Date</label> <input type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} className={INPUT_CLS} /> </div> </div> <div className="grid grid-cols-2 gap-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Budget</label> <div className="relative">
<DollarSign size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /> <input type="number" value={form.budget} onChange={(e) => set('budget', e.target.value)} placeholder="0" className="w-full border border-slate-200 dark:border-slate-600 rounded-xl pl-8 pr-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400" /> </div> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Actual Cost</label> <div className="relative">
<DollarSign size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /> <input type="number" value={form.actualCost} onChange={(e) => set('actualCost', e.target.value)} placeholder="0" className="w-full border border-slate-200 dark:border-slate-600 rounded-xl pl-8 pr-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400" /> </div> </div> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Reference Document URL (PDF/Link)</label> <div className="relative">
<FileText size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /> <input value={form.referenceDocUrl} onChange={(e) => set('referenceDocUrl', e.target.value)} placeholder="https://..." className="w-full border border-slate-200 dark:border-slate-600 rounded-xl pl-8 pr-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400" /> </div> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Notes</label> <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} className={INPUT_CLS + ' resize-none'} /> </div> {engagement && ( <div> <label className="block text-xs font-bold text-slate-500 mb-1">Report Summary</label> <textarea value={form.reportSummary} onChange={(e) => set('reportSummary', e.target.value)} rows={3} placeholder="Summarize the audit findings and opinion..." className={INPUT_CLS + ' resize-none'} /> </div> )} </div> <div className="flex justify-end gap-2 p-5 border-t border-slate-100 dark:border-slate-700"> <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700">Cancel</button> <button onClick={save} disabled={saving} className="px-4 py-2 rounded-xl text-sm font-bold bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)] disabled:opacity-50"> {saving ? 'Saving...' : 'Save'} </button> </div> </div> </div> );};

// -- Finding Modal -------------------------------------------------------------
interface FindingModalProps {
  finding?: AuditFinding | null;
  engagementId: string;
  onClose(): void;
  onSaved(): void;
}
export function FindingModal({ finding, engagementId, onClose, onSaved }: FindingModalProps) { const [form, setForm] = useState({ title: finding?.title ?? '', description: finding?.description ?? '', severity: finding?.severity ?? 'MEDIUM', recommendation: finding?.recommendation ?? '', resolution: finding?.resolution ?? '', status: finding?.status ?? 'OPEN', dueDate: finding?.dueDate ? finding.dueDate.slice(0, 10) : '', assignedTo: finding?.assignedTo ?? '', referenceDocUrl: finding?.referenceDocUrl ?? '' });
const [saving, setSaving] = useState(false);
const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v })); useEscapeKey(onClose);
const save = async () => { if (!form.title.trim()) return toast.error('Title is required'); setSaving(true);
try { if (finding) { await api.patch(`/audit-outsourcing/findings/${finding.id}`, form); }
else { await api.post('/audit-outsourcing/findings', { ...form, engagementId }); }
toast.success(finding ? 'Finding updated' : 'Finding added'); onSaved(); onClose(); }
catch { toast.error('Failed to save finding'); }
finally { setSaving(false); } };
return ( <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"> <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"> <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <h2 className="font-semibold text-slate-800 dark:text-white">{finding ? 'Edit Finding' : 'Add Finding'}</h2> <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> <div className="p-5 space-y-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Title *</label> <input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Missing reconciliation for Q3" className={INPUT_CLS} /> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Description</label> <textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={2} className={INPUT_CLS + ' resize-none'} /> </div> <div className="grid grid-cols-2 gap-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Severity</label> <select value={form.severity} onChange={(e) => set('severity', e.target.value)} className={INPUT_CLS}> {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as Severity[]).map((s, _i) => ( <option key={s} value={s}>{s}</option> ))} </select> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Status</label> <select value={form.status} onChange={(e) => set('status', e.target.value)} className={INPUT_CLS}> <option value="OPEN">Open</option> <option value="IN_PROGRESS">In Progress</option> <option value="RESOLVED">Resolved</option> </select> </div> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Recommendation</label> <textarea value={form.recommendation} onChange={(e) => set('recommendation', e.target.value)} rows={2} className={INPUT_CLS + ' resize-none'} /> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Resolution Notes</label> <textarea value={form.resolution} onChange={(e) => set('resolution', e.target.value)} rows={2} className={INPUT_CLS + ' resize-none'} /> </div> <div className="grid grid-cols-2 gap-3"> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Due Date</label> <input type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} className={INPUT_CLS} /> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Assigned To</label> <div className="relative">
<UserCheck size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /> <input value={form.assignedTo} onChange={(e) => set('assignedTo', e.target.value)} placeholder="Name or team" className="w-full border border-slate-200 dark:border-slate-600 rounded-xl pl-8 pr-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400" /> </div> </div> </div> <div> <label className="block text-xs font-bold text-slate-500 mb-1">Reference Document URL (PDF/Link)</label> <div className="relative">
<FileText size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /> <input value={form.referenceDocUrl} onChange={(e) => set('referenceDocUrl', e.target.value)} placeholder="https://..." className="w-full border border-slate-200 dark:border-slate-600 rounded-xl pl-8 pr-3 py-2 text-sm bg-white dark:bg-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-400" /> </div> </div> </div> <div className="flex justify-end gap-2 p-5 border-t border-slate-100 dark:border-slate-700"> <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700">Cancel</button> <button onClick={save} disabled={saving} className="px-4 py-2 rounded-xl text-sm font-bold bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)] disabled:opacity-50"> {saving ? 'Saving...' : 'Save'} </button> </div> </div> </div> );}

// -- Findings Panel ------------------------------------------------------------
interface FindingsPanelProps {
  engagement: AuditEngagement;
  canWrite: boolean;
  onClose(): void;
  onAttachments(f: AuditFinding): void;
}
export function FindingsPanel({ engagement, canWrite, onClose, onAttachments }: FindingsPanelProps) { const [findings, setFindings] = useState<AuditFinding[]>([]);
const [loading, setLoading] = useState(true);
const [showModal, setShowModal] = useState(false);
const [editing, setEditing] = useState<AuditFinding | null>(null);
const [severityFilter, setSeverityFilter] = useState<Severity | 'ALL'>('ALL');
const [statusFilter, setStatusFilter] = useState<string>('ALL');
const [resolving, setResolving] = useState<string | null>(null); useEscapeKey(onClose, !showModal);
const load = useCallback(async () => { setLoading(true);
try { const res = await api.get(`/audit-outsourcing/engagements/${engagement.id}/findings`); setFindings(res.data); }
catch { toast.error('Failed to load findings'); }
finally { setLoading(false); } }, [engagement.id]);
useEffect(() => { load(); }, [load]);
const deleteFinding = async (id: string) => { if (!await confirm({ title: 'Delete Finding', message: 'Delete this finding?', variant: 'danger' })) return;
try { await api.delete(`/audit-outsourcing/findings/${id}`);
toast.success('Finding deleted'); load(); }
catch { toast.error('Failed to delete'); } };
const quickResolve = async (f: AuditFinding) => { const next = f.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED'; setResolving(f.id);
try { await api.patch(`/audit-outsourcing/findings/${f.id}`, { status: next }); setFindings((prev) => prev.map((x, _i) => x.id === f.id ? { ...x, status: next } : x));
toast.success(next === 'RESOLVED' ? 'Marked resolved' : 'Reopened'); }
catch { toast.error('Failed to update'); }
finally { setResolving(null); } };
const exportFindings = () => { const header = 'Title,Severity,Status,Description,Recommendation,Resolution,Date';
const rows = findings.map((f, _i) => [`"${f.title}"`, f.severity, f.status, `"${f.description ?? ''}"`, `"${f.recommendation ?? ''}"`, `"${f.resolution ?? ''}"`, fmtDate(f.createdAt)].join(',') ); downloadCSV([header, ...rows].join('\n'), `findings-${engagement.title.replace(/\s+/g, '-')}.csv`); };
const filtered = findings.filter((f) => (severityFilter === 'ALL' || f.severity === severityFilter) && (statusFilter === 'ALL' || f.status === statusFilter) );
const openCount = findings.filter((f) => f.status !== 'RESOLVED').length;
const resolvedCount = findings.filter((f) => f.status === 'RESOLVED').length;
const criticalCount = findings.filter((f) => f.severity === 'CRITICAL' && f.status !== 'RESOLVED').length;
return ( <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4"> <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col"> {/* Header */} <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700"> <div> <h2 className="font-semibold text-slate-800 dark:text-white">Audit Findings</h2> <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2"> {engagement.title} <Badge label={ENGAGEMENT_LABELS[engagement.status]} className={`${ENGAGEMENT_COLORS[engagement.status]}`} /> </p> </div> <div className="flex items-center gap-2"> {findings.length > 0 && ( <button onClick={exportFindings} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
<Download size={12} /> Export </button> )} {canWrite && ( <button onClick={() => { setEditing(null); setShowModal(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--pro-azure)] text-white hover:bg-[var(--pro-azure-dark)]">
<Plus size={12} /> Add Finding </button> )} <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
<X size={16} /></button> </div> </div> {/* Summary + filters */} {!loading && findings.length > 0 && ( <div className="px-5 py-3 border-b border-slate-50 dark:border-slate-700/50 space-y-3"> <div className="flex items-center gap-4 flex-wrap"> <span className="ovds-caption">{findings.length} total</span> <span className="text-xs font-bold text-rose-600">{openCount} open</span> <span className="text-xs font-bold text-[var(--pro-azure)]">{resolvedCount} resolved</span> {criticalCount > 0 && ( <span className="flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 dark:bg-rose-900/20 px-2 py-0.5 rounded-lg">
<AlertTriangle size={11} /> {criticalCount} critical unresolved </span> )} <div className="ml-auto flex items-center gap-2"> <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value as any)} className="text-xs border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1 bg-white dark:bg-slate-700 dark:text-white focus:outline-none"> <option value="ALL">All severities</option> {(['CRITICAL','HIGH','MEDIUM','LOW'] as Severity[]).map((s, _i) => <option key={s} value={s}>{s}</option>)} </select> <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1 bg-white dark:bg-slate-700 dark:text-white focus:outline-none"> <option value="ALL">All statuses</option> <option value="OPEN">Open</option> <option value="IN_PROGRESS">In Progress</option> <option value="RESOLVED">Resolved</option> </select> </div> </div>
<SeverityBar findings={findings} /> </div> )} {/* List */} <div className="flex-1 overflow-y-auto p-5 space-y-2.5"> {loading ? ( Array.from({ length: 3 }).map((_, i) =>
<Skeleton.Card key={i} />) ) : filtered.length === 0 ? ( <div className="ovds-empty text-sm"> {findings.length === 0 ? 'No findings recorded yet.' : 'No findings match the current filters.'} </div> ) : ( filtered.map((f, _i) => ( <div key={f.id} className={`border rounded-xl p-4 transition-all ${ f.status === 'RESOLVED' ? 'border-[var(--pro-azure-100)] dark:border-green-900/30 bg-[var(--pro-azure-50)]/30 dark:bg-green-900/10 opacity-75' : f.severity === 'CRITICAL' ? 'border-rose-200 dark:border-rose-900/30 bg-rose-50/30 dark:bg-rose-900/10' : 'border-slate-100 dark:border-slate-700 hover:border-slate-200 dark:hover:border-slate-600' }`}> <div className="flex items-start justify-between gap-2"> <div className="flex-1 min-w-0"> <div className="flex items-center gap-2 flex-wrap"> <span className={`font-bold text-sm ${f.status === 'RESOLVED' ? 'line-through text-slate-400' : 'text-slate-800 dark:text-white'}`}> {f.title} </span>
<Badge label={f.severity} className={SEVERITY_COLORS[f.severity]} />
<Badge label={f.status.replace('_', ' ')} className={FINDING_STATUS_COLORS[f.status] ?? 'bg-slate-100 text-slate-600'} /> </div> {f.description && <p className="text-xs text-slate-500 mt-1">{f.description}</p>} {f.recommendation && ( <div className="mt-2 p-2 bg-[var(--pro-azure-50)] dark:bg-green-900/20 rounded-lg"> <p className="text-xs text-[var(--pro-azure-dark)] dark:text-green-300"> <span className="font-bold">Rec: </span>{f.recommendation} </p> </div> )} {f.resolution && ( <div className="mt-2 p-2 bg-[var(--pro-azure-50)] dark:bg-green-900/20 rounded-lg"> <p className="text-xs text-[var(--pro-azure-dark)] dark:text-green-300"> <span className="font-bold">Resolution: </span>{f.resolution} </p> </div> )} {f.referenceDocUrl && ( <a href={f.referenceDocUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] hover:underline flex items-center gap-1 mt-2 font-bold bg-white dark:bg-slate-700/50 p-1.5 rounded-lg w-fit">
<FileText size={10} /> Reference Document </a> )} <div className="flex items-center gap-3 mt-2 flex-wrap"> <p className="ovds-caption">{fmtDate(f.createdAt)}</p> {f.assignedTo && ( <span className="flex items-center gap-1 text-[10px] text-slate-500">
<UserCheck size={10} /> {f.assignedTo} </span> )} {f.dueDate && ( <span className={`flex items-center gap-1 text-[10px] font-bold ${ new Date(f.dueDate) < new Date() && f.status !== 'RESOLVED' ? 'text-rose-500' : 'text-slate-400' }`}>
<CalendarClock size={10} /> Due {fmtDate(f.dueDate)} </span> )} </div> </div> <div className="flex gap-1 shrink-0"> {/* Quick resolve toggle */} <button onClick={() => quickResolve(f)} disabled={resolving === f.id} title={f.status === 'RESOLVED' ? 'Reopen' : 'Mark resolved'} className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${ f.status === 'RESOLVED' ? 'text-[var(--pro-azure)] hover:bg-[var(--pro-azure-50)] dark:hover:bg-green-900/20' : 'text-slate-400 hover:text-[var(--pro-azure)] hover:bg-[var(--pro-azure-50)] dark:hover:bg-green-900/20' }`}>
<CheckCircle2 size={14} /> </button> {canWrite && ( <> <button onClick={() => onAttachments(f)} className="p-1.5 rounded-lg hover:bg-[var(--pro-azure-50)] dark:bg-green-950/20 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] transition-colors" title="Attachments">
<Paperclip size={13} /> </button> <button onClick={() => { setEditing(f); setShowModal(true); }} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Edit2 size={13} /> </button> <button onClick={() => deleteFinding(f.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500">
<Trash2 size={13} /> </button> </> )} </div> </div> </div> )) )} </div> </div> {showModal && ( <FindingModal finding={editing} engagementId={engagement.id} onClose={() => setShowModal(false)} onSaved={load} /> )} </div> );};

// -- Kanban Board View ---------------------------------------------------------
interface KanbanBoardProps {
  engagements: AuditEngagement[];
  canWrite: boolean;
  isAdmin: boolean;
  advancing: string | null;
  onAdvance(id: string): void;
  onEdit(eng: AuditEngagement): void;
  onDelete(id: string): void;
  onFindings(eng: AuditEngagement): void;
  onAttachments(eng: AuditEngagement): void;
  onCertificate(eng: AuditEngagement): void;
}
export function KanbanBoard({ engagements, canWrite, isAdmin, advancing, onAdvance, onEdit, onDelete, onFindings, onAttachments, onCertificate }: KanbanBoardProps) { return ( <div className="flex gap-3 overflow-x-auto pb-4 -mx-1 px-1"> {ENGAGEMENT_STEPS.map((step, _i) => { const cols = engagements.filter((e) => e.status === step);
const isLastStep = step === 'COMPLETED';
return ( <div key={step} className="flex-shrink-0 w-64"> <div className={`flex items-center justify-between mb-2 px-1`}> <div className="flex items-center gap-2"> <div className={`w-2 h-2 rounded-full ${ENGAGEMENT_DOT[step]}`} /> <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ENGAGEMENT_LABELS[step]}</span> </div> <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded-full"> {cols.length} </span> </div> <div className="space-y-2 min-h-16"> {cols.length === 0 ? ( <div className="border-2 border-dashed border-slate-100 dark:border-slate-700 rounded-xl h-16 flex items-center justify-center"> <span className="text-[10px] text-slate-300 dark:text-slate-600">Empty</span> </div> ) : ( cols.map((eng, _i) => { const overdue = isOverdue(eng);
return ( <div key={eng.id} className={`bg-white dark:bg-slate-800 border-t-2 ${ENGAGEMENT_BORDER[step]} border border-slate-100 dark:border-slate-700 rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow`}> <div className="flex items-start justify-between gap-1 mb-2"> <p className="text-xs font-bold text-slate-800 dark:text-white leading-tight line-clamp-2">{eng.title}</p> <div className="flex gap-0.5 shrink-0"> <button onClick={() => onAttachments(eng)} title="Attachments" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Paperclip size={11} /> </button> <button onClick={() => onFindings(eng)} title="Findings" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<AlertTriangle size={11} /> </button> {isLastStep && ( <button onClick={() => onCertificate(eng)} title="Compliance Certificate" className="p-1 rounded bg-[var(--pro-azure-50)] dark:bg-green-900/20 text-[var(--pro-azure)] hover:bg-[var(--pro-azure-100)] dark:hover:bg-green-900/40">
<Award size={11} /> </button> )} {canWrite && ( <button onClick={() => onEdit(eng)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">
<Edit2 size={11} /> </button> )} </div> </div> <p className="text-[10px] text-slate-400 mb-2 flex items-center gap-1">
<Building2 size={9} /> {eng.firm?.name} </p>
<ProgressBar status={eng.status} compact /> <div className="flex items-center justify-between mt-2"> <div className="flex items-center gap-1.5"> {eng._count?.findings ? ( <span className="ovds-caption">{eng._count.findings} finding(s)</span> ) : null} {overdue && <Badge label="Overdue" className="text-[10px] bg-rose-100 text-rose-6" />} </div> {canWrite && !isLastStep && ( <button onClick={() => onAdvance(eng.id)} disabled={advancing === eng.id} title={`Advance to ${ENGAGEMENT_LABELS[ENGAGEMENT_STEPS[ENGAGEMENT_STEPS.indexOf(step) + 1]]}`} className="p-1 rounded-lg bg-[var(--pro-azure-50)] dark:bg-green-950/20 hover:bg-[var(--pro-azure-100)] dark:bg-green-900/30 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] disabled:opacity-50 transition-colors">
<ArrowRight size={11} /> </button> )} </div> </div> ); }) )} </div> </div> ); })} </div>);}

// -- Timeline View -------------------------------------------------------------
interface TimelineViewProps { engagements: AuditEngagement[] };
export function TimelineView({ engagements }: TimelineViewProps) { const dated = engagements.filter((e) => e.startDate && e.endDate);
if (!dated.length) return ( <div className="ovds-empty text-sm"> No engagements with date ranges to display. </div> );
const allDates = dated.flatMap((e) => [new Date(e.startDate!), new Date(e.endDate!)]);
const minDate = new Date(Math.min(...allDates.map((d, _i) => d.getTime())));
const maxDate = new Date(Math.max(...allDates.map((d, _i) => d.getTime())));
const totalMs = maxDate.getTime() - minDate.getTime() || 1;
const pct = (d: string) => ((new Date(d).getTime() - minDate.getTime()) / totalMs) * 100;
const width = (s: string, e: string) => Math.max(1, ((new Date(e).getTime() - new Date(s).getTime()) / totalMs) * 100);
return ( <div className="ovds-widget-card p-5 overflow-x-auto"> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">Engagement Timeline</p> {/* Date axis */} <div className="flex justify-between text-[10px] text-slate-400 mb-3 px-0"> <span>{fmtDate(minDate.toISOString())}</span> <span>{fmtDate(maxDate.toISOString())}</span> </div> <div className="space-y-2.5"> {dated.map((eng, _i) => ( <div key={eng.id} className="flex items-center gap-3"> <p className="text-xs text-slate-600 dark:text-slate-300 w-36 shrink-0 truncate" title={eng.title}> {eng.title} </p> <div className="flex-1 relative h-6"> <div className="absolute inset-y-0 w-full bg-white dark:bg-slate-700/30 rounded-full" /> <div className={`absolute inset-y-1 rounded-full ${ENGAGEMENT_DOT[eng.status]} opacity-80`} style={{ left: `${pct(eng.startDate!)}%`, width: `${width(eng.startDate!, eng.endDate!)}%` }} title={`${fmtDate(eng.startDate!)} → ${fmtDate(eng.endDate!)}`} /> {isOverdue(eng) && ( <div className="absolute right-0 inset-y-0 flex items-center">
<AlertTriangle size={10} className="text-rose-500" /> </div> )} </div>
<Badge label={ENGAGEMENT_LABELS[eng.status]} className={`text-[10px] shrink-0 ${ENGAGEMENT_COLORS[eng.status]}`} /> </div> ))} </div> {/* Today marker */} {Date.now() >= minDate.getTime() && Date.now() <= maxDate.getTime() && ( <div className="relative mt-1 ml-[calc(9rem+0.75rem)]"> <div className="absolute h-full border-l-2 border-dashed border-rose-400 opacity-60" style={{ left: `${pct(new Date().toISOString())}%`, top: '-100%', height: '100%' }} /> </div> )} </div> );}

// -- Main Page -----------------------------------------------------------------

// -- Audit Readiness Score -----------------------------------------------------
interface AuditReadinessScoreProps {
  stats: Stats | null;
  engagements: AuditEngagement[];
  firms: AuditFirm[];
}
function AuditReadinessScore({ stats, engagements, firms }: AuditReadinessScoreProps) { const activeFirms = firms.filter(f => f.status === 'ACTIVE').length;
const hasCompletedAudit = engagements.some(e => e.status === 'COMPLETED');
const hasCritical = (stats?.criticalFindings ?? 0) > 0;
const hasDocumented = engagements.some(e => e.reportSummary || e.referenceDocUrl);
const hasScope = engagements.some(e => e.scope);
const hasBudget = engagements.some(e => e.budget && e.budget > 0);
const factors = [ { label: 'Active audit firm registered', score: activeFirms > 0 ? 100 : 0, weight: 0.20, desc: activeFirms > 0 ? `${activeFirms} active firm(s)` : 'No active firms' }, { label: 'At least one completed audit', score: hasCompletedAudit ? 100 : 20, weight: 0.20, desc: hasCompletedAudit ? 'Completed audit on record' : 'No completed audits yet' }, { label: 'No critical unresolved findings', score: hasCritical ? 10 : 100, weight: 0.25, desc: hasCritical ? `${stats?.criticalFindings} critical finding(s) open` : 'No critical findings' }, { label: 'Audit reports documented', score: hasDocumented ? 100 : 30, weight: 0.15, desc: hasDocumented ? 'Reports on file' : 'No report summaries recorded' }, { label: 'Engagement scope defined', score: hasScope ? 100 : 40, weight: 0.10, desc: hasScope ? 'Scope documented' : 'Scope missing on engagements' }, { label: 'Budget tracking active', score: hasBudget ? 100 : 50, weight: 0.10, desc: hasBudget ? 'Budget recorded' : 'No budget data' }, ];
const weighted = factors.reduce((s, f) => s + f.score * f.weight, 0);
const grade = weighted >= 85 ? 'A' : weighted >= 70 ? 'B' : weighted >= 55 ? 'C' : 'D';
const gradeColor = weighted >= 85 ? 'text-[var(--pro-azure)]' : weighted >= 70 ? 'text-[var(--pro-azure)]' : weighted >= 55 ? 'text-amber-600' : 'text-rose-600';
const arcColor = weighted >= 85 ? '#00E784' : weighted >= 70 ? '#00E784' : weighted >= 55 ? '#f59e0b' : '#ef4444';
const r = 36;
const circ = 2 * Math.PI * r;
return ( <div className="ovds-widget-card p-5 space-y-4"> <div className="flex items-center justify-between"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Audit Readiness Score</p> <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${ weighted >= 85 ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : weighted >= 70 ? 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' : weighted >= 55 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-rose-50 border-rose-200 text-rose-700' }`}>Grade {grade}</span> </div> <div className="flex items-center gap-5"> {/* Ring */} <div className="relative w-24 h-24 shrink-0"> <svg width="96" height="96" className="-rotate-90 absolute inset-0"> <circle cx="48" cy="48" r={r} fill="none" stroke="#f1f5f9" strokeWidth="8" /> <circle cx="48" cy="48" r={r} fill="none" stroke={arcColor} strokeWidth="8" strokeDasharray={`${(weighted / 100) * circ} ${circ}`} strokeLinecap="round" /> </svg> <div className="absolute inset-0 flex flex-col items-center justify-center"> <span className={`text-xl font-semibold ${gradeColor}`}>{weighted.toFixed(0)}</span> <span className="ovds-caption">/ 100</span> </div> </div> {/* Factors */} <div className="flex-1 space-y-2"> {factors.map(f => ( <div key={f.label}> <div className="flex justify-between text-[10px] mb-0.5"> <span className="text-slate-500 truncate flex-1 mr-2">{f.label}</span> <span className={`font-bold shrink-0 ${f.score >= 80 ? 'text-[var(--pro-azure)]' : f.score >= 50 ? 'text-amber-600' : 'text-rose-500'}`}>{f.score}/100</span> </div> <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"> <div className={`h-full rounded-full transition-all duration-700 ${f.score >= 80 ? 'bg-[var(--pro-azure-50)]0' : f.score >= 50 ? 'bg-amber-400' : 'bg-rose-400'}`} style={{ width: `${f.score}%` }} /> </div> </div> ))} </div> </div> {/* Action items */} {factors.filter(f => f.score < 80).length > 0 && ( <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-1.5"> <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Action Items</p> {factors.filter(f => f.score < 80).map(f => ( <div key={f.label} className="flex items-start gap-2 text-xs"> <div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" /> <span className="text-slate-600 dark:text-slate-300">{f.desc}</span> </div> ))} </div> )} </div> );}

// -- Audit Process Guide -------------------------------------------------------
const AuditProcessGuide: React.FC = () => { const [expanded, setExpanded] = useState<number | null>(null);
const steps = [ { num: 1, title: 'Initial Consultation', icon: <Users size={16} />, color: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300', desc: 'Select an experienced audit firm. Outline your business needs and the scope of the audit to ensure alignment on expectations.', tips: ['Define audit objectives clearly', 'Verify firm credentials and industry experience', 'Agree on confidentiality and data security protocols'] }, { num: 2, title: 'Data Collection & Planning', icon: <FileText size={16} />, color: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', desc: 'Auditors gather your financial data and review your systems. A plan is developed to ensure a smooth and thorough audit.', tips: ['Prepare all financial statements in advance', 'Ensure cloud software access is granted', 'Document internal controls and processes'] }, { num: 3, title: 'Fieldwork', icon: <CheckSquare size={16} />, color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', desc: 'Auditors conduct in-depth tests and interviews, reviewing documents and assessing the accuracy of your financial statements.', tips: ['Assign an internal liaison for auditor queries', 'Respond to information requests within 48 hours', 'Track all findings as they are raised'] }, { num: 4, title: 'Reporting', icon: <FileCheck size={16} />, color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', desc: 'Auditors provide a detailed report with findings and an independent opinion on your financial statements.', tips: ['Review the draft report before finalisation', 'Discuss all findings with the audit team', 'Prepare management responses for each finding'] }, { num: 5, title: 'Follow-up & Remediation', icon: <CheckCircle2 size={16} />, color: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', desc: 'Auditors offer recommendations to improve financial processes and controls. Track all open findings to closure.', tips: ['Assign owners to every open finding', 'Set 30-day remediation targets', 'Schedule a follow-up review within 90 days'] }, ];
return ( <div className="ovds-widget-card overflow-hidden"> <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Audit Outsourcing Process Guide</p> <p className="text-xs text-slate-500 mt-0.5">5-step framework for managing external audit engagements</p> </div> <div className="divide-y divide-slate-100 dark:divide-slate-700"> {steps.map(s => ( <div key={s.num}> <button onClick={() => setExpanded(expanded === s.num ? null : s.num)} className="w-full flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"> <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${s.color}`}>{s.icon}</span> <div className="flex-1 min-w-0"> <div className="flex items-center gap-2"> <span className="text-[10px] font-semibold text-slate-400">STEP {s.num}</span> <span className="text-sm font-bold text-slate-700 dark:text-white">{s.title}</span> </div> <p className="text-xs text-slate-500 truncate">{s.desc}</p> </div> {expanded === s.num ? <ChevronUp size={14} className="text-slate-400 shrink-0" /> : <ChevronDown size={14} className="text-slate-400 shrink-0" />} </button> {expanded === s.num && ( <div className="px-5 pb-4 pt-1 bg-slate-50/50 dark:bg-slate-700/20"> <div className="space-y-1.5 pl-10"> {s.tips.map((tip, i) => ( <div key={i} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
<CheckCircle2 size={12} className="text-[var(--pro-azure)] mt-0.5 shrink-0" /> {tip} </div> ))} </div> </div> )} </div> ))} </div> </div> );}

// -- Audit Benefits Panel ------------------------------------------------------
const AuditBenefitsPanel: React.FC = () => { const benefits = [ { icon: <DollarSign size={15} />, title: 'Cost Savings', desc: 'Eliminate in-house audit team costs — salaries, training, and infrastructure.', color: 'text-[var(--pro-azure)] bg-[var(--pro-azure-50)] dark:bg-green-900/20' }, { icon: <Award size={15} />, title: 'Access to Expertise', desc: 'Specialized industry knowledge and up-to-date regulatory compliance.', color: 'text-[var(--pro-azure)] bg-[var(--pro-azure-50)] dark:bg-green-900/20' }, { icon: <ShieldAlert size={15} />,title: 'Improved Compliance', desc: 'Objective review minimizes risk of penalties and identifies non-compliance early.', color: 'text-violet-600 bg-violet-50 dark:bg-violet-900/20' }, { icon: <Zap size={15} />, title: 'Efficiency Gains', desc: 'Faster audits free your internal team to focus on core business functions.', color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' }, { icon: <TrendingUp size={15} />, title: 'Scalability', desc: 'Audit services scale with your business without internal restructuring.', color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-900/20' }, ];
const challenges = [ { title: 'Communication Gaps', desc: 'Set clear expectations and maintain regular check-ins to avoid delays.' }, { title: 'Goal Misalignment', desc: 'Ensure your audit partner understands your business priorities.' }, { title: 'Resistance to Outsourcing', desc: 'Highlight cost savings and expertise to ease internal concerns.' }, { title: 'Firm Dependency', desc: 'Choose a firm with proven sector experience for consistent support.' }, ];
return ( <div className="space-y-4"> <div className="ovds-widget-card p-5 space-y-3"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Key Benefits of Outsourcing</p> <div className="ovds-grid-layout cols-3"> {benefits.map(b => ( <div key={b.title} className={`flex items-start gap-3 p-3 rounded-xl ${b.color}`}> <span className="shrink-0 mt-0.5">{b.icon}</span> <div> <div className="text-xs font-bold mb-0.5">{b.title}</div> <div className="text-[11px] opacity-80">{b.desc}</div> </div> </div> ))} </div> </div> <div className="ovds-widget-card p-5 space-y-3"> <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Common Challenges & How to Address Them</p> <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"> {challenges.map(c => ( <div key={c.title} className="flex items-start gap-2.5 p-3 bg-white dark:bg-slate-700/40 rounded-xl">
<AlertTriangle size={13} className="text-amber-500 mt-0.5 shrink-0" /> <div> <div className="text-xs font-bold text-slate-700 dark:text-white mb-0.5">{c.title}</div> <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.desc}</div> </div> </div> ))} </div> </div> <div className="bg-gradient-to-r from-[var(--pro-azure)]/5 to-violet-50/50 dark:from-[var(--pro-azure)]/10 dark:to-violet-900/10 border border-[var(--pro-azure-100)] dark:border-green-800 rounded-xl p-5"> <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Ethiopian Market Context</p> <div className="ovds-grid-layout cols-3 text-center"> {[ { value: '8.8%', label: 'Projected market growth 2025–2030', sub: 'Ethiopia MoF — Grand View Research' }, { value: '$18.6B', label: 'Global audit outsourcing market by 2033', sub: 'Data Horizon Research' }, { value: '500K+', label: 'Ethiopian businesses needing compliance', sub: 'Registered businesses' }, ].map(s => ( <div key={s.value} className="space-y-1"> <div className="text-2xl font-semibold text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]">{s.value}</div> <div className="text-xs font-semibold text-slate-700 dark:text-white">{s.label}</div> <div className="ovds-caption">{s.sub}</div> </div> ))} </div> </div> </div> );}

// -- Audit Risk Matrix ---------------------------------------------------------
interface AuditRiskMatrixProps { engagements: AuditEngagement[] };
function AuditRiskMatrix({ engagements }: AuditRiskMatrixProps) { const risks = [ { label: 'Financial Misstatement', likelihood: 'Medium', impact: 'High', mitigation: 'Substantive testing, analytical procedures, management representation letters' }, { label: 'Fraud & Irregularities', likelihood: 'Low', impact: 'Critical', mitigation: 'ISA 240 procedures, fraud risk assessment, whistleblower channels' }, { label: 'Going Concern', likelihood: 'Low', impact: 'High', mitigation: 'Cash flow analysis, covenant review, management plans assessment' }, { label: 'Related Party Transactions', likelihood: 'Medium', impact: 'Medium', mitigation: 'Disclosure review, arm\'s length verification, board approval checks' }, { label: 'IT & Cybersecurity', likelihood: 'High', impact: 'High', mitigation: 'IT general controls testing, penetration test review, data integrity checks' }, { label: 'Regulatory Non-Compliance', likelihood: 'Medium', impact: 'High', mitigation: 'VAT/BIT filing review, ERCA correspondence, legal counsel confirmation' }, { label: 'Auditor Independence', likelihood: 'Low', impact: 'Critical', mitigation: 'Independence declaration, rotation policy, non-audit services restriction' }, { label: 'Estimation Uncertainty', likelihood: 'High', impact: 'Medium', mitigation: 'Specialist engagement, sensitivity analysis, management bias assessment' }, ];
const LIKELIHOOD_CLR: Record<string, string> = { Low: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300', Medium: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', High: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' };
const IMPACT_CLR: Record<string, string> = { Medium: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', High: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', Critical: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' }; // Live risk from open critical findings 
const criticalCount = engagements.reduce((s, e) => s + (e._count?.findings ?? 0), 0);
return ( <div className="ovds-widget-card overflow-hidden"> <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between"> <div className="flex items-center gap-3">
<ShieldAlert size={16} className="text-rose-500" /> <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Audit Risk Matrix</p> </div> {criticalCount > 0 && ( <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"> {criticalCount} open finding(s) </span> )} </div> <div className="overflow-x-auto"> <table className="w-full text-xs ovds-table"> <thead> <tr className="bg-white dark:bg-slate-700/40 border-b border-slate-100 dark:border-slate-700"> <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Risk Area</th> <th className="text-center px-4 py-2.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Likelihood</th> <th className="text-center px-4 py-2.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Impact</th> <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Mitigation</th> </tr> </thead> <tbody className="divide-y divide-slate-50 dark:divide-slate-700/40"> {risks.map(r => ( <tr key={r.label} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/20 transition-colors"> <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-200">{r.label}</td> <td className="px-4 py-2.5 text-center"> <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${LIKELIHOOD_CLR[r.likelihood]}`}>{r.likelihood}</span> </td> <td className="px-4 py-2.5 text-center"> <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${IMPACT_CLR[r.impact]}`}>{r.impact}</span> </td> <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">{r.mitigation}</td> </tr> ))} </tbody> </table> </div> </div> );}

// -- Case Studies Panel --------------------------------------------------------
const CaseStudiesPanel: React.FC = () => { const [active, setActive] = useState<string | null>(null);
const cases = [ { id: 'enron', type: 'failure', title: 'Enron / Arthur Andersen (2001)', outcome: 'Collapse of both company and auditor', lesson: 'Auditor independence failure — Arthur Andersen provided both audit and consulting services, creating a conflict of interest. Led to the Sarbanes-Oxley Act (SOX) 2002.', impact: 'SOX mandated auditor independence, CEO/CFO certification of financials, and PCAOB creation.', color: 'border-rose-200 bg-rose-50 dark:bg-rose-900/10 dark:border-rose-800', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' }, { id: 'worldcom', type: 'failure', title: 'WorldCom / KPMG (2002)', outcome: 'USD 11B accounting fraud undetected', lesson: 'Auditors failed to detect capitalization of operating expenses. Highlighted need for professional skepticism and substantive testing of management estimates.', impact: 'Reinforced SOX requirements for internal control assessment (Section 404).', color: 'border-rose-200 bg-rose-50 dark:bg-rose-900/10 dark:border-rose-800', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' }, { id: 'wirecard', type: 'failure', title: 'Wirecard / EY (2020)', outcome: 'EUR 1.9B missing from balance sheet', lesson: 'EY failed to verify bank balances for 3 years. Demonstrated need for direct confirmation with third parties and skepticism of management-provided evidence.', impact: 'EU audit reform accelerated; mandatory firm rotation and joint audits discussed.', color: 'border-orange-200 bg-orange-50 dark:bg-orange-900/10 dark:border-orange-800', badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' }, { id: 'apple', type: 'success', title: 'Apple Inc. — Effective Audit Committee', outcome: 'Consistent unqualified opinions, strong governance', lesson: 'Apple\'s audit committee meets quarterly, reviews all related-party transactions, and maintains strict auditor independence policies. Demonstrates best-practice corporate governance.', impact: 'Model for audit committee effectiveness — independent members, financial expertise, regular private sessions with auditors.', color: 'border-[var(--pro-azure-100)] bg-[var(--pro-azure-50)] dark:bg-green-900/10 dark:border-green-800', badge: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300' }, { id: 'ethiopian', type: 'context', title: 'Ethiopian Context — ERCA Audit Requirements', outcome: 'Mandatory for companies > ETB 500K revenue', lesson: 'ERCA requires audited financial statements for BIT filing. Auditors must verify VAT returns match financial statements. Discrepancies trigger ERCA audit investigations.', impact: 'Companies with unaudited accounts face penalties and cannot access government contracts or bank financing.', color: 'border-[var(--pro-azure-100)] bg-[var(--pro-azure-50)] dark:bg-green-900/10 dark:border-green-800', badge: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/30 dark:text-green-300' }, ];
return ( <div className="ovds-widget-card overflow-hidden"> <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700"> <div className="flex items-center gap-3">
<FileText size={16} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" /> <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Case Studies — Auditor Impact on Corporate Governance</p> </div> <p className="ovds-caption mt-0.5 ml-7">Lessons from audit failures and successes · Source: PDF Research</p> </div> <div className="divide-y divide-slate-100 dark:divide-slate-700"> {cases.map(c => ( <div key={c.id} className={`border-l-4 ${c.color}`}> <button onClick={() => setActive(active === c.id ? null : c.id)} className="w-full flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50/50 dark:hover:bg-slate-700/20 transition-colors text-left"> <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${c.badge}`}> {c.type === 'failure' ? 'FAILURE' : c.type === 'success' ? 'SUCCESS' : 'CONTEXT'} </span> <div className="flex-1 min-w-0"> <div className="text-sm font-bold text-slate-700 dark:text-white">{c.title}</div> <div className="text-[10px] text-slate-400 truncate">{c.outcome}</div> </div> {active === c.id ? <ChevronUp size={14} className="text-slate-400 shrink-0" /> : <ChevronDown size={14} className="text-slate-400 shrink-0" />} </button> {active === c.id && ( <div className="px-5 pb-4 pt-1 space-y-2"> <div className="flex items-start gap-2 text-xs"> <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0 w-16">Lesson:</span> <span className="text-slate-500 dark:text-slate-400">{c.lesson}</span> </div> <div className="flex items-start gap-2 text-xs"> <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0 w-16">Impact:</span> <span className="text-slate-500 dark:text-slate-400">{c.impact}</span> </div> </div> )} </div> ))} </div> </div> );}

// -- External Auditor Framework (from PDF research) ---------------------------
const ExternalAuditorFramework: React.FC = () => { const [activeSection, setActiveSection] = useState<string | null>(null);
const sections = [ { id: 'legal', title: 'Legal Standards Governing External Auditors', icon: <ShieldAlert size={15} />, color: 'bg-[var(--pro-azure-50)] dark:bg-green-900/20 border-[var(--pro-azure-100)] dark:border-green-800', headerColor: 'text-[var(--pro-azure-dark)] dark:text-green-300', items: [ { label: 'PCAOB (Public Company Accounting Oversight Board)', desc: 'Sets auditing standards for public companies. Requires auditor independence, quality control, and inspection programs.' }, { label: 'IFRS / IAASB Standards', desc: 'International Standards on Auditing (ISAs) govern audit procedures globally. ISA 240 covers fraud detection; ISA 700 covers audit opinions.' }, { label: 'AICPA Standards (US)', desc: 'Generally Accepted Auditing Standards (GAAS) — fieldwork, reporting, and general standards for audit quality.' }, { label: 'FRC (UK Financial Reporting Council)', desc: 'Regulates auditors, accountants, and actuaries. Issues UK Corporate Governance Code requiring audit committee oversight.' }, { label: 'Ethiopian Context', desc: 'ERCA requires audited financial statements for companies above ETB 500K revenue. Proclamation No. 979/2016 mandates annual BIT filing with audited accounts.' }, ] }, { id: 'compliance', title: 'Compliance Responsibilities', icon: <CheckCircle2 size={15} />, color: 'bg-[var(--pro-azure-50)] dark:bg-green-900/20 border-[var(--pro-azure-100)] dark:border-green-800', headerColor: 'text-[var(--pro-azure-dark)] dark:text-green-300', items: [ { label: 'Financial Statement Audits', desc: 'Verify accuracy and transparency of financial statements. Auditors issue an opinion: unqualified, qualified, adverse, or disclaimer.' }, { label: 'Fraud Detection & Reporting', desc: 'Auditors must assess fraud risk (ISA 240). Material misstatements due to fraud must be reported to management and, where required, to regulators.' }, { label: 'Internal Control Evaluation', desc: 'Assess effectiveness of internal controls over financial reporting. Weaknesses must be communicated to the audit committee.' }, { label: 'Tax Compliance Verification', desc: 'Verify that tax obligations (VAT, BIT, WHT) are correctly calculated, recorded, and filed. Cross-reference VAT returns with financial statements.' }, { label: 'Regulatory Compliance Checks', desc: 'Ensure adherence to applicable laws — company law, sector regulations, anti-money laundering, and data protection requirements.' }, ] }, { id: 'transparency', title: 'Enhancing Transparency in Financial Reporting', icon: <FileText size={15} />, color: 'bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-800', headerColor: 'text-violet-700 dark:text-violet-300', items: [ { label: 'Independent Audit Opinion', desc: 'An unqualified opinion signals that financial statements present a true and fair view, building stakeholder trust and investor confidence.' }, { label: 'Audit Committee Oversight', desc: 'The audit committee (board sub-committee) oversees the external auditor relationship, reviews audit findings, and ensures auditor independence.' }, { label: 'Management Letter', desc: 'Auditors issue a management letter identifying control weaknesses and operational risks — a key governance tool beyond the formal audit report.' }, { label: 'Going Concern Assessment', desc: 'Auditors must evaluate whether the entity can continue operating for 12 months. A going concern doubt must be disclosed in the audit report.' }, { label: 'Related Party Disclosures', desc: 'Auditors verify that all related-party transactions are properly disclosed and conducted at arm\'s length to prevent conflicts of interest.' }, ] }, { id: 'ethics', title: 'Legal & Ethical Considerations', icon: <Award size={15} />, color: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800', headerColor: 'text-amber-700 dark:text-amber-300', items: [ { label: 'Auditor Independence', desc: 'Fundamental principle. Auditors must be independent in fact and appearance. Prohibited: financial interests, family relationships, non-audit services that impair independence.' }, { label: 'Professional Skepticism', desc: 'Auditors must maintain a questioning mind and critically assess audit evidence. Cannot simply accept management representations without corroboration.' }, { label: 'Legal Liability', desc: 'Auditors face civil liability for negligence (failure to detect material misstatements). Criminal liability possible for fraud or willful misconduct.' }, { label: 'Confidentiality', desc: 'Client information is confidential. Exceptions: legal obligation to report (e.g., money laundering), court orders, or professional body requirements.' }, { label: 'Rotation Requirements', desc: 'Many jurisdictions require mandatory audit firm rotation (e.g., every 10 years in EU) to preserve independence and prevent over-familiarity.' }, ] }, { id: 'challenges', title: 'Challenges Faced by External Auditors', icon: <AlertTriangle size={15} />, color: 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800', headerColor: 'text-rose-700 dark:text-rose-300', items: [ { label: 'Client Pressure & Intimidation', desc: 'Management may pressure auditors to issue favorable opinions. Auditors must resist and escalate to the audit committee if necessary.' }, { label: 'Complex Financial Instruments', desc: 'Derivatives, SPVs, and off-balance-sheet arrangements require specialized expertise. Auditors must engage valuation specialists when needed.' }, { label: 'Cross-Border & Group Audits', desc: 'Multinational audits require coordination across jurisdictions with different standards. Component auditors must be properly supervised.' }, { label: 'Technology & Cybersecurity', desc: 'Auditors must assess IT general controls and cybersecurity risks. Increasingly, AI and data analytics are used in audit procedures.' }, { label: 'Expectation Gap', desc: 'Public expects auditors to detect all fraud; auditors provide reasonable (not absolute) assurance. Closing this gap requires better communication.' }, ] }, { id: 'future', title: 'Future of External Auditing', icon: <TrendingUp size={15} />, color: 'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-800', headerColor: 'text-cyan-700 dark:text-cyan-300', items: [ { label: 'AI & Data Analytics', desc: 'Continuous auditing using AI can analyze 100% of transactions rather than samples. Anomaly detection improves fraud identification significantly.' }, { label: 'ESG & Sustainability Reporting', desc: 'Auditors increasingly assure ESG disclosures. ISSB standards (IFRS S1/S2) are creating a global baseline for sustainability audit.' }, { label: 'Real-Time Reporting', desc: 'Blockchain and distributed ledgers enable real-time transaction verification, potentially shifting auditing from periodic to continuous.' }, { label: 'Emerging Regulatory Standards', desc: 'EU Corporate Sustainability Reporting Directive (CSRD), SEC climate disclosure rules, and IESBA ethics code updates are reshaping audit scope.' }, { label: 'Audit Quality Indicators (AQIs)', desc: 'Regulators are developing AQIs to measure audit quality beyond pass/fail — including partner time, staff experience, and restatement rates.' }, ] }, ];
return ( <div className="ovds-widget-card overflow-hidden"> <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-r from-slate-50 to-transparent dark:from-slate-700/30"> <div className="flex items-center gap-3"> <div className="w-8 h-8 rounded-xl bg-[var(--pro-azure-50)] dark:bg-green-950/20 flex items-center justify-center">
<BookOpen size={15} className="text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]" /> </div> <div> <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">External Auditors in Corporate Governance</p> <p className="ovds-caption">Legal Standards, Compliance & Transparency — Research Framework</p> </div> </div> </div> <div className="divide-y divide-slate-100 dark:divide-slate-700"> {sections.map(s => ( <div key={s.id}> <button onClick={() => setActiveSection(activeSection === s.id ? null : s.id)} className="w-full flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors text-left"> <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${s.color} ${s.headerColor}`}>{s.icon}</span> <span className={`flex-1 text-sm font-bold ${s.headerColor}`}>{s.title}</span> <span className="text-[10px] text-slate-400 shrink-0">{s.items.length} items</span> {activeSection === s.id ? <ChevronUp size={14} className="text-slate-400 shrink-0" /> : <ChevronDown size={14} className="text-slate-400 shrink-0" />} </button> {activeSection === s.id && ( <div className={`px-5 pb-4 pt-1 ${s.color} border-t border-current/10`}> <div className="space-y-2.5 pl-10"> {s.items.map((item, i) => ( <div key={i} className="flex items-start gap-2.5"> <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${s.headerColor.replace('text-', 'bg-')}`} /> <div> <span className={`text-xs font-bold ${s.headerColor}`}>{item.label}: </span> <span className="text-xs text-slate-600 dark:text-slate-300">{item.desc}</span> </div> </div> ))} </div> </div> )} </div> ))} </div> <div className="px-5 py-3 bg-white dark:bg-slate-700/30 border-t border-slate-100 dark:border-slate-700 text-[10px] text-slate-400"> Source: "The Role of External Auditors in Corporate Governance: Legal Standards, Compliance, and Enhancing Transparency in Financial Reporting" · PCAOB · IFRS · AICPA · FRC </div> </div> );}

// -- Readiness Tab -------------------------------------------------------------
interface ReadinessTabProps {
  stats: Stats | null;
  engagements: AuditEngagement[];
  firms: AuditFirm[];
  loading: boolean;
}
export function ReadinessTab({ stats, engagements, firms, loading }: ReadinessTabProps) { if (loading) return <Skeleton.StatsRow count={4} />;
const openFindings = stats?.openFindings ?? 0;
const criticalFindings = stats?.criticalFindings ?? 0;
const completionRate = stats?.totalEngagements ? Math.round((stats.completed / stats.totalEngagements) * 100) : 0;
return ( <div className="space-y-4"> {/* Quick metrics */} <div className="ovds-grid-layout cols-4 gap-sm"> {[ { label: 'Completion Rate', value: `${completionRate}%`, color: completionRate >= 70 ? 'text-[var(--pro-azure)]' : 'text-amber-600', bg: 'bg-[var(--pro-azure-50)] dark:bg-green-900/20' }, { label: 'Open Findings', value: openFindings, color: openFindings === 0 ? 'text-[var(--pro-azure)]' : 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' }, { label: 'Critical Findings', value: criticalFindings, color: criticalFindings === 0 ? 'text-[var(--pro-azure)]' : 'text-rose-600', bg: 'bg-rose-50 dark:bg-rose-900/20' }, { label: 'Active Firms', value: firms.filter(f => f.status === 'ACTIVE').length, color: 'text-[var(--pro-azure)]', bg: 'bg-[var(--pro-azure-50)] dark:bg-green-900/20' }, ].map(m => ( <div key={m.label} className={`${m.bg} rounded-xl p-4 text-center border border-slate-100 dark:border-slate-700`}> <div className={`text-2xl font-semibold ${m.color}`}>{m.value}</div> <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-1">{m.label}</div> </div> ))} </div> <div className="ovds-grid-layout cols-2">
<AuditReadinessScore stats={stats} engagements={engagements} firms={firms} />
<AuditProcessGuide /> </div>
<AuditBenefitsPanel /> <div className="ovds-grid-layout cols-2">
<AuditRiskMatrix engagements={engagements} />
<CaseStudiesPanel /> </div>
<ExternalAuditorFramework /> </div> );}

// -- Main Component ------------------------------------------------------------

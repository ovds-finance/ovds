/* eslint-disable */
// Extracted from Developers.tsx — sub-components
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { AlertCircle, CheckCheck, CheckCircle, ChevronDown, ChevronRight, Copy, Info } from 'lucide-react';


const CodeBlock: React.FC<{ code: string; language?: string }> = ({ code, language = 'typescript' }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 my-3">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800 dark:bg-slate-900">
        <span className="text-xs text-slate-400 font-mono">{language}</span>
        <button onClick={handleCopy} className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors" aria-label="Copy code">
          {copied ? <CheckCheck size={13} className="text-[var(--pro-azure-light)]" /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="bg-slate-800 dark:bg-slate-900 text-slate-100 text-xs p-4 overflow-x-auto leading-relaxed font-mono whitespace-pre-wrap">{code}</pre>
    </div>
  );
};

const InfoBox: React.FC<{ type?: 'info' | 'warning' | 'success'; children: React.ReactNode }> = ({ type = 'info', children }) => {
  const styles = {
    info:    'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/20 dark:border-green-700 dark:text-[var(--pro-azure)] dark:text-green-300',
    warning: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-900/20 dark:border-amber-700 dark:text-amber-300',
    success: 'bg-[var(--pro-azure-50)] border-[var(--pro-azure-100)] text-[var(--pro-azure-dark)] dark:bg-green-900/20 dark:border-green-700 dark:text-[var(--pro-azure)] dark:text-green-300',
  };
  const icons = {
    info:    <Info size={15} className="shrink-0 mt-0.5" />,
    warning: <AlertCircle size={15} className="shrink-0 mt-0.5" />,
    success: <CheckCircle size={15} className="shrink-0 mt-0.5" />,
  };
  return (
    <div className={`flex gap-2 rounded-lg border p-3 text-sm my-3 ${styles[type]}`}>
      {icons[type]}
      <div>{children}</div>
    </div>
  );
};

const SectionHeading: React.FC<{ id: string; icon: React.ReactNode; title: string; color?: string }> = ({ id, icon, title, color = 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' }) => (
  <div id={id} className="flex items-center gap-2 mb-4 pt-2 scroll-mt-20">
    <span className={color}>{icon}</span>
    <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{title}</h2>
  </div>
);

const SubHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200 mt-5 mb-2">{children}</h3>
);

const Paragraph: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-3">{children}</p>
);

const Divider = () => <hr className="my-8 border-slate-200 dark:border-slate-700" />;

const Badge: React.FC<{ label: string; color?: string }> = ({ label, color = 'bg-[var(--pro-azure-50)] dark:bg-green-950/20 text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${color}`}>{label}</span>
);

// --- Collapsible section ------------------------------------------------------

const Collapsible: React.FC<{ title: string; children: React.ReactNode; defaultOpen?: boolean }> = ({ title, children, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-lg mb-3 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors text-left"
        aria-expanded={open}
      >
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{title}</span>
        {open ? <ChevronDown size={15} className="text-slate-500" /> : <ChevronRight size={15} className="text-slate-500" />}
      </button>
      {open && (
        <div className="px-4 py-3 bg-white dark:bg-slate-900 text-sm text-slate-600 dark:text-slate-400">
          {children}
        </div>
      )}
    </div>
  );
};

// --- Main page component ------------------------------------------------------

export { CodeBlock, InfoBox, SectionHeading, SubHeading, Paragraph, Divider, Badge, Collapsible };

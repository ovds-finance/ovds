/* eslint-disable */
// Extracted from Developers.tsx — constants
import React from 'react';
import {
  AlertCircle, Book, CheckCircle, Code, Cpu, Database, GitBranch, Globe,
  Layers, Lock, Package, Settings, Shield, Star, Terminal, Zap,
} from 'lucide-react';

interface DocSection {
  id: string;
  title: string;
  icon: React.ReactNode;
  color: string;
}

const DOC_SECTIONS: DocSection[] = [
  { id: 'readme',       title: 'Read Me',                icon: React.createElement(Book, { size: 15 }),     color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' },
  { id: 'hierarchy',    title: 'Understanding Hierarchy', icon: React.createElement(Layers, { size: 15 }),   color: 'text-violet-600' },
  { id: 'modules',      title: 'Modules',                icon: React.createElement(Package, { size: 15 }),  color: 'text-[var(--pro-azure)]' },
  { id: 'menu',         title: 'Menu & Navigation',      icon: React.createElement(Globe, { size: 15 }),    color: 'text-teal-600' },
  { id: 'settings',     title: 'Settings',               icon: React.createElement(Settings, { size: 15 }), color: 'text-amber-600' },
  { id: 'permissions',  title: 'Permissions & RBAC',     icon: React.createElement(Shield, { size: 15 }),   color: 'text-rose-600' },
  { id: 'bulk-actions', title: 'Bulk Actions',           icon: React.createElement(Zap, { size: 15 }),      color: 'text-orange-600' },
  { id: 'search',       title: 'Search String',          icon: React.createElement(Terminal, { size: 15 }), color: 'text-cyan-600' },
  { id: 'overriding',   title: 'Overriding Output',      icon: React.createElement(Code, { size: 15 }),     color: 'text-[var(--pro-azure)]' },
  { id: 'hooking',      title: 'Hooking Models',         icon: React.createElement(GitBranch, { size: 15 }),color: 'text-pink-600' },
  { id: 'api',          title: 'RESTful API',            icon: React.createElement(Database, { size: 15 }), color: 'text-sky-600' },
  { id: 'beyond-crud',  title: 'Beyond CRUD',            icon: React.createElement(Cpu, { size: 15 }),      color: 'text-lime-600' },
  { id: 'payment',      title: 'Payment Methods',        icon: React.createElement(Lock, { size: 15 }),     color: 'text-purple-600' },
  { id: 'versioning',   title: 'Version Compatibility',  icon: React.createElement(GitBranch, { size: 15 }),color: 'text-slate-600' },
  { id: 'become-dev',   title: 'Become a Developer',     icon: React.createElement(Star, { size: 15 }),     color: 'text-yellow-600' },
  { id: 'faq',          title: 'FAQ & Troubleshooting',  icon: React.createElement(AlertCircle, { size: 15 }), color: 'text-rose-500' },
  { id: 'testing',      title: 'Testing',                icon: React.createElement(CheckCircle, { size: 15 }), color: 'text-[var(--pro-azure)]' },
  { id: 'i18n',         title: 'Internationalization',   icon: React.createElement(Globe, { size: 15 }),       color: 'text-teal-500' },
  { id: 'platform',     title: 'Platform Reference',     icon: React.createElement(Layers, { size: 15 }),      color: 'text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)]' },
];

const METHOD_COLORS: Record<string, string> = {
  GET:    'bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] border border-[var(--pro-azure-100)]',
  POST:   'bg-[var(--pro-azure-50)] text-[var(--pro-azure)] dark:text-[var(--pro-azure-light)] border border-[var(--pro-azure-100)]',
  PATCH:  'bg-amber-50 text-amber-700 border border-amber-200',
  DELETE: 'bg-rose-50 text-rose-700 border border-rose-200',
  PUT:    'bg-purple-50 text-purple-700 border border-purple-200',
};

const versionRows = [
  { module: '1.3.6', ovdsReleased: '2.1.9',  userVersion: '2.1.9',  gets: '1.3.6' },
  { module: '1.3.7', ovdsReleased: '2.1.10', userVersion: '2.1.10', gets: '1.3.7' },
  { module: '—',     ovdsReleased: '2.1.11', userVersion: '2.1.11', gets: '1.3.7' },
  { module: '1.3.8', ovdsReleased: '2.1.12', userVersion: '2.1.12', gets: '1.3.8' },
  { module: '1.3.9', ovdsReleased: '2.1.13', userVersion: '2.1.12', gets: '1.3.8' },
];

const rbacRoles = [
  { role: 'SPURADMIN',  weight: 200, scope: 'Full system — bypasses all policies',         color: 'bg-rose-100 text-rose-700' },
  { role: 'SUPERADMIN', weight: 190, scope: 'Company super admin — full access',           color: 'bg-rose-100 text-rose-700' },
  { role: 'DEVELOPER',  weight: 150, scope: 'Full API + system, read-only audit',          color: 'bg-orange-100 text-orange-700' },
  { role: 'ADMIN',      weight: 100, scope: 'Full operations, read ovds/HR',            color: 'bg-violet-100 text-violet-700' },
  { role: 'OVDS',       weight: 60,  scope: 'Full OVDS, VAT, payroll approve',         color: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' },
  { role: 'ACCOUNTING', weight: 55,  scope: 'Bookkeeping, bank reconciliation, VAT calc',  color: 'bg-teal-100 text-teal-700' },
  { role: 'HR',         weight: 50,  scope: 'Full HRIS, payroll generate',                 color: 'bg-[var(--pro-azure-100)] text-[var(--pro-azure-dark)]' },
  { role: 'AUDITOR',    weight: 30,  scope: 'Read-only all domains + annotate audit logs', color: 'bg-slate-100 text-slate-700' },
  { role: 'EMPLOYEE',   weight: 10,  scope: 'Self-service: leaves, payslips, expenses',    color: 'bg-sky-100 text-sky-700' },
  { role: 'CRM',        weight: 25,  scope: 'Customer management, invoice read',           color: 'bg-pink-100 text-pink-700' },
];

const apiEndpoints = [
  { method: 'POST',  path: '/api/auth/login',        desc: 'JWT login (rate: 10/min)' },
  { method: 'POST',  path: '/api/auth/signup',       desc: 'Self-registration (rate: 5/min)' },
  { method: 'GET',   path: '/api/auth/me',           desc: 'Current user info' },
  { method: 'POST',  path: '/api/auth/logout',       desc: 'Logout + audit log' },
  { method: 'GET',   path: '/api/employees',         desc: 'List employees (paginated)' },
  { method: 'POST',  path: '/api/employees',         desc: 'Create employee' },
  { method: 'GET',   path: '/api/invoices',          desc: 'List invoices (paginated)' },
  { method: 'POST',  path: '/api/invoices',          desc: 'Create invoice' },
  { method: 'GET',   path: '/api/payroll',           desc: 'Payroll summaries' },
  { method: 'GET',   path: '/api/ovds/accounts',  desc: 'Chart of accounts' },
  { method: 'GET',   path: '/api/vat/dashboard',     desc: 'VAT dashboard KPIs' },
  { method: 'GET',   path: '/api/dashboard/stats',   desc: 'Dashboard stats' },
  { method: 'GET',   path: '/api/health/detailed',   desc: 'System health check' },
];

// --- Sub-components -----------------------------------------------------------

export { DOC_SECTIONS, METHOD_COLORS, versionRows, rbacRoles, apiEndpoints };

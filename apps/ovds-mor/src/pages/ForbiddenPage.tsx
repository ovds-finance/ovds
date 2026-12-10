import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

/** 403 — shown when the signed-in role lacks access to a MoR view. */
export function ForbiddenPage(): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <ShieldAlert className="w-10 h-10 text-amber-500" />
      <h1 className="text-lg font-bold text-slate-800">Access denied</h1>
      <p className="max-w-sm text-sm text-slate-500">
        Your account does not have permission to view this page. Contact the MoR
        workspace administrator if you believe this is a mistake.
      </p>
      <Link
        to="/"
        className="rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
      >
        Back to dashboard
      </Link>
    </div>
  );
}

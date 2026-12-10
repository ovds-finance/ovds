import React from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ComplianceSubmission {
  id: string;
  tenantId: string;
  taxpayerTin: string;
  period: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
}

async function fetchSubmissions(): Promise<ComplianceSubmission[]> {
  const { data } = await axios.get('/api/mor/compliance-review');
  return data;
}

/**
 * MoR compliance review — regulator queue of taxpayer submissions awaiting
 * verification / approval.
 */
export function ComplianceReviewPage(): React.ReactElement {
  const { data, isLoading, error } = useQuery({
    queryKey: ['mor-compliance-review'],
    queryFn: fetchSubmissions,
  });

  if (isLoading) return <div className="p-6">Loading compliance queue…</div>;
  if (error) return <div className="p-6 text-red-600">Failed to load the compliance queue.</div>;

  const submissions = data ?? [];
  const pending = submissions.filter((s) => s.status === 'PENDING').length;

  return (
    <div className="p-6">
      <header className="mb-6 flex items-center gap-3">
        <ShieldCheck className="w-6 h-6 text-blue-600" />
        <div>
          <h1 className="text-base font-bold text-slate-800">Compliance Review</h1>
          <p className="text-xs text-slate-500">
            {pending} submission{pending === 1 ? '' : 's'} awaiting verification
          </p>
        </div>
      </header>

      {submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          The review queue is empty.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">TIN</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-mono text-xs">{s.taxpayerTin}</td>
                  <td className="px-4 py-3">{s.period}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {new Date(s.submittedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {s.status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-600">
                        <AlertTriangle className="w-3 h-3" /> Pending
                      </span>
                    )}
                    {s.status === 'APPROVED' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-600">
                        <CheckCircle2 className="w-3 h-3" /> Approved
                      </span>
                    )}
                    {s.status === 'REJECTED' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600">
                        <AlertTriangle className="w-3 h-3" /> Rejected
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ValidatedField, ProgressWizard, FormDivider } from '@ovds/ui';
import type { ProgressWizardStep } from '@ovds/ui';

// ---------------------------------------------------------------------------
// VAT Declaration wizard — single-entry VAT form using real @ovds/ui components
// ---------------------------------------------------------------------------

const STEPS: ProgressWizardStep[] = [
  { id: 'business-info', title: 'Business Info',  description: 'TIN, period, jurisdiction' },
  { id: 'transactions',  title: 'Transactions',   description: 'Sales and purchase totals' },
  { id: 'review',        title: 'Review & File',  description: 'Confirm and submit declaration' },
];

type FieldState = { value: string; state: 'idle' | 'valid' | 'invalid' };

function mkField(value = ''): FieldState {
  return { value, state: 'idle' };
}

function validateRequired(v: string): 'valid' | 'invalid' | 'idle' {
  if (v.trim().length === 0) return 'idle';
  return v.trim().length > 1 ? 'valid' : 'invalid';
}

function VatDeclarationWizard() {
  const [step, setStep] = useState(0);
  const [tin, setTin] = useState(mkField());
  const [period, setPeriod] = useState(mkField());
  const [salesAmount, setSalesAmount] = useState(mkField());
  const [purchasesAmount, setPurchasesAmount] = useState(mkField());
  const [submitted, setSubmitted] = useState(false);

  const canNext0 = tin.state === 'valid' && period.state === 'valid';
  const canNext1 = salesAmount.state === 'valid' && purchasesAmount.state === 'valid';

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  if (submitted) {
    const netVat = Math.max(
      0,
      parseFloat(salesAmount.value || '0') * 0.15 -
        parseFloat(purchasesAmount.value || '0') * 0.15,
    ).toFixed(2);

    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-8 text-center">
        <p className="text-2xl font-bold text-green-700 mb-2">Declaration Submitted ✓</p>
        <p className="text-green-600">
          TIN <strong>{tin.value}</strong> — Period <strong>{period.value}</strong>
        </p>
        <p className="mt-4 text-sm text-green-500">
          Net VAT payable: <strong>{netVat} ETB</strong>
        </p>
        <button
          className="mt-6 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          onClick={() => {
            setSubmitted(false);
            setStep(0);
            setTin(mkField());
            setPeriod(mkField());
            setSalesAmount(mkField());
            setPurchasesAmount(mkField());
          }}
        >
          New Declaration
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ProgressWizard
        steps={STEPS}
        currentStep={step}
        onStepClick={(i: number) => { if (i < step) setStep(i); }}
        className="mb-8"
      />

      {step === 0 && (
        <div className="space-y-4">
          <ValidatedField
            label="Taxpayer Identification Number (TIN)"
            required
            state={tin.state}
            message={tin.state === 'invalid' ? 'TIN must be at least 2 characters' : undefined}
          >
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              placeholder="e.g. 1234567"
              value={tin.value}
              onChange={(e) =>
                setTin({ value: e.target.value, state: validateRequired(e.target.value) })
              }
            />
          </ValidatedField>

          <ValidatedField
            label="Declaration Period (YYYY-MM)"
            required
            state={period.state}
            message={period.state === 'invalid' ? 'Enter a valid period, e.g. 2026-11' : undefined}
          >
            <input
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              placeholder="2026-11"
              value={period.value}
              onChange={(e) =>
                setPeriod({ value: e.target.value, state: validateRequired(e.target.value) })
              }
            />
          </ValidatedField>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={!canNext0}
              onClick={() => setStep(1)}
              className="px-5 py-2 bg-green-600 text-white rounded-lg disabled:opacity-40 hover:bg-green-700 transition-colors text-sm font-medium"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <ValidatedField
            label="Total Taxable Sales (ETB)"
            required
            state={salesAmount.state}
            message={salesAmount.state === 'invalid' ? 'Enter a valid amount' : undefined}
          >
            <input
              type="number"
              min="0"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              placeholder="0.00"
              value={salesAmount.value}
              onChange={(e) =>
                setSalesAmount({ value: e.target.value, state: validateRequired(e.target.value) })
              }
            />
          </ValidatedField>

          <ValidatedField
            label="Total Taxable Purchases (ETB)"
            required
            state={purchasesAmount.state}
            message={purchasesAmount.state === 'invalid' ? 'Enter a valid amount' : undefined}
          >
            <input
              type="number"
              min="0"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              placeholder="0.00"
              value={purchasesAmount.value}
              onChange={(e) =>
                setPurchasesAmount({ value: e.target.value, state: validateRequired(e.target.value) })
              }
            />
          </ValidatedField>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="px-5 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={!canNext1}
              onClick={() => setStep(2)}
              className="px-5 py-2 bg-green-600 text-white rounded-lg disabled:opacity-40 hover:bg-green-700 transition-colors text-sm font-medium"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <FormDivider label="Declaration Summary" />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <dt className="text-gray-500">TIN</dt>
            <dd className="font-medium text-gray-900">{tin.value}</dd>
            <dt className="text-gray-500">Period</dt>
            <dd className="font-medium text-gray-900">{period.value}</dd>
            <dt className="text-gray-500">Output VAT (15%)</dt>
            <dd className="font-medium text-gray-900">
              {(parseFloat(salesAmount.value || '0') * 0.15).toFixed(2)} ETB
            </dd>
            <dt className="text-gray-500">Input VAT (15%)</dt>
            <dd className="font-medium text-gray-900">
              {(parseFloat(purchasesAmount.value || '0') * 0.15).toFixed(2)} ETB
            </dd>
            <dt className="text-gray-700 font-semibold">Net VAT Payable</dt>
            <dd className="font-bold text-green-700">
              {Math.max(
                0,
                parseFloat(salesAmount.value || '0') * 0.15 -
                  parseFloat(purchasesAmount.value || '0') * 0.15,
              ).toFixed(2)}{' '}
              ETB
            </dd>
          </dl>
          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-5 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              ← Back
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
            >
              Submit Declaration
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

// ---------------------------------------------------------------------------
// App shell — matches the portal's intended taxpayer self-service purpose
// ---------------------------------------------------------------------------

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto">
          <header className="mb-8 text-center">
            <div className="inline-block px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-semibold tracking-wide mb-3">
              OVDS Taxpayer Portal
            </div>
            <h1 className="text-3xl font-bold text-gray-900">VAT Declaration</h1>
            <p className="mt-2 text-gray-500 text-sm">
              File your monthly VAT return in three steps.
            </p>
          </header>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <Routes>
              <Route path="/" element={<VatDeclarationWizard />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      </div>
    </BrowserRouter>
  );
}

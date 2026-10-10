import { VatFormEngine, SchemaDrivenForm } from '@ovds/ui';

const jurisdictionRules = { countryCode: 'DE', standardRate: '19' };

const formSchema = [
  { id: 'assessableAmount', label: 'Assessable Amount (€)', type: 'number' as const, validation: { required: true } },
  { id: 'currency', label: 'Transaction Currency', type: 'select' as const, options: [
    { label: 'EUR (€)', value: 'EUR' },
    { label: 'USD ($)', value: 'USD' },
    { label: 'GBP (£)', value: 'GBP' }
  ]},
];

export default function App() {
  const handleCalculationUpdate = (vat: string) => {
    console.log('Real-time VAT calculation:', vat); // eslint-disable-line no-console
  };

  const handleFormSubmit = (data: { netAmountCents: string; vatAmountCents: string } | Record<string, string>) => {
    console.log('Form submitted to OVDS gateway:', data); // eslint-disable-line no-console
    alert(`Declaration committed: ${JSON.stringify(data)}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">OVDS Taxpayer Portal</h1>
          <p className="mt-2 text-gray-600">One-Stop VAT Declaration System</p>
        </header>

        <section className="mb-8">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Standard VAT Declaration</h2>
          <VatFormEngine
            jurisdictionRules={jurisdictionRules}
            onSubmit={handleFormSubmit}
          />
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Schema-Driven Dynamic Form</h2>
          <SchemaDrivenForm
            schema={formSchema}
            vatRate={jurisdictionRules.standardRate}
            onCalculationUpdate={handleCalculationUpdate}
            onSubmit={handleFormSubmit}
          />
        </section>
      </div>
    </div>
  );
}
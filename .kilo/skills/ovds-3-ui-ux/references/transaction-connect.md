# Transaction Connect & Split

## Concept

Two complementary operations that keep accounts receivable/payable balanced:

- **Connect** — manually link a bank transaction to one or more existing invoices or bills
- **Split** — divide a single transaction into multiple partial amounts, each matched to a different invoice

## When to Use
- A client makes a single bank payment covering multiple invoices → Connect all invoices to one transaction
- A client partially pays multiple invoices at different times → Split the transaction across invoices
- A supplier payment covers multiple bills → Connect all bills to the payment transaction

## Connect Flow

```
Transaction row → ⋯ menu → "Connect"
  → Modal opens with search for unmatched invoices/bills
  → User selects one or more
  → System records the link and marks invoices as (partially) paid
  → Transaction status: "Matched"
```

## Split Flow

```
Transaction row → ⋯ menu → "Split"
  → Modal shows the transaction amount
  → User adds split lines (amount + invoice reference)
  → Sum of split lines must equal transaction total
  → Each split line creates a separate payment record
  → Original transaction marked as "Reconciled"
```

## Data Model

```ts
interface TransactionLink {
  transactionId: string;
  documentId: string;       // invoice or bill ID
  documentType: 'invoice' | 'bill';
  amount: number;           // amount matched from this transaction
  currency: string;
  linkedAt: string;
  linkedBy: string;         // user ID
}
```

## API Endpoints

```
POST /transactions/:id/connect
Body: { documentIds: string[], amounts?: number[] }

POST /transactions/:id/split
Body: { splits: [{ documentId: string, amount: number }] }

DELETE /transactions/:id/connect/:documentId  → unlink
```

## OVDS Connect Modal (skeleton)

```tsx
const ConnectTransactionModal: React.FC<{
  transaction: Transaction;
  onClose: () => void;
}> = ({ transaction, onClose }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  return (
    <Modal title="Connect Transaction" onClose={onClose}>
      {/* Transaction summary */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl mb-4">
        <p className="text-sm font-bold text-slate-900 dark:text-white">{transaction.reference}</p>
        <p className="text-xs text-slate-500 mt-0.5">
          {transaction.currency} {transaction.amount.toLocaleString()} · {formatDate(transaction.date)}
        </p>
      </div>

      {/* Search unmatched documents */}
      <input
        type="search"
        placeholder="Search invoices or bills…"
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full px-3 py-2 border rounded-lg text-sm mb-3"
      />

      {/* Document list */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700">
        {unmatchedDocuments
          .filter(d => d.number.includes(search) || d.counterparty.includes(search))
          .map(doc => (
            <label key={doc.id} className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <input
                type="checkbox"
                checked={selected.includes(doc.id)}
                onChange={() => toggleSelected(doc.id)}
                className="rounded"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{doc.number}</p>
                <p className="text-xs text-slate-400">{doc.counterparty}</p>
              </div>
              <span className="text-sm font-mono text-slate-700 dark:text-slate-300">
                {doc.currency} {doc.balance.toLocaleString()}
              </span>
            </label>
          ))}
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-2 mt-4">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button
          disabled={selected.length === 0}
          onClick={() => connectDocuments(transaction.id, selected)}
          className="cta"
        >
          Connect {selected.length > 0 ? `(${selected.length})` : ''}
        </button>
      </div>
    </Modal>
  );
};
```

## Reconciliation Status Badges
| Status | Style |
|--------|-------|
| Unmatched | `bg-slate-100 text-slate-500` |
| Partial | `bg-amber-100 text-amber-700` |
| Matched | `bg-[var(--pro-azure-50)] text-[var(--pro-azure-text)]` |
| Reconciled | `bg-[var(--pro-azure-50)] text-[var(--pro-azure-text)]` + checkmark |

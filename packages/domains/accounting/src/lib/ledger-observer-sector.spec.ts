import { describe, it, expect, vi, beforeEach } from 'vitest';
import Decimal from 'decimal.js';
import { EventBus } from '@ovds/core';
import { LedgerObserver } from '@ovds/domains-accounting';
import { SectorRuleRegistry } from '@ovds/core';
import { createConstructionSectorModule, createCommercialSectorModule } from '@ovds/core';
import { INVOICE_EVENTS } from '@ovds/shared';

describe('LedgerObserver sector trigger passing', () => {
  const companyId = 'tenant-1';
  const reference = 'INV-001';

  function makePersistence(appliedRules: any[]) {
    const createdEntries: any[] = [];
    const accounts = new Map([
      ['1200', { id: 'acc-1200', code: '1200' }],
      ['4000', { id: 'acc-4000', code: '4000' }],
      ['2210', { id: 'acc-2210', code: '2210' }],
      ['1250', { id: 'acc-1250', code: '1250' }],
      ['4150', { id: 'acc-4150', code: '4150' }],
      ['4950', { id: 'acc-4950', code: '4950' }],
      ['1100', { id: 'acc-1100', code: '1100' }],
    ]);

    return {
      async findAccount(cid: string, code: string) {
        return accounts.get(code) ?? null;
      },
      async createJournalEntry(entry: any) {
        appliedRules.push(entry);
        return { id: 'je-1' };
      },
      async linkJournalToInvoice() {},
      warn: vi.fn(),
    };
  }

  beforeEach(() => {
    SectorRuleRegistry.getInstance();
  });

  it('passes REVENUE trigger on INVOICE_SENT', async () => {
    const applied: any[] = [];

    const persistence = makePersistence(applied);
    const observer = new LedgerObserver(EventBus.getInstance(), persistence);
    observer.register();

    const payload = {
      invoice: {
        companyId,
        invoiceNumber: reference,
        date: new Date('2026-01-15'),
        totalAmount: 115,
        subtotal: 100,
        vatAmount: 15,
        drrfAmount: 0,
        customerName: 'Test Customer',
      },
    };

    await EventBus.getInstance().dispatch({
      name: INVOICE_EVENTS.SENT,
      payload,
      timestamp: new Date(),
      source: 'test',
    });

    await new Promise((r) => setTimeout(r, 50));

    expect(applied.length).toBe(1);
    const entry = applied[0];
    expect(entry.trigger).toBe('REVENUE');
    const codes = entry.lines.map((l: any) => l.accountId);
    // Base lines: AR (1200), Revenue (4000), VAT (2210)
    expect(codes).toContain('acc-1200');
    expect(codes).toContain('acc-4000');
    expect(codes).toContain('acc-2210');
    // Balanced
    const debits = entry.lines.filter((l: any) => l.debit > 0).reduce((s: number, l: any) => s + l.debit, 0);
    const credits = entry.lines.filter((l: any) => l.credit > 0).reduce((s: number, l: any) => s + l.credit, 0);
    expect(debits).toBe(credits);
  });

  it('passes PAYMENT trigger on PAYMENT_RECEIVED', async () => {
    const applied: any[] = [];

    const persistence = makePersistence(applied);
    const observer = new LedgerObserver(EventBus.getInstance(), persistence);
    observer.register();

    const payload = {
      invoice: {
        companyId,
        invoiceNumber: reference,
        date: new Date(),
        totalAmount: 100,
        subtotal: 100,
        vatAmount: 0,
        drrfAmount: 0,
        customerName: 'Test',
      },
      payment: {
        reference: reference,
        paidAt: new Date(),
        baseAmount: 10,
      },
    };

    await EventBus.getInstance().dispatch({
      name: INVOICE_EVENTS.PAYMENT_RECEIVED,
      payload,
      timestamp: new Date(),
      source: 'test',
    });

    await new Promise((r) => setTimeout(r, 50));

    expect(applied.length).toBe(1);
    const entry = applied[0];
    expect(entry.trigger).toBe('PAYMENT');
    const codes = entry.lines.map((l: any) => l.accountId);
    // Base: Cash (1100), AR (1200)
    expect(codes).toContain('acc-1100');
    expect(codes).toContain('acc-1200');
    const debits = entry.lines.filter((l: any) => l.debit > 0).reduce((s: number, l: any) => s + l.debit, 0);
    const credits = entry.lines.filter((l: any) => l.credit > 0).reduce((s: number, l: any) => s + l.credit, 0);
    expect(debits).toBe(credits);
  });

  it('passes REVERSAL trigger on INVOICE_VOIDED', async () => {
    const applied: any[] = [];

    const persistence = makePersistence(applied);
    const observer = new LedgerObserver(EventBus.getInstance(), persistence);
    observer.register();

    const payload = {
      invoice: {
        companyId,
        invoiceNumber: reference,
        date: new Date(),
        totalAmount: 100,
        subtotal: 100,
        vatAmount: 0,
        drrfAmount: 0,
        customerName: 'Test',
      },
    };

    await EventBus.getInstance().dispatch({
      name: INVOICE_EVENTS.VOIDED,
      payload,
      timestamp: new Date(),
      source: 'test',
    });

    await new Promise((r) => setTimeout(r, 50));

    expect(applied.length).toBe(1);
    const entry = applied[0];
    expect(entry.trigger).toBe('REVERSAL');
    const codes = entry.lines.map((l: any) => l.accountId);
    // Base: Revenue (4000), AR (1200)
    expect(codes).toContain('acc-4000');
    expect(codes).toContain('acc-1200');
    const debits = entry.lines.filter((l: any) => l.debit > 0).reduce((s: number, l: any) => s + l.debit, 0);
    const credits = entry.lines.filter((l: any) => l.credit > 0).reduce((s: number, l: any) => s + l.credit, 0);
    expect(debits).toBe(credits);
  });

  it('works when company has no sector registered', async () => {
    const applied: any[] = [];

    const persistence = makePersistence(applied);
    const observer = new LedgerObserver(EventBus.getInstance(), persistence);
    observer.register();

    // Payload with unknown companyId (no sector)
    const payload = {
      invoice: {
        companyId: 'unknown-tenant',
        invoiceNumber: 'INV-999',
        date: new Date(),
        totalAmount: 100,
        subtotal: 100,
        vatAmount: 0,
        drrfAmount: 0,
        customerName: 'Test',
      },
    };

    await EventBus.getInstance().dispatch({
      name: INVOICE_EVENTS.SENT,
      payload,
      timestamp: new Date(),
      source: 'test',
    });

    await new Promise((r) => setTimeout(r, 50));

    expect(applied.length).toBe(1);
    const entry = applied[0];
    expect(entry.trigger).toBe('REVENUE');
    // Only base lines: AR, Revenue (no VAT since 0)
    expect(entry.lines.length).toBe(2);
  });
});
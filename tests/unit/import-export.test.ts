import { describe, expect, it } from 'vitest';
import { createEmptyVault } from '../../src/core/defaults';
import { exportTransactionsToCsv, parseCsvTransactions } from '../../src/core/importExport';
import { toMinorUnits } from '../../src/core/money';

describe('CSV import and export', () => {
  it('round-trips transactions including commas and tags safely', () => {
    const vault = createEmptyVault('Test', 'INR');
    vault.transactions.push({
      id: 'tx_1',
      type: 'expense',
      amountPaise: toMinorUnits('450.50'),
      currency: 'INR',
      categoryId: 'cat_exp_food',
      accountId: 'acc_cash',
      date: '2026-12-10',
      time: '13:15',
      description: 'Lunch, Cafe',
      notes: 'With team',
      tags: ['work', 'food'],
      createdAt: '2026-12-10'
    });

    const csv = exportTransactionsToCsv(vault);
    const parsed = parseCsvTransactions(csv, vault);
    expect(parsed.skippedCount).toBe(0);
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.transactions[0].amountPaise).toBe(45050);
    expect(parsed.transactions[0].description).toBe('Lunch, Cafe');
    expect(parsed.transactions[0].tags).toEqual(['work', 'food']);
  });

  it('rejects malformed CSV missing required columns', () => {
    const vault = createEmptyVault('Test', 'INR');
    expect(() => parseCsvTransactions('Name,Note\nFoo,Bar', vault)).toThrow();
  });

  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    const vault = createEmptyVault('Test', 'INR');
    vault.transactions.push({
      id: 'tx_inj',
      type: 'expense',
      amountPaise: toMinorUnits('100'),
      currency: 'INR',
      categoryId: 'cat_exp_food',
      accountId: 'acc_cash',
      date: '2026-12-10',
      time: '12:00',
      description: '=CMD|calc',
      notes: '@SUM(1+1)',
      tags: ['+evil'],
      createdAt: '2026-12-10'
    });
    const csv = exportTransactionsToCsv(vault);
    expect(csv).toContain("'=CMD|calc");
    expect(csv).toContain("'@SUM(1+1)");
    expect(csv).toContain("'+evil");
  });
});

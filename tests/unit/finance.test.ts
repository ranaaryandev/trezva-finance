import { describe, expect, it } from 'vitest';
import { advanceDueDate, getLocalDateStr } from '../../src/core/dates';
import { createEmptyVault, generateId } from '../../src/core/defaults';
import {
  computeAccountBalances,
  computeBudgetStatuses,
  computeGoalProgress,
  computeNetWorth,
  computePeopleSummaries,
  computePeriodSummary,
  computeTotalVerifiedBalanceBase
} from '../../src/core/finance';
import { formatMoney, toMinorUnits } from '../../src/core/money';

describe('Monetary arithmetic & financial calculations', () => {
  it('avoids floating-point precision drift using integer minor units', () => {
    const a = toMinorUnits('0.1');
    const b = toMinorUnits('0.2');
    expect(a + b).toBe(30);
    expect(toMinorUnits('19.99')).toBe(1999);
    expect(formatMoney(12500050, 'INR', { currencyDecimals: 'auto' })).toBe('₹1,25,000.50');
  });

  it('handles transfers between accounts without double-counting income or expenses', () => {
    const vault = createEmptyVault('Test', 'INR');
    vault.accounts[0].initialBalancePaise = toMinorUnits(1000); // Cash
    vault.accounts[1].initialBalancePaise = toMinorUnits(5000); // Bank

    vault.transfers.push({
      id: generateId('tr'),
      fromAccountId: vault.accounts[1].id,
      toAccountId: vault.accounts[0].id,
      amountPaise: toMinorUnits(1500),
      date: '2026-12-10',
      notes: 'ATM',
      createdAt: '2026-12-10'
    });

    const balances = computeAccountBalances(vault);
    expect(balances.get(vault.accounts[0].id)).toBe(toMinorUnits(2500));
    expect(balances.get(vault.accounts[1].id)).toBe(toMinorUnits(3500));
    expect(computeTotalVerifiedBalanceBase(vault)).toBe(toMinorUnits(6000));

    const period = computePeriodSummary(vault, { start: '2026-12-01', end: '2026-12-31' });
    expect(period.incomePaise).toBe(0);
    expect(period.expensePaise).toBe(0);
  });

  it('computes budget tiers accurately at 75%, 90%, and 100%+', () => {
    const vault = createEmptyVault('Test', 'INR');
    vault.budgets.push(
      { id: 'b1', categoryId: '__ALL__', month: '2026-12', limitPaise: toMinorUnits(1000) },
      { id: 'b2', categoryId: 'cat_exp_food', month: '2026-12', limitPaise: toMinorUnits(1000) }
    );
    vault.transactions.push({
      id: 't1',
      type: 'expense',
      amountPaise: toMinorUnits(750),
      currency: 'INR',
      categoryId: 'cat_exp_food',
      accountId: 'acc_cash',
      date: '2026-12-05',
      time: '12:00',
      description: 'Lunch',
      notes: '',
      tags: [],
      createdAt: '2026-12-05'
    });

    let statuses = computeBudgetStatuses(vault, '2026-12');
    expect(statuses[0].tier).toBe('warn75');

    vault.transactions.push({
      id: 't2',
      type: 'expense',
      amountPaise: toMinorUnits(150),
      currency: 'INR',
      categoryId: 'cat_exp_food',
      accountId: 'acc_cash',
      date: '2026-12-06',
      time: '12:00',
      description: 'Dinner',
      notes: '',
      tags: [],
      createdAt: '2026-12-06'
    });
    statuses = computeBudgetStatuses(vault, '2026-12');
    expect(statuses[0].tier).toBe('warn90');

    vault.transactions.push({
      id: 't3',
      type: 'expense',
      amountPaise: toMinorUnits(150),
      currency: 'INR',
      categoryId: 'cat_exp_food',
      accountId: 'acc_cash',
      date: '2026-12-07',
      time: '12:00',
      description: 'Snacks',
      notes: '',
      tags: [],
      createdAt: '2026-12-07'
    });
    statuses = computeBudgetStatuses(vault, '2026-12');
    expect(statuses[0].tier).toBe('over100');
  });

  it('excludes pocket money from people debt while updating cash balances', () => {
    const vault = createEmptyVault('Test', 'INR');
    vault.people.push(
      { id: 'p1', who: 'Rahul', dir: 'lent', amountPaise: toMinorUnits(500), accountId: 'acc_cash', note: '', date: '2026-12-01' },
      { id: 'p2', who: 'Mom', dir: 'pocket_money', amountPaise: toMinorUnits(2000), accountId: 'acc_cash', note: '', date: '2026-12-02' }
    );
    const summaries = computePeopleSummaries(vault.people);
    expect(summaries.find((p) => p.name === 'Rahul')?.balancePaise).toBe(toMinorUnits(500));
    expect(summaries.find((p) => p.name === 'Mom')?.balancePaise).toBe(0);
    expect(computeTotalVerifiedBalanceBase(vault)).toBe(toMinorUnits(1500));
  });

  it('calculates savings goal progress and net worth separation accurately', () => {
    const today = getLocalDateStr();
    const prog = computeGoalProgress(
      {
        id: 'g1',
        name: 'Laptop',
        targetPaise: toMinorUnits(100000),
        savedPaise: toMinorUnits(25000),
        targetDate: '2027-06-12',
        accountId: 'acc_bank',
        contributions: [],
        createdAt: today
      },
      '2026-12-12'
    );
    expect(prog.pct).toBe(25);
    expect(prog.remainingPaise).toBe(toMinorUnits(75000));
    expect(prog.requiredPerMonthPaise).toBeGreaterThan(0);

    const vault = createEmptyVault('Test', 'INR');
    vault.accounts[0].initialBalancePaise = toMinorUnits(10000);
    vault.netWorthItems.push(
      { id: 'n1', name: 'Gold', kind: 'asset', category: 'Assets', valuePaise: toMinorUnits(50000), notes: '', updatedAt: today },
      { id: 'n2', name: 'Loan', kind: 'liability', category: 'Debt', valuePaise: toMinorUnits(20000), notes: '', updatedAt: today }
    );
    const nw = computeNetWorth(vault);
    expect(nw.verifiedCashAndBankPaise).toBe(toMinorUnits(10000));
    expect(nw.estimatedNetWorthPaise).toBe(toMinorUnits(40000));
  });

  it('handles leap-year and month-end clamping for recurring due dates', () => {
    expect(advanceDueDate('2024-01-31', 'monthly')).toBe('2024-02-29');
    expect(advanceDueDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceDueDate('2024-02-29', 'yearly')).toBe('2025-02-28');
  });
});

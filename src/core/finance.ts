import {
  addDays,
  daysBetween,
  getLastNMonths,
  getLocalDateStr,
  getLocalMonthStr,
  getMonthRange,
  getPrevMonthStr,
  getWeekRange
} from './dates';
import { convertMinorUnits, formatMoney } from './money';
import type {
  Account,
  Budget,
  Category,
  PersonEntry,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TrezvaVault
} from './types';

export type DateFilterPreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'all_time'
  | 'custom';

export interface DateRange {
  start: string;
  end: string;
}

export function resolveDateRange(
  preset: DateFilterPreset,
  customStart?: string,
  customEnd?: string,
  todayStr: string = getLocalDateStr()
): DateRange {
  const thisMonth = todayStr.slice(0, 7);
  switch (preset) {
    case 'today':
      return { start: todayStr, end: todayStr };
    case 'this_week':
      return getWeekRange(todayStr);
    case 'this_month': {
      const r = getMonthRange(thisMonth);
      return { start: r.start, end: r.end };
    }
    case 'last_month': {
      const prev = getPrevMonthStr(thisMonth);
      const r = getMonthRange(prev);
      return { start: r.start, end: r.end };
    }
    case 'this_year': {
      const y = todayStr.slice(0, 4);
      return { start: `${y}-01-01`, end: `${y}-12-31` };
    }
    case 'custom':
      return {
        start: customStart || '1970-01-01',
        end: customEnd || '2100-12-31'
      };
    case 'all_time':
    default:
      return { start: '1970-01-01', end: '2100-12-31' };
  }
}

export function getTxAmountInBase(tx: Transaction, vault: TrezvaVault): number {
  return convertMinorUnits(
    tx.amountPaise,
    tx.currency,
    vault.profile.currency,
    vault.settings.exchangeRatesToInr
  );
}

/**
 * Computes each account's verified balance in the account's native currency (minor units),
 * accurately applying initialBalance + transactions + transfers + people cash + cigarettes + adjustment.
 * Transfers between accounts strictly move balances without counting as income or expense.
 */
export function computeAccountBalances(vault: TrezvaVault): Map<string, number> {
  const balances = new Map<string, number>();
  const accountMap = new Map<string, Account>();

  for (const acc of vault.accounts) {
    accountMap.set(acc.id, acc);
    balances.set(acc.id, acc.initialBalancePaise + acc.adjustmentPaise);
  }

  for (const tx of vault.transactions) {
    const acc = accountMap.get(tx.accountId);
    if (!acc) continue;
    const amtInAcc = convertMinorUnits(
      tx.amountPaise,
      tx.currency,
      acc.currency,
      vault.settings.exchangeRatesToInr
    );
    const prev = balances.get(acc.id) ?? 0;
    balances.set(acc.id, tx.type === 'income' ? prev + amtInAcc : prev - amtInAcc);
  }

  for (const tr of vault.transfers) {
    const fromAcc = accountMap.get(tr.fromAccountId);
    const toAcc = accountMap.get(tr.toAccountId);
    if (!fromAcc || !toAcc) continue;
    balances.set(fromAcc.id, (balances.get(fromAcc.id) ?? 0) - tr.amountPaise);
    const convertedTo = convertMinorUnits(
      tr.amountPaise,
      fromAcc.currency,
      toAcc.currency,
      vault.settings.exchangeRatesToInr
    );
    balances.set(toAcc.id, (balances.get(toAcc.id) ?? 0) + convertedTo);
  }

  for (const p of vault.people) {
    const acc = accountMap.get(p.accountId);
    if (!acc) continue;
    const prev = balances.get(acc.id) ?? 0;
    if (p.dir === 'lent') balances.set(acc.id, prev - p.amountPaise);
    else if (p.dir === 'borrowed' || p.dir === 'pocket_money') balances.set(acc.id, prev + p.amountPaise);
  }

  for (const c of vault.cigarettes) {
    const acc = accountMap.get(c.accountId);
    if (!acc) continue;
    balances.set(acc.id, (balances.get(acc.id) ?? 0) - c.costPaise);
  }

  return balances;
}

export function computeTotalVerifiedBalanceBase(vault: TrezvaVault): number {
  const map = computeAccountBalances(vault);
  let total = 0;
  for (const acc of vault.accounts) {
    const bal = map.get(acc.id) ?? 0;
    total += convertMinorUnits(
      bal,
      acc.currency,
      vault.profile.currency,
      vault.settings.exchangeRatesToInr
    );
  }
  return total;
}

export interface PeriodSummary {
  incomePaise: number;
  expensePaise: number;
  cigarettePaise: number;
  totalOutflowPaise: number;
  savingsPaise: number;
  savingsRatePct: number;
  expenseByCategory: Array<{ category: Category; amountPaise: number; pct: number }>;
  incomeByCategory: Array<{ category: Category; amountPaise: number; pct: number }>;
}

export function computePeriodSummary(vault: TrezvaVault, range: DateRange): PeriodSummary {
  let incomePaise = 0;
  let expensePaise = 0;
  let cigarettePaise = 0;
  const expMap = new Map<string, number>();
  const incMap = new Map<string, number>();
  const catMap = new Map(vault.categories.map((c) => [c.id, c]));

  for (const tx of vault.transactions) {
    if (tx.date < range.start || tx.date > range.end) continue;
    const amt = getTxAmountInBase(tx, vault);
    if (tx.type === 'income') {
      incomePaise += amt;
      incMap.set(tx.categoryId, (incMap.get(tx.categoryId) ?? 0) + amt);
    } else {
      expensePaise += amt;
      expMap.set(tx.categoryId, (expMap.get(tx.categoryId) ?? 0) + amt);
    }
  }

  for (const c of vault.cigarettes) {
    if (c.date < range.start || c.date > range.end) continue;
    cigarettePaise += c.costPaise;
  }

  const totalOutflowPaise = expensePaise + cigarettePaise;
  const savingsPaise = incomePaise - totalOutflowPaise;
  const savingsRatePct = incomePaise > 0 ? Math.round((savingsPaise / incomePaise) * 100) : 0;

  const mapToSorted = (m: Map<string, number>, total: number) =>
    Array.from(m.entries())
      .map(([catId, amountPaise]) => {
        const category = catMap.get(catId) ?? {
          id: catId,
          name: 'Other',
          kind: 'expense' as const,
          icon: 'tag',
          color: '#64748B',
          isDefault: false
        };
        return {
          category,
          amountPaise,
          pct: total > 0 ? Math.round((amountPaise / total) * 100) : 0
        };
      })
      .sort((a, b) => b.amountPaise - a.amountPaise);

  return {
    incomePaise,
    expensePaise,
    cigarettePaise,
    totalOutflowPaise,
    savingsPaise,
    savingsRatePct,
    expenseByCategory: mapToSorted(expMap, expensePaise),
    incomeByCategory: mapToSorted(incMap, incomePaise)
  };
}

export interface BudgetStatus {
  budget: Budget;
  label: string;
  color: string;
  spentPaise: number;
  remainingPaise: number;
  pct: number;
  tier: 'ok' | 'warn75' | 'warn90' | 'over100';
  warningLabel: string;
}

export function computeBudgetStatuses(
  vault: TrezvaVault,
  monthStr: string = getLocalMonthStr()
): BudgetStatus[] {
  const range = getMonthRange(monthStr);
  const catMap = new Map(vault.categories.map((c) => [c.id, c]));
  const catSpent = new Map<string, number>();
  let totalSpent = 0;

  for (const tx of vault.transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.date < range.start || tx.date > range.end) continue;
    const amt = getTxAmountInBase(tx, vault);
    totalSpent += amt;
    catSpent.set(tx.categoryId, (catSpent.get(tx.categoryId) ?? 0) + amt);
  }

  return vault.budgets
    .filter((b) => b.month === monthStr)
    .map((b) => {
      const isAll = b.categoryId === '__ALL__';
      const cat = catMap.get(b.categoryId);
      const spentPaise = isAll ? totalSpent : (catSpent.get(b.categoryId) ?? 0);
      const remainingPaise = b.limitPaise - spentPaise;
      const pct = b.limitPaise > 0 ? Math.round((spentPaise / b.limitPaise) * 100) : 0;

      let tier: BudgetStatus['tier'] = 'ok';
      let warningLabel = '';
      if (pct >= 100) {
        tier = 'over100';
        warningLabel = pct === 100 ? '100% reached' : 'Over budget';
      } else if (pct >= 90) {
        tier = 'warn90';
        warningLabel = '90%+ used';
      } else if (pct >= 75) {
        tier = 'warn75';
        warningLabel = '75%+ used';
      }

      return {
        budget: b,
        label: isAll ? 'Overall Monthly Budget' : (cat?.name || 'Category'),
        color: isAll ? '#F2A33A' : (cat?.color || '#64748B'),
        spentPaise,
        remainingPaise,
        pct,
        tier,
        warningLabel
      };
    })
    .sort((a, b) =>
      a.budget.categoryId === '__ALL__' ? -1 : b.budget.categoryId === '__ALL__' ? 1 : b.pct - a.pct
    );
}

/**
 * Suggested daily spending allowance based on remaining overall budget (or remaining monthly income if no overall budget)
 * divided by remaining days in the current month.
 */
export function computeDailyAllowance(
  vault: TrezvaVault,
  todayStr: string = getLocalDateStr()
): { available: boolean; perDayPaise: number; daysLeft: number; basisLabel: string } {
  const monthStr = todayStr.slice(0, 7);
  const range = getMonthRange(monthStr);
  const dayOfMonth = Number(todayStr.slice(8, 10));
  const daysLeft = Math.max(1, range.daysInMonth - dayOfMonth + 1);
  const statuses = computeBudgetStatuses(vault, monthStr);
  const overall = statuses.find((s) => s.budget.categoryId === '__ALL__');

  if (overall) {
    return {
      available: true,
      perDayPaise: Math.max(0, Math.floor(overall.remainingPaise / daysLeft)),
      daysLeft,
      basisLabel: 'Based on remaining overall monthly budget'
    };
  }
  return {
    available: false,
    perDayPaise: 0,
    daysLeft,
    basisLabel: 'Set an overall monthly budget to unlock daily allowance'
  };
}

export interface PersonSummary {
  key: string;
  name: string;
  spentOnThemPaise: number;
  theySpentOnMePaise: number;
  lentPaise: number;
  borrowedPaise: number;
  pocketMoneyPaise: number;
  givenTotalPaise: number;
  receivedTotalPaise: number;
  balancePaise: number;
  entries: PersonEntry[];
}

export function computePeopleSummaries(entries: PersonEntry[]): PersonSummary[] {
  const map = new Map<string, PersonSummary>();
  for (const e of entries) {
    const key = e.who.trim().toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: e.who.trim(),
        spentOnThemPaise: 0,
        theySpentOnMePaise: 0,
        lentPaise: 0,
        borrowedPaise: 0,
        pocketMoneyPaise: 0,
        givenTotalPaise: 0,
        receivedTotalPaise: 0,
        balancePaise: 0,
        entries: []
      });
    }
    const rec = map.get(key)!;
    rec.entries.push(e);
    if (e.dir === 'spent_on_them') rec.spentOnThemPaise += e.amountPaise;
    else if (e.dir === 'they_spent_on_me') rec.theySpentOnMePaise += e.amountPaise;
    else if (e.dir === 'lent') rec.lentPaise += e.amountPaise;
    else if (e.dir === 'borrowed') rec.borrowedPaise += e.amountPaise;
    else if (e.dir === 'pocket_money') rec.pocketMoneyPaise += e.amountPaise;
  }

  return Array.from(map.values())
    .map((rec) => {
      rec.givenTotalPaise = rec.spentOnThemPaise + rec.lentPaise;
      rec.receivedTotalPaise = rec.theySpentOnMePaise + rec.borrowedPaise;
      rec.balancePaise = rec.givenTotalPaise - rec.receivedTotalPaise;
      rec.entries.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
      return rec;
    })
    .sort((a, b) => Math.abs(b.balancePaise) - Math.abs(a.balancePaise) || a.name.localeCompare(b.name));
}

export function computeGoalProgress(goal: SavingsGoal, todayStr: string = getLocalDateStr()) {
  const remainingPaise = Math.max(0, goal.targetPaise - goal.savedPaise);
  const pct = goal.targetPaise > 0 ? Math.min(100, Math.round((goal.savedPaise / goal.targetPaise) * 100)) : 0;
  const daysRemaining = Math.max(1, daysBetween(todayStr, goal.targetDate));
  const monthsRemaining = Math.max(1, Math.ceil(daysRemaining / 30));
  const requiredPerDayPaise = remainingPaise > 0 ? Math.ceil(remainingPaise / daysRemaining) : 0;
  const requiredPerMonthPaise = remainingPaise > 0 ? Math.ceil(remainingPaise / monthsRemaining) : 0;

  return {
    remainingPaise,
    pct,
    daysRemaining,
    requiredPerDayPaise,
    requiredPerMonthPaise,
    completed: goal.savedPaise >= goal.targetPaise
  };
}

export function getDueRecurringRules(vault: TrezvaVault, todayStr: string = getLocalDateStr()): RecurringRule[] {
  return vault.recurring
    .filter((r) => r.active && r.nextDueDate <= todayStr && !r.processedOccurrences.includes(r.nextDueDate))
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

export function estimateMonthlyRecurringCost(vault: TrezvaVault): {
  monthlyExpensePaise: number;
  monthlyIncomePaise: number;
} {
  let monthlyExpensePaise = 0;
  let monthlyIncomePaise = 0;

  for (const r of vault.recurring) {
    if (!r.active) continue;
    let factor = 1;
    if (r.frequency === 'daily') factor = 30;
    else if (r.frequency === 'weekly') factor = 4.33;
    else if (r.frequency === 'yearly') factor = 1 / 12;
    else if (r.frequency === 'custom') factor = 30 / Math.max(1, r.intervalDays);

    const est = Math.round(r.amountPaise * factor);
    if (r.txType === 'expense') monthlyExpensePaise += est;
    else monthlyIncomePaise += est;
  }

  return { monthlyExpensePaise, monthlyIncomePaise };
}

export function computeNetWorth(vault: TrezvaVault) {
  const verifiedCashAndBankPaise = computeTotalVerifiedBalanceBase(vault);
  let manualAssetsPaise = 0;
  let manualLiabilitiesPaise = 0;

  for (const item of vault.netWorthItems) {
    if (item.kind === 'asset') manualAssetsPaise += item.valuePaise;
    else manualLiabilitiesPaise += item.valuePaise;
  }

  const estimatedTotalAssetsPaise = verifiedCashAndBankPaise + manualAssetsPaise;
  const estimatedNetWorthPaise = estimatedTotalAssetsPaise - manualLiabilitiesPaise;

  return {
    verifiedCashAndBankPaise,
    manualAssetsPaise,
    manualLiabilitiesPaise,
    estimatedTotalAssetsPaise,
    estimatedNetWorthPaise
  };
}

/**
 * Generates real data-driven insights ONLY from actual stored transactions & budgets.
 * Never fabricates insights when data is missing.
 */
export function generateRealInsights(
  vault: TrezvaVault,
  monthStr: string = getLocalMonthStr()
): Array<{ id: string; tone: 'info' | 'warn' | 'good'; text: string }> {
  const insights: Array<{ id: string; tone: 'info' | 'warn' | 'good'; text: string }> = [];
  const curRange = getMonthRange(monthStr);
  const prevMonth = getPrevMonthStr(monthStr);
  const prevRange = getMonthRange(prevMonth);

  const cur = computePeriodSummary(vault, curRange);
  const prev = computePeriodSummary(vault, prevRange);
  const curCode = vault.profile.currency;

  if (prev.totalOutflowPaise > 0 && cur.totalOutflowPaise > 0) {
    const diff = cur.totalOutflowPaise - prev.totalOutflowPaise;
    const pct = Math.round((Math.abs(diff) / prev.totalOutflowPaise) * 100);
    if (diff > 0) {
      insights.push({
        id: 'ins_spend_up',
        tone: 'warn',
        text: `Your spending increased by ${pct}% (${formatMoney(diff, curCode, vault.settings)}) compared with ${prevMonth}.`
      });
    } else if (diff < 0) {
      insights.push({
        id: 'ins_spend_down',
        tone: 'good',
        text: `Your spending decreased by ${pct}% (${formatMoney(Math.abs(diff), curCode, vault.settings)}) compared with ${prevMonth}.`
      });
    }
  }

  if (cur.expenseByCategory.length > 0) {
    const top = cur.expenseByCategory[0];
    insights.push({
      id: 'ins_top_cat',
      tone: 'info',
      text: `Your highest spending category this month is ${top.category.name} (${formatMoney(top.amountPaise, curCode, vault.settings)}, ${top.pct}% of expenses).`
    });
  }

  const budgets = computeBudgetStatuses(vault, monthStr);
  for (const b of budgets) {
    if (b.tier === 'over100') {
      insights.push({
        id: `ins_bud_${b.budget.id}`,
        tone: 'warn',
        text: `You have reached or exceeded your ${b.label} budget (${b.pct}% used).`
      });
    }
  }

  if (cur.incomePaise > 0 && prev.incomePaise > 0) {
    if (cur.savingsRatePct > prev.savingsRatePct) {
      insights.push({
        id: 'ins_save_up',
        tone: 'good',
        text: `Your savings rate improved from ${prev.savingsRatePct}% to ${cur.savingsRatePct}% this month.`
      });
    }
  }

  return insights;
}

/**
 * Simple, honest financial health overview computed strictly from stored activity.
 * Clearly presented as informational tracking metrics, never financial advice.
 */
export function computeFinancialHealthOverview(vault: TrezvaVault, monthStr: string = getLocalMonthStr()) {
  const cur = computePeriodSummary(vault, getMonthRange(monthStr));
  const budgets = computeBudgetStatuses(vault, monthStr);

  const hasActivity = cur.incomePaise > 0 || cur.totalOutflowPaise > 0;
  const savingsStatus = !hasActivity
    ? 'No activity yet'
    : cur.savingsRatePct >= 20
      ? 'Strong savings rate (20%+)'
      : cur.savingsRatePct >= 0
        ? 'Positive cashflow'
        : 'Spending exceeds income';

  const overBudgets = budgets.filter((b) => b.tier === 'over100').length;
  const budgetStatus =
    budgets.length === 0
      ? 'No monthly budgets set'
      : overBudgets === 0
        ? `All ${budgets.length} budgets within limit`
        : `${overBudgets} of ${budgets.length} budgets at/over 100%`;

  const last7Days = new Set<string>();
  const today = getLocalDateStr();
  const weekAgo = addDays(today, -6);
  for (const tx of vault.transactions) {
    if (tx.date >= weekAgo && tx.date <= today) last7Days.add(tx.date);
  }

  return {
    hasActivity,
    savingsStatus,
    savingsRatePct: cur.savingsRatePct,
    budgetStatus,
    activeDaysLast7: last7Days.size
  };
}

export function computeMonthlyTrendSeries(vault: TrezvaVault, count: number = 6, endMonth: string = getLocalMonthStr()) {
  return getLastNMonths(count, endMonth).map((m) => {
    const sum = computePeriodSummary(vault, getMonthRange(m));
    return { month: m, ...sum };
  });
}

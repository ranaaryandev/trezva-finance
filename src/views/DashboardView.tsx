import { useState } from 'react';
import { ArrowRight, Bell, Check, Plus, Sparkles } from 'lucide-react';
import { ResponsiveBarChart } from '../components/Charts';
import { CategoryIcon } from '../components/CategoryIcon';
import type { NavPageId } from '../components/AppShell';
import { advanceDueDate, formatMonthLabel, getLocalDateStr, getLocalMonthStr } from '../core/dates';
import { generateId } from '../core/defaults';
import {
  computeBudgetStatuses,
  computeDailyAllowance,
  computeFinancialHealthOverview,
  computeMonthlyTrendSeries,
  computePeriodSummary,
  computeTotalVerifiedBalanceBase,
  generateRealInsights,
  getDueRecurringRules,
  resolveDateRange,
  type DateFilterPreset
} from '../core/finance';
import { formatMoney, fromMinorUnits } from '../core/money';
import type { TrezvaVault } from '../core/types';

interface DashboardViewProps {
  vault: TrezvaVault;
  onNavigate: (page: NavPageId) => void;
  onQuickAdd: (type?: 'expense' | 'income') => void;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

const PRESETS: Array<{ id: DateFilterPreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This week' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'this_year', label: 'This year' },
  { id: 'all_time', label: 'All time' },
  { id: 'custom', label: 'Custom' }
];

export function DashboardView({ vault, onNavigate, onQuickAdd, onMutate }: DashboardViewProps) {
  const [preset, setPreset] = useState<DateFilterPreset>('this_month');
  const [customStart, setCustomStart] = useState(getLocalMonthStr() + '-01');
  const [customEnd, setCustomEnd] = useState(getLocalDateStr());

  const cur = vault.profile.currency;
  const s = vault.settings;
  const range = resolveDateRange(preset, customStart, customEnd);
  const summary = computePeriodSummary(vault, range);
  const totalBalance = computeTotalVerifiedBalanceBase(vault);

  const curMonth = getLocalMonthStr();
  const budgets = computeBudgetStatuses(vault, curMonth);
  const overallBudget = budgets.find((b) => b.budget.categoryId === '__ALL__');
  const dailyAllowance = computeDailyAllowance(vault);
  const dueRules = getDueRecurringRules(vault);
  const upcomingRules = vault.recurring
    .filter((r) => r.active)
    .slice()
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
    .slice(0, 4);

  const insights = generateRealInsights(vault, curMonth);
  const health = computeFinancialHealthOverview(vault, curMonth);
  const trend6 = computeMonthlyTrendSeries(vault, 6, curMonth);

  const catMap = new Map(vault.categories.map((c) => [c.id, c]));
  const accMap = new Map(vault.accounts.map((a) => [a.id, a]));
  const recentTx = vault.transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    .slice(0, 6);

  return (
    <div className="stack">
      {/* Date Filter Bar */}
      <section className="card" aria-label="Dashboard date filters">
        <div className="pill-strip" role="tablist" aria-label="Date range">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={preset === p.id}
              className={`pill ${preset === p.id ? 'active' : ''}`}
              onClick={() => setPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === 'custom' ? (
          <div className="form-row form-row-2" style={{ marginTop: 10 }}>
            <div className="field">
              <label htmlFor="dash-from">From</label>
              <input id="dash-from" type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="dash-to">To</label>
              <input id="dash-to" type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </div>
          </div>
        ) : null}
      </section>

      {/* Due Recurring Notifications */}
      {dueRules.length > 0 ? (
        <section className="banner banner-warn" aria-label="Due recurring payments">
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Bell size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>{dueRules.length} recurring {dueRules.length === 1 ? 'payment is' : 'payments are'} due</strong>
              <div className="muted">
                Next: {dueRules[0].name} ({formatMoney(dueRules[0].amountPaise, cur, s)}) on {dueRules[0].nextDueDate}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={async () => {
                const targetRule = dueRules[0];
                await onMutate((draft) => {
                  const rule = draft.recurring.find((r) => r.id === targetRule.id);
                  if (!rule || rule.processedOccurrences.includes(rule.nextDueDate)) return;
                  draft.transactions.push({
                    id: generateId('tx'),
                    type: rule.txType,
                    amountPaise: rule.amountPaise,
                    currency: draft.profile.currency,
                    categoryId: rule.categoryId,
                    accountId: rule.accountId,
                    date: rule.nextDueDate,
                    time: '09:00',
                    description: `${rule.name} (Recurring)`,
                    notes: '',
                    tags: ['recurring'],
                    recurringId: rule.id,
                    createdAt: getLocalDateStr()
                  });
                  rule.processedOccurrences.push(rule.nextDueDate);
                  rule.nextDueDate = advanceDueDate(rule.nextDueDate, rule.frequency, rule.intervalDays);
                }, `Confirmed & logged ${dueRules[0].name}.`);
              }}
            >
              <Check size={15} aria-hidden="true" />
              <span>Confirm Next</span>
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('recurring')}>
              Manage
            </button>
          </div>
        </section>
      ) : null}

      {/* Top KPI Cards */}
      <section className="kpi-grid" aria-label="Key financial metrics">
        <div className="card hero-kpi">
          <div className="stat-label">Total Verified Balance</div>
          <div className={`stat-value num ${totalBalance >= 0 ? 'text-green' : 'text-red'}`}>
            {formatMoney(totalBalance, cur, s)}
          </div>
          <div className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
            Across {vault.accounts.filter((a) => !a.archived).length} active accounts
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Period Income</div>
          <div className="stat-value num text-green">{formatMoney(summary.incomePaise, cur, s)}</div>
          <div className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
            {summary.incomeByCategory[0] ? `Top: ${summary.incomeByCategory[0].category.name}` : 'No income in range'}
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Period Spending</div>
          <div className="stat-value num text-red">{formatMoney(summary.totalOutflowPaise, cur, s)}</div>
          <div className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
            {summary.cigarettePaise > 0
              ? `Incl. ${formatMoney(summary.cigarettePaise, cur, s)} habit logs`
              : `${summary.expenseByCategory.length} active categories`}
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Period Savings</div>
          <div className={`stat-value num ${summary.savingsPaise >= 0 ? 'text-green' : 'text-red'}`}>
            {formatMoney(summary.savingsPaise, cur, s)}
          </div>
          <div className="muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
            {summary.incomePaise > 0 ? `${summary.savingsRatePct}% savings rate` : 'Add income to compute rate'}
          </div>
        </div>
      </section>

      {/* Remaining Budget + Daily Allowance + Financial Health */}
      <section className="grid-2" aria-label="Budget allowance and health">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Daily Spending Allowance</h2>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('budgets')}>
              Budgets
            </button>
          </div>
          {dailyAllowance.available ? (
            <div className="stack" style={{ gap: 8 }}>
              <div className="stat-value num text-accent">
                {formatMoney(dailyAllowance.perDayPaise, cur, s)} <span className="muted">/ day</span>
              </div>
              <p className="muted">
                {dailyAllowance.basisLabel} across {dailyAllowance.daysLeft} days left in {formatMonthLabel(curMonth)}.
              </p>
              {overallBudget ? (
                <div className="muted num">
                  Remaining budget: <strong>{formatMoney(overallBudget.remainingPaise, cur, s)}</strong> of {formatMoney(overallBudget.budget.limitPaise, cur, s)}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="empty-state">
              <p>{dailyAllowance.basisLabel}</p>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('budgets')}>
                Set Overall Budget
              </button>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Financial Health Overview</h2>
            <span className="badge">Informational</span>
          </div>
          <div className="row-list">
            <div className="tx-row">
              <span className="muted">Cashflow & Savings</span>
              <strong className="num">{health.savingsStatus}</strong>
            </div>
            <div className="tx-row">
              <span className="muted">Budget Adherence</span>
              <strong>{health.budgetStatus}</strong>
            </div>
            <div className="tx-row">
              <span className="muted">Tracking Consistency</span>
              <strong className="num">{health.activeDaysLast7} / 7 days active</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Data-Driven Insights */}
      {insights.length > 0 ? (
        <section className="card" aria-label="Spending insights">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={17} className="text-accent" aria-hidden="true" />
              <span>Spending Insights (From Your Real Data)</span>
            </h2>
          </div>
          <div className="row-list">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className={`banner ${ins.tone === 'warn' ? 'banner-warn' : ins.tone === 'good' ? 'banner-ok' : ''}`}
              >
                <span>{ins.text}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Monthly Trend + Expense Breakdown */}
      <section className="grid-2" aria-label="Charts and breakdowns">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">6-Month Income vs Spending</h2>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('reports')}>
              Full Reports
            </button>
          </div>
          <ResponsiveBarChart
            ariaLabel="Six month income versus spending trend"
            primaryColor="var(--green)"
            secondaryColor="var(--red)"
            items={trend6.map((t) => ({
              label: formatMonthLabel(t.month).split(' ')[0],
              value: fromMinorUnits(t.incomePaise),
              secondaryValue: fromMinorUnits(t.totalOutflowPaise),
              tooltip: `${formatMonthLabel(t.month)} — In: ${formatMoney(t.incomePaise, cur, s)} | Out: ${formatMoney(t.totalOutflowPaise, cur, s)}`
            }))}
          />
          <div style={{ display: 'flex', gap: 14, marginTop: 8, fontSize: '0.78rem' }} className="muted">
            <span><strong className="text-green">&#9632;</strong> Income</span>
            <span><strong className="text-red">&#9632;</strong> Spending</span>
            <span>Tap or hover bars for exact values</span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Expense & Income Breakdown</h2>
          </div>
          {summary.expenseByCategory.length === 0 ? (
            <div className="empty-state">
              <p>No expenses recorded in this period.</p>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onQuickAdd('expense')}>
                <Plus size={15} aria-hidden="true" /> Add Expense
              </button>
            </div>
          ) : (
            <div className="row-list">
              {summary.expenseByCategory.slice(0, 5).map((row) => (
                <div key={row.category.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                    <span>{row.category.name} ({row.pct}%)</span>
                    <strong className="num">{formatMoney(row.amountPaise, cur, s)}</strong>
                  </div>
                  <div className="bar-track" style={{ marginTop: 5 }}>
                    <div
                      className="bar-fill"
                      style={{ width: `${row.pct}%`, background: row.category.color }}
                    />
                  </div>
                </div>
              ))}
              {summary.incomeByCategory.length > 0 ? (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <div className="muted" style={{ marginBottom: 4 }}>Top Income Sources</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {summary.incomeByCategory.slice(0, 3).map((inc) => (
                      <span key={inc.category.id} className="badge badge-green num">
                        {inc.category.name}: {formatMoney(inc.amountPaise, cur, s)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* Budget Progress + Upcoming Payments */}
      <section className="grid-2" aria-label="Budgets and upcoming payments">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Budget Progress ({formatMonthLabel(curMonth)})</h2>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('budgets')}>
              Manage <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          {budgets.length === 0 ? (
            <div className="empty-state">
              <p>No monthly budgets set yet.</p>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('budgets')}>
                Create Budget
              </button>
            </div>
          ) : (
            <div className="row-list">
              {budgets.slice(0, 4).map((b) => (
                <div key={b.budget.id} className="tx-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{b.label}</strong>
                    <span className={`badge num ${b.tier === 'over100' ? 'badge-red' : b.tier !== 'ok' ? 'badge-warn' : 'badge-green'}`}>
                      {b.warningLabel || `${b.pct}%`}
                    </span>
                  </div>
                  <div className="muted num" style={{ marginTop: 3 }}>
                    {formatMoney(b.spentPaise, cur, s)} / {formatMoney(b.budget.limitPaise, cur, s)}
                  </div>
                  <div className="bar-track" style={{ marginTop: 6 }}>
                    <div
                      className={`bar-fill ${b.tier === 'over100' ? 'red' : b.tier === 'ok' ? 'green' : ''}`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Upcoming Payments</h2>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('recurring')}>
              Schedule <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          {upcomingRules.length === 0 ? (
            <div className="empty-state">
              <p>No active recurring bills or subscriptions.</p>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('recurring')}>
                Add Recurring Bill
              </button>
            </div>
          ) : (
            <div className="row-list">
              {upcomingRules.map((r) => (
                <div key={r.id} className="tx-row">
                  <div className="tx-main">
                    <div className="tx-title">{r.name}</div>
                    <div className="tx-meta">
                      <span>Due {r.nextDueDate}</span>
                      <span className="badge">{r.frequency}</span>
                    </div>
                  </div>
                  <strong className={`num ${r.txType === 'income' ? 'text-green' : 'text-red'}`}>
                    {formatMoney(r.amountPaise, cur, s, r.txType === 'income' ? '+' : '-')}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="card" aria-label="Recent transactions">
        <div className="card-header">
          <h2 className="card-title">Recent Transactions</h2>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('transactions')}>
            View All <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        {recentTx.length === 0 ? (
          <div className="empty-state">
            <p>Your ledger has no transactions yet.</p>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onQuickAdd('expense')}>
              <Plus size={15} aria-hidden="true" /> Record First Transaction
            </button>
          </div>
        ) : (
          <div className="row-list">
            {recentTx.map((tx) => {
              const cat = catMap.get(tx.categoryId);
              const acc = accMap.get(tx.accountId);
              return (
                <div key={tx.id} className="tx-row">
                  <div className="tx-left">
                    <span className="cat-icon-box" style={{ color: cat?.color }}>
                      <CategoryIcon name={cat?.icon || 'tag'} />
                    </span>
                    <div className="tx-main">
                      <div className="tx-title">{tx.description || cat?.name || 'Transaction'}</div>
                      <div className="tx-meta">
                        <span>{cat?.name || 'Other'}</span>
                        <span>&bull; {acc?.name || 'Account'}</span>
                        <span>&bull; {tx.date}</span>
                      </div>
                    </div>
                  </div>
                  <div className="tx-right">
                    <strong className={`num ${tx.type === 'income' ? 'text-green' : 'text-red'}`}>
                      {formatMoney(tx.amountPaise, tx.currency, s, tx.type === 'income' ? '+' : '-')}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

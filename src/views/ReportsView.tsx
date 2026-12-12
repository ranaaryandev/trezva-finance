import { useState } from 'react';
import { Printer } from 'lucide-react';
import { ResponsiveBarChart } from '../components/Charts';
import {
  addDays,
  formatMonthLabel,
  getLocalDateStr,
  getLocalMonthStr,
  getMonthRange,
  getWeekRange,
  isValidMonthStr
} from '../core/dates';
import {
  computeAccountBalances,
  computeBudgetStatuses,
  computeMonthlyTrendSeries,
  computePeriodSummary,
  getTxAmountInBase
} from '../core/finance';
import { formatMoney, fromMinorUnits } from '../core/money';
import type { TrezvaVault } from '../core/types';

interface ReportsViewProps {
  vault: TrezvaVault;
}

export function ReportsView({ vault }: ReportsViewProps) {
  const cur = vault.profile.currency;
  const s = vault.settings;
  const today = getLocalDateStr();
  const [month, setMonth] = useState(getLocalMonthStr());
  const [compareMonth, setCompareMonth] = useState('');

  const curRange = getMonthRange(month);
  const rep = computePeriodSummary(vault, curRange);
  const compRep = compareMonth ? computePeriodSummary(vault, getMonthRange(compareMonth)) : null;

  const yearStr = month.slice(0, 4);
  const yearRep = computePeriodSummary(vault, { start: `${yearStr}-01-01`, end: `${yearStr}-12-31` });
  const weekRep = computePeriodSummary(vault, getWeekRange(today));
  const dailySeries = Array.from({ length: 7 }, (_, i) => {
    const dStr = addDays(today, i - 6);
    const dSum = computePeriodSummary(vault, { start: dStr, end: dStr });
    return {
      label: dStr.slice(5),
      value: fromMinorUnits(dSum.totalOutflowPaise),
      tooltip: `${dStr}: ${formatMoney(dSum.totalOutflowPaise, cur, s)}`
    };
  });

  const trend6 = computeMonthlyTrendSeries(vault, 6, month);
  const budgets = computeBudgetStatuses(vault, month);
  const accBalances = computeAccountBalances(vault);

  const accountStats = vault.accounts.map((acc) => {
    let inflow = 0;
    let outflow = 0;
    for (const tx of vault.transactions) {
      if (tx.accountId !== acc.id || tx.date < curRange.start || tx.date > curRange.end) continue;
      const amt = getTxAmountInBase(tx, vault);
      if (tx.type === 'income') inflow += amt;
      else outflow += amt;
    }
    return { acc, inflow, outflow, balance: accBalances.get(acc.id) ?? 0 };
  });

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Reports & Analytics</h2>
          <p className="muted">Calculated strictly from your stored transactions, budgets, and accounts</p>
        </div>
        <button type="button" className="btn btn-sm btn-primary no-print" onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true" />
          <span>Print / Save PDF</span>
        </button>
      </div>

      <section className="card no-print" aria-label="Report period selectors">
        <div className="form-row form-row-2">
          <div className="field">
            <label htmlFor="rep-m1">Report Month</label>
            <input
              id="rep-m1"
              type="month"
              value={month}
              onChange={(e) => { if (isValidMonthStr(e.target.value)) setMonth(e.target.value); }}
            />
          </div>
          <div className="field">
            <label htmlFor="rep-m2">Compare With (Optional)</label>
            <input
              id="rep-m2"
              type="month"
              value={compareMonth}
              onChange={(e) => setCompareMonth(isValidMonthStr(e.target.value) ? e.target.value : '')}
            />
          </div>
        </div>
      </section>

      <section className="kpi-grid" aria-label="Monthly and periodic report metrics">
        <div className="card">
          <div className="stat-label">{formatMonthLabel(month)} Income</div>
          <div className="stat-value num text-green">{formatMoney(rep.incomePaise, cur, s)}</div>
        </div>
        <div className="card">
          <div className="stat-label">{formatMonthLabel(month)} Spending</div>
          <div className="stat-value num text-red">{formatMoney(rep.totalOutflowPaise, cur, s)}</div>
        </div>
        <div className="card">
          <div className="stat-label">Monthly Savings ({rep.savingsRatePct}%)</div>
          <div className={`stat-value num ${rep.savingsPaise >= 0 ? 'text-green' : 'text-red'}`}>
            {formatMoney(rep.savingsPaise, cur, s)}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">{yearStr} Yearly Net</div>
          <div className={`stat-value num ${yearRep.savingsPaise >= 0 ? 'text-green' : 'text-red'}`}>
            {formatMoney(yearRep.savingsPaise, cur, s)}
          </div>
        </div>
      </section>

      {compRep ? (
        <section className="card" aria-label="Month comparison">
          <div className="card-header">
            <h3 className="card-title">{formatMonthLabel(month)} vs {formatMonthLabel(compareMonth)}</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>{formatMonthLabel(month)}</th>
                  <th>{formatMonthLabel(compareMonth)}</th>
                  <th>Delta</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Income</td>
                  <td className="num">{formatMoney(rep.incomePaise, cur, s)}</td>
                  <td className="num">{formatMoney(compRep.incomePaise, cur, s)}</td>
                  <td className={`num ${rep.incomePaise - compRep.incomePaise >= 0 ? 'text-green' : 'text-red'}`}>
                    {formatMoney(rep.incomePaise - compRep.incomePaise, cur, s, rep.incomePaise - compRep.incomePaise >= 0 ? '+' : '-')}
                  </td>
                </tr>
                <tr>
                  <td>Total Spending</td>
                  <td className="num">{formatMoney(rep.totalOutflowPaise, cur, s)}</td>
                  <td className="num">{formatMoney(compRep.totalOutflowPaise, cur, s)}</td>
                  <td className={`num ${rep.totalOutflowPaise - compRep.totalOutflowPaise <= 0 ? 'text-green' : 'text-red'}`}>
                    {formatMoney(rep.totalOutflowPaise - compRep.totalOutflowPaise, cur, s, rep.totalOutflowPaise - compRep.totalOutflowPaise >= 0 ? '+' : '-')}
                  </td>
                </tr>
                <tr>
                  <td>Savings</td>
                  <td className="num">{formatMoney(rep.savingsPaise, cur, s)}</td>
                  <td className="num">{formatMoney(compRep.savingsPaise, cur, s)}</td>
                  <td className={`num ${rep.savingsPaise - compRep.savingsPaise >= 0 ? 'text-green' : 'text-red'}`}>
                    {formatMoney(rep.savingsPaise - compRep.savingsPaise, cur, s, rep.savingsPaise - compRep.savingsPaise >= 0 ? '+' : '-')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className="grid-2">
        <section className="card" aria-label="Daily spending last 7 days">
          <div className="card-header">
            <h3 className="card-title">Daily Spending (Last 7 Days)</h3>
            <span className="badge num">This week: {formatMoney(weekRep.totalOutflowPaise, cur, s)}</span>
          </div>
          <ResponsiveBarChart items={dailySeries} ariaLabel="Daily spending chart" primaryColor="var(--red)" />
        </section>

        <section className="card" aria-label="6-month income vs spending">
          <div className="card-header">
            <h3 className="card-title">6-Month Income vs Spending</h3>
          </div>
          <ResponsiveBarChart
            ariaLabel="Six month comparison"
            primaryColor="var(--green)"
            secondaryColor="var(--red)"
            items={trend6.map((t) => ({
              label: formatMonthLabel(t.month).split(' ')[0],
              value: fromMinorUnits(t.incomePaise),
              secondaryValue: fromMinorUnits(t.totalOutflowPaise),
              tooltip: `${formatMonthLabel(t.month)}: In ${formatMoney(t.incomePaise, cur, s)} | Out ${formatMoney(t.totalOutflowPaise, cur, s)}`
            }))}
          />
        </section>
      </div>

      <div className="grid-2">
        <section className="card" aria-label="Category breakdown">
          <div className="card-header">
            <h3 className="card-title">Category Breakdown ({formatMonthLabel(month)})</h3>
          </div>
          {rep.expenseByCategory.length === 0 ? (
            <div className="empty-state"><p>No categorized expenses in {formatMonthLabel(month)}.</p></div>
          ) : (
            <div className="row-list">
              {rep.expenseByCategory.map((c) => (
                <div key={c.category.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                    <span>{c.category.name} ({c.pct}%)</span>
                    <strong className="num">{formatMoney(c.amountPaise, cur, s)}</strong>
                  </div>
                  <div className="bar-track" style={{ marginTop: 4 }}>
                    <div className="bar-fill" style={{ width: `${c.pct}%`, background: c.category.color }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card" aria-label="Account-wise report">
          <div className="card-header">
            <h3 className="card-title">Account-Wise Report ({formatMonthLabel(month)})</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Inflow</th>
                  <th>Outflow</th>
                  <th>Current Bal</th>
                </tr>
              </thead>
              <tbody>
                {accountStats.map((st) => (
                  <tr key={st.acc.id}>
                    <td>{st.acc.name}</td>
                    <td className="num text-green">{formatMoney(st.inflow, cur, s)}</td>
                    <td className="num text-red">{formatMoney(st.outflow, cur, s)}</td>
                    <td className="num"><strong>{formatMoney(st.balance, st.acc.currency, s)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="card" aria-label="Budget performance">
        <div className="card-header">
          <h3 className="card-title">Budget Performance ({formatMonthLabel(month)})</h3>
        </div>
        {budgets.length === 0 ? (
          <div className="empty-state"><p>No budgets set for {formatMonthLabel(month)}.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Budget</th>
                  <th>Limit</th>
                  <th>Spent</th>
                  <th>Remaining</th>
                  <th>Used</th>
                </tr>
              </thead>
              <tbody>
                {budgets.map((b) => (
                  <tr key={b.budget.id}>
                    <td>{b.label}</td>
                    <td className="num">{formatMoney(b.budget.limitPaise, cur, s)}</td>
                    <td className="num">{formatMoney(b.spentPaise, cur, s)}</td>
                    <td className={`num ${b.remainingPaise >= 0 ? 'text-green' : 'text-red'}`}>
                      {formatMoney(b.remainingPaise, cur, s)}
                    </td>
                    <td className="num">{b.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

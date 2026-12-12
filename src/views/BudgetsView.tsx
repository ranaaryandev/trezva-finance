import { useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import { formatMonthLabel, getLastNMonths, getLocalMonthStr, isValidMonthStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { computeBudgetStatuses } from '../core/finance';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../core/money';
import type { TrezvaVault } from '../core/types';

interface BudgetsViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

export function BudgetsView({ vault, onMutate }: BudgetsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState(getLocalMonthStr());
  const [categoryId, setCategoryId] = useState('__ALL__');
  const [limitInput, setLimitInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const cur = vault.profile.currency;
  const s = vault.settings;
  const statuses = computeBudgetStatuses(vault, selectedMonth);
  const expenseCategories = vault.categories.filter((c) => c.kind === 'expense');

  // Historical performance over last 6 months for Overall budget or any budgeted category
  const historyMonths = getLastNMonths(6, selectedMonth).map((m) => {
    const list = computeBudgetStatuses(vault, m);
    const totalLimit = list.find((b) => b.budget.categoryId === '__ALL__')?.budget.limitPaise
      ?? list.reduce((sum, b) => sum + b.budget.limitPaise, 0);
    const totalSpent = list.find((b) => b.budget.categoryId === '__ALL__')?.spentPaise
      ?? list.reduce((sum, b) => sum + b.spentPaise, 0);
    return { month: m, count: list.length, totalLimit, totalSpent };
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const limitPaise = toMinorUnits(limitInput);
    if (limitPaise <= 0) {
      setErr('Enter a valid monthly budget limit greater than zero.');
      return;
    }
    if (!isValidMonthStr(selectedMonth)) {
      setErr('Select a valid month.');
      return;
    }
    if (!editingId && vault.budgets.some((b) => b.month === selectedMonth && b.categoryId === categoryId)) {
      setErr('A budget for this target and month already exists. Edit the existing entry instead.');
      return;
    }

    const ok = await onMutate((draft) => {
      if (editingId) {
        const target = draft.budgets.find((b) => b.id === editingId);
        if (target) target.limitPaise = limitPaise;
      } else {
        draft.budgets.push({
          id: generateId('bud'),
          categoryId,
          month: selectedMonth,
          limitPaise
        });
      }
    }, editingId ? 'Budget updated.' : 'Budget created.');

    if (ok) {
      setEditingId(null);
      setLimitInput('');
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Budgets</h2>
          <p className="muted">Monthly spending targets with sensible alerts at 75%, 90%, and 100%</p>
        </div>
        <div className="field" style={{ width: 170 }}>
          <label htmlFor="bud-month-sel" className="sr-only">Budget Month</label>
          <input
            id="bud-month-sel"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (isValidMonthStr(e.target.value)) setSelectedMonth(e.target.value);
            }}
          />
        </div>
      </div>

      <section className="card" aria-label="Create or edit budget">
        <div className="card-header">
          <h3 className="card-title">{editingId ? 'Edit Monthly Budget' : `Set Budget for ${formatMonthLabel(selectedMonth)}`}</h3>
        </div>
        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="bud-target">Target</label>
              <select
                id="bud-target"
                value={categoryId}
                disabled={!!editingId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="__ALL__">Overall Monthly Spending</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bud-limit">Monthly Limit ({cur})</label>
              <input
                id="bud-limit"
                type="number"
                step="0.01"
                min="1"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                required
              />
            </div>
          </div>
          {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">
              {editingId ? 'Save Budget' : 'Set Budget'}
            </button>
            {editingId ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => { setEditingId(null); setLimitInput(''); }}
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="card" aria-label="Budget vs actual spending">
        <div className="card-header">
          <h3 className="card-title">Budget vs Actual — {formatMonthLabel(selectedMonth)}</h3>
        </div>
        {statuses.length === 0 ? (
          <div className="empty-state">
            <p>No budgets defined for {formatMonthLabel(selectedMonth)}.</p>
          </div>
        ) : (
          <div className="row-list">
            {statuses.map((b) => (
              <div key={b.budget.id} className="tx-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{b.label}</strong>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className={`badge num ${b.tier === 'over100' ? 'badge-red' : b.tier === 'warn90' || b.tier === 'warn75' ? 'badge-warn' : 'badge-green'}`}>
                      {b.warningLabel ? `${b.pct}% · ${b.warningLabel}` : `${b.pct}% used`}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      aria-label={`Edit ${b.label} budget`}
                      onClick={() => {
                        setEditingId(b.budget.id);
                        setCategoryId(b.budget.categoryId);
                        setLimitInput(String(fromMinorUnits(b.budget.limitPaise)));
                      }}
                    >
                      <Edit3 size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      aria-label={`Delete ${b.label} budget`}
                      onClick={() =>
                        onMutate((draft) => {
                          draft.budgets = draft.budgets.filter((x) => x.id !== b.budget.id);
                        }, `Deleted ${b.label} budget.`)
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.86rem', marginTop: 4 }}>
                  <span className="num">Spent: <strong>{formatMoney(b.spentPaise, cur, s)}</strong> / {formatMoney(b.budget.limitPaise, cur, s)}</span>
                  <span className={`num ${b.remainingPaise >= 0 ? 'text-green' : 'text-red'}`}>
                    {b.remainingPaise >= 0
                      ? `Remaining: ${formatMoney(b.remainingPaise, cur, s)}`
                      : `Exceeded by ${formatMoney(Math.abs(b.remainingPaise), cur, s)}`}
                  </span>
                </div>

                <div className="bar-track" style={{ marginTop: 8 }}>
                  <div
                    className={`bar-fill ${b.tier === 'over100' ? 'red' : b.tier === 'ok' ? 'green' : ''}`}
                    style={{ width: `${Math.min(100, b.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" aria-label="Historical budget performance">
        <div className="card-header">
          <h3 className="card-title">Historical Budget Performance (6 Months)</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Budgets</th>
                <th>Planned</th>
                <th>Actual</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {historyMonths.map((hm) => (
                <tr key={hm.month}>
                  <td>{formatMonthLabel(hm.month)}</td>
                  <td className="num">{hm.count}</td>
                  <td className="num">{hm.count > 0 ? formatMoney(hm.totalLimit, cur, s) : '—'}</td>
                  <td className="num">{hm.count > 0 ? formatMoney(hm.totalSpent, cur, s) : '—'}</td>
                  <td>
                    {hm.count === 0 ? (
                      <span className="muted">No budget</span>
                    ) : hm.totalSpent <= hm.totalLimit ? (
                      <span className="badge badge-green">Within limit</span>
                    ) : (
                      <span className="badge badge-red">Exceeded</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

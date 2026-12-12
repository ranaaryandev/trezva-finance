import { useState } from 'react';
import { Check, Pause, Play, Plus, SkipForward, Trash2 } from 'lucide-react';
import { advanceDueDate, getLocalDateStr, isValidDateStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { estimateMonthlyRecurringCost, getDueRecurringRules } from '../core/finance';
import { formatMoney, toMinorUnits } from '../core/money';
import type { RecurringFrequency, RecurringKind, TransactionType, TrezvaVault } from '../core/types';

interface RecurringViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

export function RecurringView({ vault, onMutate }: RecurringViewProps) {
  const cur = vault.profile.currency;
  const s = vault.settings;

  const [name, setName] = useState('');
  const [kind, setKind] = useState<RecurringKind>('subscription');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('cat_exp_subscriptions');
  const [accountId, setAccountId] = useState(vault.accounts[0]?.id || 'acc_bank');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [intervalDays, setIntervalDays] = useState('30');
  const [nextDueDate, setNextDueDate] = useState(getLocalDateStr());
  const [err, setErr] = useState('');

  const dueRules = getDueRecurringRules(vault);
  const est = estimateMonthlyRecurringCost(vault);
  const accMap = new Map(vault.accounts.map((a) => [a.id, a]));
  const catMap = new Map(vault.categories.map((c) => [c.id, c]));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!name.trim()) {
      setErr('Enter a name.');
      return;
    }
    const paise = toMinorUnits(amount);
    if (paise <= 0) {
      setErr('Enter a valid amount greater than zero.');
      return;
    }
    if (!isValidDateStr(nextDueDate)) {
      setErr('Enter a valid next due date.');
      return;
    }
    const ok = await onMutate((draft) => {
      draft.recurring.push({
        id: generateId('rec'),
        name: name.trim(),
        kind,
        txType,
        amountPaise: paise,
        categoryId,
        accountId,
        frequency,
        intervalDays: Math.max(1, parseInt(intervalDays, 10) || 30),
        nextDueDate,
        active: true,
        processedOccurrences: []
      });
    }, `Added recurring rule "${name.trim()}".`);
    if (ok) {
      setName('');
      setAmount('');
    }
  };

  const confirmOccurrence = (ruleId: string) =>
    onMutate((draft) => {
      const rule = draft.recurring.find((r) => r.id === ruleId);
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
        notes: `${rule.kind} (${rule.frequency})`,
        tags: ['recurring', rule.kind],
        recurringId: rule.id,
        createdAt: getLocalDateStr()
      });
      rule.processedOccurrences.push(rule.nextDueDate);
      rule.nextDueDate = advanceDueDate(rule.nextDueDate, rule.frequency, rule.intervalDays);
    }, 'Confirmed & logged recurring transaction.');

  const skipOccurrence = (ruleId: string) =>
    onMutate((draft) => {
      const rule = draft.recurring.find((r) => r.id === ruleId);
      if (!rule) return;
      if (!rule.processedOccurrences.includes(rule.nextDueDate)) {
        rule.processedOccurrences.push(rule.nextDueDate);
      }
      rule.nextDueDate = advanceDueDate(rule.nextDueDate, rule.frequency, rule.intervalDays);
    }, 'Skipped recurring occurrence.');

  const catsForType = vault.categories.filter((c) => c.kind === txType);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Recurring & Subscriptions</h2>
          <p className="muted">Track bills, subscriptions, salaries, and scheduled payments with duplicate protection</p>
        </div>
      </div>

      <section className="kpi-grid" aria-label="Recurring cost estimates">
        <div className="card">
          <div className="stat-label">Est. Monthly Outflow</div>
          <div className="stat-value num text-red">{formatMoney(est.monthlyExpensePaise, cur, s)}</div>
        </div>
        <div className="card">
          <div className="stat-label">Est. Monthly Income</div>
          <div className="stat-value num text-green">{formatMoney(est.monthlyIncomePaise, cur, s)}</div>
        </div>
        <div className="card">
          <div className="stat-label">Active Rules</div>
          <div className="stat-value num">{vault.recurring.filter((r) => r.active).length}</div>
        </div>
        <div className="card">
          <div className="stat-label">Due Now</div>
          <div className="stat-value num text-accent">{dueRules.length}</div>
        </div>
      </section>

      {dueRules.length > 0 ? (
        <section className="card" style={{ borderColor: 'var(--accent)' }} aria-label="Due reminders">
          <div className="card-header">
            <h3 className="card-title">Due Reminders ({dueRules.length})</h3>
          </div>
          <div className="row-list">
            {dueRules.map((r) => (
              <div key={r.id} className="tx-row">
                <div className="tx-main">
                  <div className="tx-title">{r.name}</div>
                  <div className="tx-meta">
                    <span className="badge badge-warn">Due {r.nextDueDate}</span>
                    <span>{r.kind} &bull; {accMap.get(r.accountId)?.name || 'Account'}</span>
                  </div>
                </div>
                <div className="tx-right">
                  <strong className={`num ${r.txType === 'income' ? 'text-green' : 'text-red'}`}>
                    {formatMoney(r.amountPaise, cur, s, r.txType === 'income' ? '+' : '-')}
                  </strong>
                  <div className="tx-actions">
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => confirmOccurrence(r.id)}>
                      <Check size={14} aria-hidden="true" />
                      <span>Confirm & Log</span>
                    </button>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => skipOccurrence(r.id)}>
                      <SkipForward size={14} aria-hidden="true" />
                      <span>Skip</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card" aria-label="Add recurring payment or subscription">
        <div className="card-header">
          <h3 className="card-title">Add Recurring Rule</h3>
        </div>
        <form className="form-grid" onSubmit={handleAdd} noValidate>
          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="rec-name">Name</label>
              <input id="rec-name" type="text" placeholder="e.g., Rent, Spotify, Salary" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="rec-kind">Kind</label>
              <select id="rec-kind" value={kind} onChange={(e) => setKind(e.target.value as RecurringKind)}>
                <option value="subscription">Subscription</option>
                <option value="bill">Bill</option>
                <option value="salary">Regular Salary / Income</option>
                <option value="payment">Other Recurring Payment</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="rec-type">Flow</label>
              <select
                id="rec-type"
                value={txType}
                onChange={(e) => {
                  const next = e.target.value as TransactionType;
                  setTxType(next);
                  const first = vault.categories.find((c) => c.kind === next);
                  if (first) setCategoryId(first.id);
                }}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>

          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="rec-amt">Amount ({cur})</label>
              <input id="rec-amt" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="rec-cat">Category</label>
              <select id="rec-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {catsForType.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rec-acc">Payment Account</label>
              <select id="rec-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {vault.accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="rec-freq">Billing Frequency</label>
              <select id="rec-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom interval (days)</option>
              </select>
            </div>
            {frequency === 'custom' ? (
              <div className="field">
                <label htmlFor="rec-int">Every N Days</label>
                <input id="rec-int" type="number" min="1" step="1" value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} />
              </div>
            ) : null}
            <div className="field">
              <label htmlFor="rec-due">Next Payment Date</label>
              <input id="rec-due" type="date" value={nextDueDate} onChange={(e) => setNextDueDate(e.target.value)} required />
            </div>
          </div>

          {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}

          <button type="submit" className="btn btn-primary">
            <Plus size={16} aria-hidden="true" />
            <span>Add Recurring Schedule</span>
          </button>
        </form>
      </section>

      <section className="card" aria-label="Upcoming schedule">
        <div className="card-header">
          <h3 className="card-title">All Schedules & Subscriptions ({vault.recurring.length})</h3>
        </div>
        {vault.recurring.length === 0 ? (
          <div className="empty-state">
            <p>No recurring transactions or subscriptions added yet.</p>
          </div>
        ) : (
          <div className="row-list">
            {vault.recurring
              .slice()
              .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
              .map((r) => (
                <div key={r.id} className="tx-row">
                  <div className="tx-main">
                    <div className="tx-title">{r.name}</div>
                    <div className="tx-meta">
                      <span className={`badge ${r.active ? 'badge-green' : ''}`}>{r.active ? 'Active' : 'Paused'}</span>
                      <span>{r.frequency === 'custom' ? `Every ${r.intervalDays}d` : r.frequency}</span>
                      <span>&bull; {catMap.get(r.categoryId)?.name || 'Category'}</span>
                      <span>&bull; {accMap.get(r.accountId)?.name || 'Account'}</span>
                      <span>&bull; Next: {r.nextDueDate}</span>
                    </div>
                  </div>
                  <div className="tx-right">
                    <strong className={`num ${r.txType === 'income' ? 'text-green' : 'text-red'}`}>
                      {formatMoney(r.amountPaise, cur, s, r.txType === 'income' ? '+' : '-')}
                    </strong>
                    <div className="tx-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        aria-label={r.active ? 'Pause renewal' : 'Resume renewal'}
                        onClick={() =>
                          onMutate((draft) => {
                            const target = draft.recurring.find((x) => x.id === r.id);
                            if (target) target.active = !target.active;
                          }, r.active ? `Paused ${r.name}.` : `Resumed ${r.name}.`)
                        }
                      >
                        {r.active ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        aria-label={`Delete ${r.name}`}
                        onClick={() =>
                          onMutate((draft) => {
                            draft.recurring = draft.recurring.filter((x) => x.id !== r.id);
                          }, `Deleted "${r.name}".`)
                        }
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}

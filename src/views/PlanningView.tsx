import { useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { addDays, formatMonthLabel, getLocalDateStr, getLocalMonthStr, getMonthRange, isValidDateStr, isValidMonthStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { computeNetWorth } from '../core/finance';
import { formatMoney, toMinorUnits } from '../core/money';
import type { TrezvaVault } from '../core/types';

interface PlanningViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

export function PlanningView({ vault, onMutate }: PlanningViewProps) {
  const cur = vault.profile.currency;
  const s = vault.settings;
  const today = getLocalDateStr();

  // Financial Calendar state
  const [calMonth, setCalMonth] = useState(getLocalMonthStr());
  const [selectedDay, setSelectedDay] = useState(today);
  const { daysInMonth } = getMonthRange(calMonth);
  const firstDayOffset = new Date(Number(calMonth.slice(0, 4)), Number(calMonth.slice(5, 7)) - 1, 1).getDay();

  // Net worth form
  const [nwName, setNwName] = useState('');
  const [nwKind, setNwKind] = useState<'asset' | 'liability'>('asset');
  const [nwCat, setNwCat] = useState('Investments');
  const [nwVal, setNwVal] = useState('');
  const [nwNotes, setNwNotes] = useState('');
  const netWorth = computeNetWorth(vault);

  // No-spend challenge form
  const [chName, setChName] = useState('');
  const [chStart, setChStart] = useState(today);
  const [chEnd, setChEnd] = useState(addDays(today, 6));

  const dayTx = vault.transactions.filter((t) => t.date === selectedDay);
  const dayDue = vault.recurring.filter((r) => r.active && r.nextDueDate === selectedDay);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Calendar, Challenges & Net Worth</h2>
          <p className="muted">Plan bills on a calendar, run no-spend challenges, and track estimated net worth</p>
        </div>
      </div>

      {/* A. Financial Calendar */}
      <section className="card" aria-label="Financial calendar">
        <div className="card-header">
          <h3 className="card-title">Financial Calendar — {formatMonthLabel(calMonth)}</h3>
          <div style={{ width: 165 }}>
            <label htmlFor="cal-month-inp" className="sr-only">Calendar Month</label>
            <input
              id="cal-month-inp"
              type="month"
              value={calMonth}
              onChange={(e) => {
                if (isValidMonthStr(e.target.value)) {
                  setCalMonth(e.target.value);
                  setSelectedDay(`${e.target.value}-01`);
                }
              }}
            />
          </div>
        </div>

        <div className="cal-grid" style={{ marginBottom: 6 }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="muted" style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: 700 }}>{d}</div>
          ))}
        </div>
        <div className="cal-grid">
          {Array.from({ length: firstDayOffset }, (_, i) => (
            <div key={`blank_${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const dayNum = idx + 1;
            const dStr = `${calMonth}-${String(dayNum).padStart(2, '0')}`;
            const daySpent = vault.transactions
              .filter((t) => t.date === dStr && t.type === 'expense')
              .reduce((sum, t) => sum + t.amountPaise, 0);
            const hasDue = vault.recurring.some((r) => r.active && r.nextDueDate === dStr);
            return (
              <button
                key={dStr}
                type="button"
                className={`cal-cell ${selectedDay === dStr ? 'active' : ''}`}
                onClick={() => setSelectedDay(dStr)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <strong className="num">{dayNum}</strong>
                  {hasDue ? <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)' }} /> : null}
                </div>
                {daySpent > 0 ? (
                  <span className="num text-red" style={{ fontSize: '0.68rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                    -{formatMoney(daySpent, cur, { currencyDecimals: 'whole' })}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <strong style={{ fontSize: '0.9rem' }}>Activity on {selectedDay}</strong>
          {dayTx.length === 0 && dayDue.length === 0 ? (
            <p className="muted" style={{ marginTop: 4 }}>No transactions or bills scheduled for {selectedDay}.</p>
          ) : (
            <div className="row-list" style={{ marginTop: 6 }}>
              {dayDue.map((r) => (
                <div key={r.id} className="tx-row">
                  <span><strong>Due Bill:</strong> {r.name}</span>
                  <strong className="num text-accent">{formatMoney(r.amountPaise, cur, s)}</strong>
                </div>
              ))}
              {dayTx.map((t) => (
                <div key={t.id} className="tx-row">
                  <span>{t.description}</span>
                  <strong className={`num ${t.type === 'income' ? 'text-green' : 'text-red'}`}>
                    {formatMoney(t.amountPaise, t.currency, s, t.type === 'income' ? '+' : '-')}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="grid-2">
        {/* C. No-Spend Challenges */}
        <section className="card stack" aria-label="No-spend challenges">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h3 className="card-title">No-Spend Challenges</h3>
          </div>
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!chName.trim() || !isValidDateStr(chStart) || !isValidDateStr(chEnd)) return;
              await onMutate((draft) => {
                draft.challenges.push({
                  id: generateId('ch'),
                  name: chName.trim(),
                  startDate: chStart,
                  endDate: chEnd,
                  completedDates: [],
                  notes: ''
                });
              }, `Created challenge "${chName.trim()}".`);
              setChName('');
            }}
          >
            <div className="field">
              <label htmlFor="ch-name">Challenge Name</label>
              <input id="ch-name" type="text" placeholder="e.g., Zero Impulse Week" value={chName} onChange={(e) => setChName(e.target.value)} required />
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="ch-s">Start</label>
                <input id="ch-s" type="date" value={chStart} onChange={(e) => setChStart(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="ch-e">End</label>
                <input id="ch-e" type="date" value={chEnd} onChange={(e) => setChEnd(e.target.value)} required />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" /> Start Challenge
            </button>
          </form>

          {vault.challenges.length === 0 ? (
            <div className="empty-state"><p>No challenges active yet.</p></div>
          ) : (
            <div className="row-list">
              {vault.challenges.map((ch) => {
                const doneToday = ch.completedDates.includes(today);
                return (
                  <div key={ch.id} className="tx-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{ch.name}</strong>
                      <span className="badge badge-green num">{ch.completedDates.length} days completed</span>
                    </div>
                    <div className="muted">{ch.startDate} to {ch.endDate}</div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${doneToday ? 'btn-green' : 'btn-primary'}`}
                        onClick={() =>
                          onMutate((draft) => {
                            const item = draft.challenges.find((x) => x.id === ch.id);
                            if (!item) return;
                            if (item.completedDates.includes(today)) {
                              item.completedDates = item.completedDates.filter((d) => d !== today);
                            } else {
                              item.completedDates.push(today);
                            }
                          }, doneToday ? 'Unmarked today.' : 'Marked today as a no-spend day!')
                        }
                      >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>{doneToday ? 'Completed Today' : 'Mark Today Complete'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        aria-label="Delete challenge"
                        onClick={() =>
                          onMutate((draft) => {
                            draft.challenges = draft.challenges.filter((x) => x.id !== ch.id);
                          }, 'Challenge deleted.')
                        }
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* E. Net Worth Overview */}
        <section className="card stack" aria-label="Net worth overview">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h3 className="card-title">Net Worth Overview</h3>
            <span className="badge">Accounts + Manual Estimates</span>
          </div>

          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="stat-tile">
              <div className="stat-label">Verified Account Balances</div>
              <div className="stat-value num text-green">{formatMoney(netWorth.verifiedCashAndBankPaise, cur, s)}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Est. Net Worth</div>
              <div className={`stat-value num ${netWorth.estimatedNetWorthPaise >= 0 ? 'text-green' : 'text-red'}`}>
                {formatMoney(netWorth.estimatedNetWorthPaise, cur, s)}
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Manual Assets (Estimate)</div>
              <div className="stat-value num">{formatMoney(netWorth.manualAssetsPaise, cur, s)}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Manual Liabilities (Estimate)</div>
              <div className="stat-value num text-red">{formatMoney(netWorth.manualLiabilitiesPaise, cur, s)}</div>
            </div>
          </div>

          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              const paise = toMinorUnits(nwVal);
              if (!nwName.trim() || paise < 0) return;
              await onMutate((draft) => {
                draft.netWorthItems.push({
                  id: generateId('nw'),
                  name: nwName.trim(),
                  kind: nwKind,
                  category: nwCat,
                  valuePaise: paise,
                  notes: nwNotes.trim(),
                  updatedAt: today
                });
              }, `Added manual ${nwKind} estimate.`);
              setNwName('');
              setNwVal('');
              setNwNotes('');
            }}
          >
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="nw-name">Asset / Liability Name</label>
                <input id="nw-name" type="text" placeholder="e.g., PPF, Car Loan" value={nwName} onChange={(e) => setNwName(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="nw-kind">Type</label>
                <select id="nw-kind" value={nwKind} onChange={(e) => setNwKind(e.target.value as 'asset' | 'liability')}>
                  <option value="asset">Asset (Manual Estimate)</option>
                  <option value="liability">Liability (Manual Estimate)</option>
                </select>
              </div>
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="nw-val">Value ({cur})</label>
                <input id="nw-val" type="number" min="0" step="0.01" value={nwVal} onChange={(e) => setNwVal(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="nw-cat">Category</label>
                <input id="nw-cat" type="text" value={nwCat} onChange={(e) => setNwCat(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Add Manual Item</button>
          </form>

          {vault.netWorthItems.length > 0 ? (
            <div className="row-list">
              {vault.netWorthItems.map((item) => (
                <div key={item.id} className="tx-row">
                  <div className="tx-main">
                    <div className="tx-title">{item.name}</div>
                    <div className="tx-meta">
                      <span className="badge">{item.kind === 'asset' ? 'Manual Asset' : 'Manual Liability'}</span>
                      <span>{item.category}</span>
                    </div>
                  </div>
                  <div className="tx-right">
                    <strong className={`num ${item.kind === 'asset' ? 'text-green' : 'text-red'}`}>
                      {formatMoney(item.valuePaise, cur, s)}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      aria-label={`Delete ${item.name}`}
                      onClick={() =>
                        onMutate((draft) => {
                          draft.netWorthItems = draft.netWorthItems.filter((x) => x.id !== item.id);
                        }, 'Net worth item deleted.')
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

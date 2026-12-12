import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ResponsiveBarChart } from '../components/Charts';
import { addDays, formatMonthLabel, getLocalDateStr, getLocalMonthStr, isValidDateStr, parseLocalDate } from '../core/dates';
import { generateId } from '../core/defaults';
import { formatMoney, toMinorUnits } from '../core/money';
import type { TrezvaVault } from '../core/types';

interface CigarettesViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

export function CigarettesView({ vault, onMutate }: CigarettesViewProps) {
  const cur = vault.profile.currency;
  const s = vault.settings;
  const today = getLocalDateStr();
  const curMonth = getLocalMonthStr();
  const limit = s.cigDailyLimit || 0;

  const [count, setCount] = useState('1');
  const [cost, setCost] = useState('');
  const [accountId, setAccountId] = useState(vault.accounts[0]?.id || 'acc_cash');
  const [date, setDate] = useState(today);
  const [err, setErr] = useState('');

  let todayCount = 0;
  let todayCost = 0;
  let monthCount = 0;
  let monthCost = 0;
  const dailyMap = new Map<string, number>();

  for (const c of vault.cigarettes) {
    dailyMap.set(c.date, (dailyMap.get(c.date) ?? 0) + c.count);
    if (c.date === today) {
      todayCount += c.count;
      todayCost += c.costPaise;
    }
    if (c.date.startsWith(curMonth)) {
      monthCount += c.count;
      monthCost += c.costPaise;
    }
  }

  const dayOfMonth = Math.max(1, new Date().getDate());
  const avgPerDay = Math.round((monthCount / dayOfMonth) * 10) / 10;

  const sevenDays = Array.from({ length: 7 }, (_, i) => {
    const dStr = addDays(today, i - 6);
    const cnt = dailyMap.get(dStr) ?? 0;
    return {
      label: parseLocalDate(dStr).toLocaleDateString('en-IN', { weekday: 'short' }),
      value: cnt,
      tooltip: `${dStr}: ${cnt} cigarettes`
    };
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const n = parseInt(count, 10);
    const costPaise = toMinorUnits(cost || '0');
    if (!Number.isInteger(n) || n < 1) {
      setErr('Cigarette count must be at least 1.');
      return;
    }
    if (costPaise < 0) {
      setErr('Cost cannot be negative.');
      return;
    }
    if (!isValidDateStr(date)) {
      setErr('Enter a valid date.');
      return;
    }
    const ok = await onMutate((draft) => {
      draft.cigarettes.push({
        id: generateId('cig'),
        count: n,
        costPaise,
        accountId,
        date
      });
    }, 'Logged cigarette entry.');
    if (ok) setCost('');
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Cigarette & Habit Tracker</h2>
          <p className="muted">Track daily consumption, spending, and daily limit alerts</p>
        </div>
      </div>

      {limit > 0 && todayCount > limit ? (
        <div className="banner banner-danger" role="alert">
          <strong>Daily limit exceeded: {todayCount} / {limit} cigarettes logged today.</strong>
        </div>
      ) : null}

      <section className="kpi-grid" aria-label="Cigarette metrics">
        <div className="card">
          <div className="stat-label">Today Count</div>
          <div className={`stat-value num ${limit > 0 && todayCount > limit ? 'text-red' : ''}`}>{todayCount}</div>
        </div>
        <div className="card">
          <div className="stat-label">Today Spending</div>
          <div className="stat-value num text-red">{formatMoney(todayCost, cur, s)}</div>
        </div>
        <div className="card">
          <div className="stat-label">{formatMonthLabel(curMonth)} Count</div>
          <div className="stat-value num">{monthCount} ({avgPerDay}/day)</div>
        </div>
        <div className="card">
          <div className="stat-label">{formatMonthLabel(curMonth)} Cost</div>
          <div className="stat-value num text-red">{formatMoney(monthCost, cur, s)}</div>
        </div>
      </section>

      <div className="grid-2">
        <section className="card" aria-label="Seven day cigarette chart">
          <div className="card-header">
            <h3 className="card-title">7-Day Consumption</h3>
            {limit > 0 ? <span className="badge">Limit: {limit}/day</span> : null}
          </div>
          <ResponsiveBarChart
            items={sevenDays}
            ariaLabel="Seven day cigarette count chart"
            limitValue={limit}
          />
        </section>

        <section className="card" aria-label="Log cigarettes">
          <div className="card-header">
            <h3 className="card-title">Log Entry</h3>
          </div>
          <form className="form-grid" onSubmit={handleAdd} noValidate>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="cig-n">Count</label>
                <input id="cig-n" type="number" min="1" step="1" value={count} onChange={(e) => setCount(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="cig-c">Cost ({cur})</label>
                <input id="cig-c" type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} required />
              </div>
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="cig-acc">Account</label>
                <select id="cig-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  {vault.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cig-d">Date</label>
                <input id="cig-d" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
            </div>
            {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}
            <button type="submit" className="btn btn-primary">Add Log</button>
          </form>
        </section>
      </div>

      <section className="card" aria-label="Cigarette log history">
        <div className="card-header">
          <h3 className="card-title">Log Entries ({vault.cigarettes.length})</h3>
        </div>
        {vault.cigarettes.length === 0 ? (
          <div className="empty-state"><p>No cigarette logs recorded.</p></div>
        ) : (
          <div className="row-list">
            {vault.cigarettes.slice().sort((a, b) => b.date.localeCompare(a.date)).map((c) => (
              <div key={c.id} className="tx-row">
                <div className="tx-main">
                  <div className="tx-title">{c.count} {c.count === 1 ? 'cigarette' : 'cigarettes'}</div>
                  <div className="tx-meta">{c.date}</div>
                </div>
                <div className="tx-right">
                  <strong className="num text-red">{formatMoney(c.costPaise, cur, s, '-')}</strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    aria-label="Delete log"
                    onClick={() =>
                      onMutate((draft) => {
                        draft.cigarettes = draft.cigarettes.filter((x) => x.id !== c.id);
                      }, 'Cigarette log deleted.')
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

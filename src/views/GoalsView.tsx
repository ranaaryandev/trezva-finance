import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../components/Modal';
import { addDays, getLocalDateStr, isValidDateStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { computeGoalProgress } from '../core/finance';
import { formatMoney, toMinorUnits } from '../core/money';
import type { SavingsGoal, TrezvaVault } from '../core/types';

interface GoalsViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

export function GoalsView({ vault, onMutate }: GoalsViewProps) {
  const cur = vault.profile.currency;
  const s = vault.settings;

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState(addDays(getLocalDateStr(), 180));
  const [accountId, setAccountId] = useState(vault.accounts[0]?.id || 'acc_bank');
  const [err, setErr] = useState('');

  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAmt, setContribAmt] = useState('');
  const [contribNote, setContribNote] = useState('');

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!name.trim()) {
      setErr('Enter a goal name.');
      return;
    }
    const targetPaise = toMinorUnits(target);
    if (targetPaise <= 0) {
      setErr('Enter a valid target amount greater than zero.');
      return;
    }
    if (!isValidDateStr(targetDate)) {
      setErr('Enter a valid target date.');
      return;
    }
    const ok = await onMutate((draft) => {
      draft.goals.push({
        id: generateId('goal'),
        name: name.trim(),
        targetPaise,
        savedPaise: 0,
        targetDate,
        accountId,
        contributions: [],
        createdAt: getLocalDateStr()
      });
    }, `Created savings goal "${name.trim()}".`);
    if (ok) {
      setName('');
      setTarget('');
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const paise = toMinorUnits(contribAmt);
    if (paise <= 0) return;

    const ok = await onMutate((draft) => {
      const g = draft.goals.find((x) => x.id === contribGoal.id);
      if (!g) return;
      g.savedPaise += paise;
      g.contributions.push({
        id: generateId('gc'),
        amountPaise: paise,
        date: getLocalDateStr(),
        note: contribNote.trim() || 'Contribution'
      });
    }, `Added ${formatMoney(paise, cur, s)} toward "${contribGoal.name}".`);

    if (ok) {
      setContribGoal(null);
      setContribAmt('');
      setContribNote('');
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Savings Goals</h2>
          <p className="muted">Set targets, track contributions, and calculate required periodic savings</p>
        </div>
      </div>

      <section className="card" aria-label="Create savings goal">
        <div className="card-header">
          <h3 className="card-title">Create Savings Goal</h3>
        </div>
        <form className="form-grid" onSubmit={handleCreateGoal} noValidate>
          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="goal-name">Goal Name</label>
              <input id="goal-name" type="text" placeholder="e.g., Emergency Fund, Laptop" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="goal-target">Target Amount ({cur})</label>
              <input id="goal-target" type="number" step="0.01" min="1" value={target} onChange={(e) => setTarget(e.target.value)} required />
            </div>
          </div>
          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="goal-date">Target Date</label>
              <input id="goal-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="goal-acc">Linked Account</label>
              <select id="goal-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {vault.accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          </div>
          {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}
          <button type="submit" className="btn btn-primary">
            <Plus size={16} aria-hidden="true" />
            <span>Create Goal</span>
          </button>
        </form>
      </section>

      {vault.goals.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <p>No savings goals yet. Create your first goal above to track progress.</p>
          </div>
        </section>
      ) : (
        <section className="grid-2" aria-label="Savings goals list">
          {vault.goals.map((g) => {
            const p = computeGoalProgress(g);
            return (
              <div key={g.id} className="card stack">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <strong className="card-title">{g.name}</strong>
                  <span className={`badge num ${p.completed ? 'badge-green' : 'badge-warn'}`}>
                    {p.pct}%
                  </span>
                </div>

                <div className="num" style={{ fontSize: '0.92rem' }}>
                  Saved: <strong>{formatMoney(g.savedPaise, cur, s)}</strong> of {formatMoney(g.targetPaise, cur, s)}
                </div>

                <div className="bar-track">
                  <div className={`bar-fill ${p.completed ? 'green' : ''}`} style={{ width: `${p.pct}%` }} />
                </div>

                <div className="muted num" style={{ fontSize: '0.82rem' }}>
                  {p.completed
                    ? 'Goal reached!'
                    : `Remaining: ${formatMoney(p.remainingPaise, cur, s)} · Target ${g.targetDate} · Need ~${formatMoney(p.requiredPerMonthPaise, cur, s)}/mo (${formatMoney(p.requiredPerDayPaise, cur, s)}/day)`}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => { setContribGoal(g); setContribAmt(''); setContribNote(''); }}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Add Contribution</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    aria-label={`Delete ${g.name}`}
                    onClick={() =>
                      onMutate((draft) => {
                        draft.goals = draft.goals.filter((x) => x.id !== g.id);
                      }, `Deleted goal "${g.name}".`)
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      <Modal open={!!contribGoal} title={`Contribute to ${contribGoal?.name || ''}`} onClose={() => setContribGoal(null)}>
        <form className="form-grid" onSubmit={handleContribute}>
          <div className="field">
            <label htmlFor="gc-amt">Contribution Amount ({cur})</label>
            <input id="gc-amt" type="number" step="0.01" min="1" value={contribAmt} onChange={(e) => setContribAmt(e.target.value)} required autoFocus />
          </div>
          <div className="field">
            <label htmlFor="gc-note">Note</label>
            <input id="gc-note" type="text" placeholder="e.g., Monthly transfer" value={contribNote} onChange={(e) => setContribNote(e.target.value)} />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setContribGoal(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Contribution</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

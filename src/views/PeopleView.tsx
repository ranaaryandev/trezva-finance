import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '../components/Modal';
import { getLocalDateStr, isValidDateStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { computePeopleSummaries, type PersonSummary } from '../core/finance';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../core/money';
import type { PersonDirection, TrezvaVault } from '../core/types';

interface PeopleViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

const DIR_META: Record<PersonDirection, { label: string; hint: string }> = {
  spent_on_them: { label: 'I spent on them', hint: 'Informational shared entry: increases what they owe you, does not change account cash.' },
  they_spent_on_me: { label: 'They spent on me', hint: 'Informational shared entry: increases what you owe them, does not change account cash.' },
  lent: { label: 'I lent them money', hint: 'Subtracts cash from selected account and increases what they owe you.' },
  borrowed: { label: 'I took money from them', hint: 'Adds cash to selected account and increases what you owe them.' },
  pocket_money: { label: 'Pocket money (no return)', hint: 'Adds cash to selected account. Never affects owed balance.' }
};

export function PeopleView({ vault, onMutate }: PeopleViewProps) {
  const cur = vault.profile.currency;
  const s = vault.settings;
  const summaries = computePeopleSummaries(vault.people);

  const [who, setWho] = useState('');
  const [dir, setDir] = useState<PersonDirection>('spent_on_them');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(vault.accounts[0]?.id || 'acc_cash');
  const [date, setDate] = useState(getLocalDateStr());
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const [search, setSearch] = useState('');
  const [expandedKey, setExpandedKey] = useState<Record<string, boolean>>({});
  const [settleTarget, setSettleTarget] = useState<PersonSummary | null>(null);
  const [settleAmt, setSettleAmt] = useState('');
  const [settleMode, setSettleMode] = useState<'cash' | 'informational'>('cash');

  const peopleOweMe = summaries.filter((p) => p.balancePaise > 0).reduce((a, b) => a + b.balancePaise, 0);
  const iOwePeople = summaries.filter((p) => p.balancePaise < 0).reduce((a, b) => a + Math.abs(b.balancePaise), 0);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!who.trim()) {
      setErr('Enter a person name.');
      return;
    }
    const paise = toMinorUnits(amount);
    if (paise <= 0) {
      setErr('Enter a valid amount greater than zero.');
      return;
    }
    if (!isValidDateStr(date)) {
      setErr('Enter a valid date.');
      return;
    }
    const ok = await onMutate((draft) => {
      draft.people.push({
        id: generateId('ppl'),
        who: who.trim(),
        dir,
        amountPaise: paise,
        accountId,
        note: note.trim(),
        date
      });
    }, `Added people entry for ${who.trim()}.`);
    if (ok) {
      setAmount('');
      setNote('');
    }
  };

  const filtered = summaries.filter((p) => !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">People & Shared Ledger</h2>
          <p className="muted">Track split bills, loans, repayments, and pocket money separately from core spending</p>
        </div>
      </div>

      <section className="kpi-grid" aria-label="People balance totals">
        <div className="card">
          <div className="stat-label">People Owe Me</div>
          <div className="stat-value num text-green">{formatMoney(peopleOweMe, cur, s)}</div>
        </div>
        <div className="card">
          <div className="stat-label">I Owe People</div>
          <div className="stat-value num text-red">{formatMoney(iOwePeople, cur, s)}</div>
        </div>
      </section>

      <section className="card" aria-label="Add people entry">
        <div className="card-header">
          <h3 className="card-title">Log Shared or Cash Entry</h3>
        </div>
        <form className="form-grid" onSubmit={handleAdd} noValidate>
          <datalist id="trezva-people-list">
            {summaries.map((p) => <option key={p.key} value={p.name} />)}
          </datalist>
          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="ppl-who">Person Name</label>
              <input id="ppl-who" type="text" list="trezva-people-list" value={who} onChange={(e) => setWho(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="ppl-dir">Entry Type</label>
              <select id="ppl-dir" value={dir} onChange={(e) => setDir(e.target.value as PersonDirection)}>
                {(Object.keys(DIR_META) as PersonDirection[]).map((k) => (
                  <option key={k} value={k}>{DIR_META[k].label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="muted">{DIR_META[dir].hint}</div>
          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="ppl-amt">Amount ({cur})</label>
              <input id="ppl-amt" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="ppl-acc">Account</label>
              <select id="ppl-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {vault.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ppl-date">Date</label>
              <input id="ppl-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ppl-note">Note</label>
            <input id="ppl-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}
          <button type="submit" className="btn btn-primary">Add Entry</button>
        </form>
      </section>

      <section className="card" aria-label="People balances">
        <div className="card-header">
          <h3 className="card-title">People ({filtered.length})</h3>
          <div style={{ width: 220 }}>
            <label htmlFor="ppl-search" className="sr-only">Search people</label>
            <input id="ppl-search" type="search" placeholder="Search person..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <p>No people entries yet.</p>
          </div>
        ) : (
          <div className="row-list">
            {filtered.map((ps) => {
              const isOpen = !!expandedKey[ps.key];
              return (
                <div key={ps.key} className="card" style={{ background: 'var(--surface-muted)' }}>
                  <div className="card-header">
                    <strong>{ps.name}</strong>
                    <span className={`badge num ${ps.balancePaise > 0 ? 'badge-green' : ps.balancePaise < 0 ? 'badge-red' : ''}`}>
                      {ps.balancePaise > 0
                        ? `Owes me ${formatMoney(ps.balancePaise, cur, s)}`
                        : ps.balancePaise < 0
                          ? `I owe ${formatMoney(Math.abs(ps.balancePaise), cur, s)}`
                          : 'Settled'}
                    </span>
                  </div>
                  <div className="muted num" style={{ fontSize: '0.82rem', marginBottom: 8 }}>
                    Given: {formatMoney(ps.givenTotalPaise, cur, s)} &bull; Received: {formatMoney(ps.receivedTotalPaise, cur, s)} &bull; Pocket money: {formatMoney(ps.pocketMoneyPaise, cur, s)}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => setExpandedKey((prev) => ({ ...prev, [ps.key]: !isOpen }))}
                    >
                      {isOpen ? `Hide History (${ps.entries.length})` : `History (${ps.entries.length})`}
                    </button>
                    {ps.balancePaise !== 0 ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setSettleTarget(ps);
                          setSettleAmt(String(fromMinorUnits(Math.abs(ps.balancePaise))));
                          setSettleMode('cash');
                        }}
                      >
                        Settle Up
                      </button>
                    ) : null}
                  </div>
                  {isOpen ? (
                    <div className="row-list" style={{ marginTop: 10 }}>
                      {ps.entries.map((entry) => (
                        <div key={entry.id} className="tx-row" style={{ background: 'var(--surface)' }}>
                          <div className="tx-main">
                            <div className="tx-title">{DIR_META[entry.dir].label}</div>
                            <div className="tx-meta">
                              <span>{entry.date}</span>
                              {entry.note ? <span>&bull; {entry.note}</span> : null}
                            </div>
                          </div>
                          <div className="tx-right">
                            <strong className="num">{formatMoney(entry.amountPaise, cur, s)}</strong>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              aria-label="Delete entry"
                              onClick={() =>
                                onMutate((draft) => {
                                  draft.people = draft.people.filter((x) => x.id !== entry.id);
                                }, 'People entry deleted.')
                              }
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={!!settleTarget} title={`Settle with ${settleTarget?.name || ''}`} onClose={() => setSettleTarget(null)}>
        {settleTarget ? (
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              const paise = toMinorUnits(settleAmt);
              if (paise <= 0) return;
              const owedToMe = settleTarget.balancePaise > 0;
              const chosenDir: PersonDirection =
                settleMode === 'cash'
                  ? owedToMe ? 'borrowed' : 'lent'
                  : owedToMe ? 'they_spent_on_me' : 'spent_on_them';
              await onMutate((draft) => {
                draft.people.push({
                  id: generateId('ppl'),
                  who: settleTarget.name,
                  dir: chosenDir,
                  amountPaise: paise,
                  accountId: draft.accounts[0]?.id || 'acc_cash',
                  note: settleMode === 'cash' ? 'Settlement' : 'Settlement (informational)',
                  date: getLocalDateStr()
                });
              }, `Recorded settlement for ${settleTarget.name}.`);
              setSettleTarget(null);
            }}
          >
            <div className="field">
              <label htmlFor="settle-amt">Settlement Amount ({cur})</label>
              <input id="settle-amt" type="number" step="0.01" min="0.01" value={settleAmt} onChange={(e) => setSettleAmt(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="settle-mode">Method</label>
              <select id="settle-mode" value={settleMode} onChange={(e) => setSettleMode(e.target.value as 'cash' | 'informational')}>
                <option value="cash">Cash settlement (updates account balance)</option>
                <option value="informational">Write-off / informational (no cash change)</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setSettleTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Record Settlement</button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}

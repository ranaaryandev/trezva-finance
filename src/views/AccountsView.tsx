import { useState } from 'react';
import { ArrowRightLeft, Plus, Trash2 } from 'lucide-react';
import { getLocalDateStr, isValidDateStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { computeAccountBalances } from '../core/finance';
import { CURRENCY_META, formatMoney, fromMinorUnits, toMinorUnits } from '../core/money';
import type { AccountType, CurrencyCode, TrezvaVault } from '../core/types';

interface AccountsViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

const ACCOUNT_TYPES: Array<{ id: AccountType; label: string }> = [
  { id: 'cash', label: 'Cash' },
  { id: 'bank', label: 'Bank Account' },
  { id: 'savings', label: 'Savings Account' },
  { id: 'credit', label: 'Credit Card' },
  { id: 'wallet', label: 'Digital Wallet' },
  { id: 'custom', label: 'Custom Account' }
];

export function AccountsView({ vault, onMutate }: AccountsViewProps) {
  const balances = computeAccountBalances(vault);
  const s = vault.settings;

  // New Account Form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accCur, setAccCur] = useState<CurrencyCode>(vault.profile.currency);
  const [accInit, setAccInit] = useState('0');
  const [accErr, setAccErr] = useState('');

  // Transfer Form
  const [fromId, setFromId] = useState(vault.accounts[0]?.id || '');
  const [toId, setToId] = useState(vault.accounts[1]?.id || vault.accounts[0]?.id || '');
  const [trAmt, setTrAmt] = useState('');
  const [trDate, setTrDate] = useState(getLocalDateStr());
  const [trNotes, setTrNotes] = useState('');
  const [trErr, setTrErr] = useState('');

  // Balance Adjust State
  const [adjTargetId, setAdjTargetId] = useState(vault.accounts[0]?.id || '');
  const [adjDesired, setAdjDesired] = useState('');

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccErr('');
    if (!accName.trim()) {
      setAccErr('Enter an account name.');
      return;
    }
    const initPaise = toMinorUnits(accInit || '0');
    const ok = await onMutate((draft) => {
      draft.accounts.push({
        id: generateId('acc'),
        name: accName.trim(),
        type: accType,
        initialBalancePaise: initPaise,
        adjustmentPaise: 0,
        currency: accCur,
        archived: false,
        createdAt: getLocalDateStr()
      });
    }, `Account "${accName.trim()}" added.`);
    if (ok) {
      setAccName('');
      setAccInit('0');
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrErr('');
    if (!fromId || !toId || fromId === toId) {
      setTrErr('Choose two different accounts.');
      return;
    }
    const paise = toMinorUnits(trAmt);
    if (paise <= 0) {
      setTrErr('Enter a valid transfer amount greater than zero.');
      return;
    }
    if (!isValidDateStr(trDate)) {
      setTrErr('Enter a valid transfer date.');
      return;
    }
    const ok = await onMutate((draft) => {
      draft.transfers.push({
        id: generateId('tr'),
        fromAccountId: fromId,
        toAccountId: toId,
        amountPaise: paise,
        date: trDate,
        notes: trNotes.trim(),
        createdAt: getLocalDateStr()
      });
    }, 'Account transfer recorded (excluded from income/expense totals).');
    if (ok) {
      setTrAmt('');
      setTrNotes('');
    }
  };

  const handleSetBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    const desiredPaise = toMinorUnits(adjDesired);
    if (!adjTargetId) return;
    await onMutate((draft) => {
      const acc = draft.accounts.find((a) => a.id === adjTargetId);
      if (!acc) return;
      const prevAdj = acc.adjustmentPaise;
      acc.adjustmentPaise = 0;
      const freshMap = computeAccountBalances(draft);
      const computedBeforeAdj = freshMap.get(acc.id) ?? 0;
      acc.adjustmentPaise = desiredPaise - computedBeforeAdj;
      if (!Number.isInteger(acc.adjustmentPaise)) acc.adjustmentPaise = prevAdj;
    }, 'Account balance adjusted without overwriting history.');
    setAdjDesired('');
  };

  const accMap = new Map(vault.accounts.map((a) => [a.id, a]));

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Accounts & Transfers</h2>
          <p className="muted">Track cash, bank accounts, savings, credit cards, and wallets with zero transfer double-counting</p>
        </div>
      </div>

      {/* Account Cards */}
      <section className="grid-3" aria-label="Account balances">
        {vault.accounts.map((acc) => {
          const bal = balances.get(acc.id) ?? 0;
          return (
            <div key={acc.id} className="card">
              <div className="card-header">
                <strong className="card-title">{acc.name}</strong>
                <span className="badge">{ACCOUNT_TYPES.find((t) => t.id === acc.type)?.label || acc.type}</span>
              </div>
              <div className={`stat-value num ${bal >= 0 ? 'text-green' : 'text-red'}`}>
                {formatMoney(bal, acc.currency, s)}
              </div>
              <div className="muted num" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                Opening: {formatMoney(acc.initialBalancePaise, acc.currency, s)}
                {acc.adjustmentPaise !== 0 ? ` · Adj: ${formatMoney(acc.adjustmentPaise, acc.currency, s, acc.adjustmentPaise >= 0 ? '+' : '-')}` : ''}
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid-2">
        {/* Transfer Form */}
        <section className="card" aria-label="Transfer between accounts">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ArrowRightLeft size={17} className="text-accent" aria-hidden="true" />
              <span>Transfer Funds</span>
            </h3>
          </div>
          <form className="form-grid" onSubmit={handleTransfer} noValidate>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="tr-from">From Account</label>
                <select id="tr-from" value={fromId} onChange={(e) => setFromId(e.target.value)}>
                  {vault.accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({formatMoney(balances.get(a.id) ?? 0, a.currency, s)})</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tr-to">To Account</label>
                <select id="tr-to" value={toId} onChange={(e) => setToId(e.target.value)}>
                  {vault.accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({formatMoney(balances.get(a.id) ?? 0, a.currency, s)})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="tr-amt">Amount</label>
                <input id="tr-amt" type="number" step="0.01" min="0.01" value={trAmt} onChange={(e) => setTrAmt(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="tr-date">Date</label>
                <input id="tr-date" type="date" value={trDate} onChange={(e) => setTrDate(e.target.value)} required />
              </div>
            </div>

            <div className="field">
              <label htmlFor="tr-notes">Notes</label>
              <input id="tr-notes" type="text" placeholder="e.g., ATM withdrawal, Credit card bill" value={trNotes} onChange={(e) => setTrNotes(e.target.value)} />
            </div>

            {trErr ? <div className="banner banner-danger" role="alert">{trErr}</div> : null}

            <button type="submit" className="btn btn-primary">Record Transfer</button>
          </form>
        </section>

        {/* Add Account + Balance Reconciliation */}
        <div className="stack">
          <section className="card" aria-label="Create new account">
            <div className="card-header">
              <h3 className="card-title">Add Account</h3>
            </div>
            <form className="form-grid" onSubmit={handleAddAccount} noValidate>
              <div className="form-row form-row-2">
                <div className="field">
                  <label htmlFor="acc-name">Account Name</label>
                  <input id="acc-name" type="text" placeholder="e.g., SBI Savings, Paytm" value={accName} onChange={(e) => setAccName(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="acc-type">Account Type</label>
                  <select id="acc-type" value={accType} onChange={(e) => setAccType(e.target.value as AccountType)}>
                    {ACCOUNT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row form-row-2">
                <div className="field">
                  <label htmlFor="acc-cur">Currency</label>
                  <select id="acc-cur" value={accCur} onChange={(e) => setAccCur(e.target.value as CurrencyCode)}>
                    {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                      <option key={code} value={code}>{code}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="acc-init">Initial Balance</label>
                  <input id="acc-init" type="number" step="0.01" value={accInit} onChange={(e) => setAccInit(e.target.value)} />
                </div>
              </div>
              {accErr ? <div className="banner banner-danger" role="alert">{accErr}</div> : null}
              <button type="submit" className="btn btn-primary">
                <Plus size={16} aria-hidden="true" />
                <span>Create Account</span>
              </button>
            </form>
          </section>

          <section className="card" aria-label="Manual cash or account reconciliation">
            <div className="card-header">
              <h3 className="card-title">Reconcile / Adjust Balance</h3>
            </div>
            <form className="form-row form-row-3" style={{ alignItems: 'end' }} onSubmit={handleSetBalance}>
              <div className="field">
                <label htmlFor="adj-acc">Account</label>
                <select id="adj-acc" value={adjTargetId} onChange={(e) => setAdjTargetId(e.target.value)}>
                  {vault.accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="adj-val">Actual Balance</label>
                <input
                  id="adj-val"
                  type="number"
                  step="0.01"
                  placeholder={String(fromMinorUnits(balances.get(adjTargetId) ?? 0))}
                  value={adjDesired}
                  onChange={(e) => setAdjDesired(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary">Set Balance</button>
            </form>
          </section>
        </div>
      </div>

      {/* Transfer History */}
      <section className="card" aria-label="Transfer history">
        <div className="card-header">
          <h3 className="card-title">Transfer History ({vault.transfers.length})</h3>
        </div>
        {vault.transfers.length === 0 ? (
          <div className="empty-state">
            <p>No transfers recorded yet.</p>
          </div>
        ) : (
          <div className="row-list">
            {vault.transfers
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((tr) => {
                const from = accMap.get(tr.fromAccountId);
                const to = accMap.get(tr.toAccountId);
                return (
                  <div key={tr.id} className="tx-row">
                    <div className="tx-main">
                      <div className="tx-title">
                        {from?.name || 'Account'} &rarr; {to?.name || 'Account'}
                      </div>
                      <div className="tx-meta">
                        <span>{tr.date}</span>
                        {tr.notes ? <span>&bull; {tr.notes}</span> : null}
                      </div>
                    </div>
                    <div className="tx-right">
                      <strong className="num">{formatMoney(tr.amountPaise, from?.currency || vault.profile.currency, s)}</strong>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        aria-label="Delete transfer"
                        onClick={() =>
                          onMutate((draft) => {
                            draft.transfers = draft.transfers.filter((x) => x.id !== tr.id);
                          }, 'Transfer deleted.')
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
    </div>
  );
}

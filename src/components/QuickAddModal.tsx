import { useMemo, useState } from 'react';
import { getLocalDateStr, getLocalTimeStr, isValidDateStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { formatMoney, toMinorUnits } from '../core/money';
import type { Transaction, TransactionType, TrezvaVault } from '../core/types';
import { Modal } from './Modal';

interface QuickAddModalProps {
  open: boolean;
  initialType?: TransactionType;
  vault: TrezvaVault;
  onClose: () => void;
  onSaveTransaction: (tx: Transaction, saveAsTemplateName?: string) => Promise<boolean>;
}

export function QuickAddModal({
  open,
  initialType = 'expense',
  vault,
  onClose,
  onSaveTransaction
}: QuickAddModalProps) {
  const activeAccounts = vault.accounts.filter((a) => !a.archived);
  const defaultAccountId = activeAccounts[0]?.id || vault.accounts[0]?.id || 'acc_cash';

  // Smart defaults from recent transactions
  const recentStats = useMemo(() => {
    const recCatIds: string[] = [];
    const recAccIds: string[] = [];
    const freqDesc = new Map<string, number>();

    const sorted = vault.transactions.slice().sort((a, b) => b.date.localeCompare(a.date));
    for (const tx of sorted.slice(0, 30)) {
      if (!recCatIds.includes(tx.categoryId)) recCatIds.push(tx.categoryId);
      if (!recAccIds.includes(tx.accountId)) recAccIds.push(tx.accountId);
      if (tx.description) freqDesc.set(tx.description, (freqDesc.get(tx.description) ?? 0) + 1);
    }

    const topDescriptions = Array.from(freqDesc.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([d]) => d);

    return { recCatIds, recAccIds, topDescriptions };
  }, [vault.transactions]);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(() => {
    const first = vault.categories.find((c) => c.kind === initialType);
    return first?.id || 'cat_exp_food';
  });
  const [accountId, setAccountId] = useState(recentStats.recAccIds[0] || defaultAccountId);
  const [date, setDate] = useState(getLocalDateStr());
  const [time, setTime] = useState(getLocalTimeStr());
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [saveTplName, setSaveTplName] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const catsForType = vault.categories.filter((c) => c.kind === type);
  const recentCatsForType = catsForType.filter((c) => recentStats.recCatIds.includes(c.id)).slice(0, 4);

  const handleTypeSwitch = (next: TransactionType) => {
    setType(next);
    const first = vault.categories.find((c) => c.kind === next);
    if (first) setCategoryId(first.id);
  };

  const applyTemplate = (tplId: string) => {
    const tpl = vault.templates.find((t) => t.id === tplId);
    if (!tpl) return;
    setType(tpl.type);
    setAmount(String(tpl.amountPaise / 100));
    setCategoryId(tpl.categoryId);
    setAccountId(tpl.accountId);
    setDescription(tpl.description);
    setTagsRaw(tpl.tags.join(', '));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const paise = toMinorUnits(amount);
    if (paise <= 0) {
      setErr('Enter a valid amount greater than 0.');
      return;
    }
    if (!isValidDateStr(date)) {
      setErr('Enter a valid date.');
      return;
    }
    const acc = vault.accounts.find((a) => a.id === accountId) || vault.accounts[0];
    setSaving(true);
    const ok = await onSaveTransaction(
      {
        id: generateId('tx'),
        type,
        amountPaise: paise,
        currency: acc?.currency || vault.profile.currency,
        categoryId,
        accountId: acc?.id || defaultAccountId,
        date,
        time: /^\d{2}:\d{2}$/.test(time) ? time : '12:00',
        description: description.trim() || (catsForType.find((c) => c.id === categoryId)?.name || 'Transaction'),
        notes: notes.trim(),
        tags: tagsRaw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10),
        createdAt: getLocalDateStr()
      },
      saveTplName.trim() || undefined
    );
    setSaving(false);
    if (ok) {
      setAmount('');
      setDescription('');
      setNotes('');
      setTagsRaw('');
      setSaveTplName('');
      onClose();
    }
  };

  return (
    <Modal open={open} title="Quick Add Transaction" onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        {vault.templates.length > 0 ? (
          <div className="field">
            <label htmlFor="qa-tpl">Saved templates</label>
            <div className="pill-strip">
              {vault.templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="pill"
                  onClick={() => applyTemplate(t.id)}
                >
                  {t.name} ({formatMoney(t.amountPaise, vault.profile.currency, vault.settings)})
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="segmented" role="group" aria-label="Transaction type">
          <button
            type="button"
            className={type === 'expense' ? 'active-expense' : ''}
            onClick={() => handleTypeSwitch('expense')}
          >
            Expense
          </button>
          <button
            type="button"
            className={type === 'income' ? 'active-income' : ''}
            onClick={() => handleTypeSwitch('income')}
          >
            Income
          </button>
        </div>

        <div className="form-row form-row-2">
          <div className="field">
            <label htmlFor="qa-amount">Amount</label>
            <input
              id="qa-amount"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label htmlFor="qa-account">Account</label>
            <select id="qa-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="qa-cat">Category</label>
          <select id="qa-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {catsForType.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {recentCatsForType.length > 0 ? (
            <div className="pill-strip" style={{ marginTop: 4 }}>
              {recentCatsForType.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`pill ${categoryId === c.id ? 'active' : ''}`}
                  onClick={() => setCategoryId(c.id)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="qa-desc">Description</label>
          <input
            id="qa-desc"
            type="text"
            maxLength={200}
            placeholder="e.g., Groceries, Metro, Client Invoice"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {recentStats.topDescriptions.length > 0 ? (
            <div className="pill-strip" style={{ marginTop: 4 }}>
              {recentStats.topDescriptions.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="pill"
                  onClick={() => setDescription(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="form-row form-row-2">
          <div className="field">
            <label htmlFor="qa-date">Date</label>
            <input id="qa-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="qa-time">Time</label>
            <input id="qa-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>

        <div className="form-row form-row-2">
          <div className="field">
            <label htmlFor="qa-tags">Tags (comma separated)</label>
            <input
              id="qa-tags"
              type="text"
              placeholder="e.g., commute, office"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="qa-tpl-name">Save as template (optional)</label>
            <input
              id="qa-tpl-name"
              type="text"
              placeholder="Template name"
              value={saveTplName}
              onChange={(e) => setSaveTplName(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="qa-notes">Notes</label>
          <input id="qa-notes" type="text" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Transaction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

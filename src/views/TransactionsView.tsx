import { useMemo, useState } from 'react';
import { Copy, Download, Edit3, Image, Plus, Trash2, Upload } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';
import { getLocalDateStr, getLocalTimeStr, isValidDateStr } from '../core/dates';
import { generateId } from '../core/defaults';
import { exportTransactionsToCsv, parseCsvTransactions, triggerDownload } from '../core/importExport';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../core/money';
import type { Transaction, TransactionType, TrezvaVault } from '../core/types';

interface TransactionsViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string, undoSnapshot?: { label: string; restore: (draft: TrezvaVault) => void }) => Promise<boolean>;
}

async function compressReceiptImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are supported for receipt attachments.');
  }
  const reader = new FileReader();
  const rawUrl: string = await new Promise((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // Resize large photos via Canvas so encrypted IndexedDB storage stays fast
  const img = new window.Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Invalid image format.'));
    img.src = rawUrl;
  });

  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl.slice(0, 450_000);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export function TransactionsView({ vault, onMutate }: TransactionsViewProps) {
  const s = vault.settings;
  const activeAccounts = vault.accounts.filter((a) => !a.archived);
  const catMap = useMemo(() => new Map(vault.categories.map((c) => [c.id, c])), [vault.categories]);
  const accMap = useMemo(() => new Map(vault.accounts.map((a) => [a.id, a])), [vault.accounts]);

  // Search & Filter states
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | TransactionType>('ALL');
  const [filterCat, setFilterCat] = useState('ALL');
  const [filterAcc, setFilterAcc] = useState('ALL');
  const [filterTag, setFilterTag] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');

  // Form / Edit states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('cat_exp_food');
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id || 'acc_cash');
  const [date, setDate] = useState(getLocalDateStr());
  const [time, setTime] = useState(getLocalTimeStr());
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(undefined);
  const [receiptName, setReceiptName] = useState<string | undefined>(undefined);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [previewReceipt, setPreviewReceipt] = useState<{ url: string; title: string } | null>(null);
  const [csvFeedback, setCsvFeedback] = useState('');

  const openNewForm = (kind: TransactionType = 'expense') => {
    setEditingId(null);
    setTxType(kind);
    const firstCat = vault.categories.find((c) => c.kind === kind);
    setCategoryId(firstCat?.id || 'cat_exp_other');
    setAccountId(activeAccounts[0]?.id || vault.accounts[0]?.id || 'acc_cash');
    setAmount('');
    setDate(getLocalDateStr());
    setTime(getLocalTimeStr());
    setDescription('');
    setNotes('');
    setTagsRaw('');
    setReceiptDataUrl(undefined);
    setReceiptName(undefined);
    setFormErr('');
    setFormOpen(true);
  };

  const openEditForm = (tx: Transaction) => {
    setEditingId(tx.id);
    setTxType(tx.type);
    setAmount(String(fromMinorUnits(tx.amountPaise)));
    setCategoryId(tx.categoryId);
    setAccountId(tx.accountId);
    setDate(tx.date);
    setTime(tx.time);
    setDescription(tx.description);
    setNotes(tx.notes);
    setTagsRaw(tx.tags.join(', '));
    setReceiptDataUrl(tx.receiptDataUrl);
    setReceiptName(tx.receiptName);
    setFormErr('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    const paise = toMinorUnits(amount);
    if (paise <= 0) {
      setFormErr('Enter a valid amount greater than zero.');
      return;
    }
    if (!isValidDateStr(date)) {
      setFormErr('Enter a valid date.');
      return;
    }
    const acc = accMap.get(accountId) || vault.accounts[0];
    const cat = catMap.get(categoryId);

    setSaving(true);
    const ok = await onMutate((draft) => {
      const payload: Transaction = {
        id: editingId || generateId('tx'),
        type: txType,
        amountPaise: paise,
        currency: acc?.currency || draft.profile.currency,
        categoryId,
        accountId: acc?.id || 'acc_cash',
        date,
        time: /^\d{2}:\d{2}$/.test(time) ? time : '12:00',
        description: description.trim() || cat?.name || 'Transaction',
        notes: notes.trim(),
        tags: tagsRaw.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10),
        receiptDataUrl,
        receiptName,
        createdAt: getLocalDateStr()
      };
      if (editingId) {
        const idx = draft.transactions.findIndex((t) => t.id === editingId);
        if (idx !== -1) draft.transactions[idx] = { ...draft.transactions[idx], ...payload };
      } else {
        draft.transactions.push(payload);
      }
    }, editingId ? 'Transaction updated.' : 'Transaction added.');
    setSaving(false);

    if (ok) {
      setFormOpen(false);
      setEditingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tagQ = filterTag.trim().toLowerCase();
    const minP = minAmount ? toMinorUnits(minAmount) : null;
    const maxP = maxAmount ? toMinorUnits(maxAmount) : null;

    const list = vault.transactions.filter((tx) => {
      if (filterType !== 'ALL' && tx.type !== filterType) return false;
      if (filterCat !== 'ALL' && tx.categoryId !== filterCat) return false;
      if (filterAcc !== 'ALL' && tx.accountId !== filterAcc) return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (minP !== null && tx.amountPaise < minP) return false;
      if (maxP !== null && tx.amountPaise > maxP) return false;
      if (tagQ && !tx.tags.some((t) => t.toLowerCase().includes(tagQ))) return false;
      if (q) {
        const catName = catMap.get(tx.categoryId)?.name || '';
        const accName = accMap.get(tx.accountId)?.name || '';
        const hay = `${tx.description} ${tx.notes} ${catName} ${accName} ${tx.tags.join(' ')} ${fromMinorUnits(tx.amountPaise)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'oldest') return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
      if (sortBy === 'highest') return b.amountPaise - a.amountPaise;
      if (sortBy === 'lowest') return a.amountPaise - b.amountPaise;
      return b.date.localeCompare(a.date) || b.time.localeCompare(a.time);
    });
    return list;
  }, [vault.transactions, query, filterType, filterCat, filterAcc, filterTag, dateFrom, dateTo, minAmount, maxAmount, sortBy, catMap, accMap]);

  const catsForForm = vault.categories.filter((c) => c.kind === txType);

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Transactions</h2>
          <p className="muted">Full searchable ledger with tags, receipt attachments, and CSV import/export</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => openNewForm('expense')}>
            <Plus size={16} aria-hidden="true" />
            <span>Add Transaction</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              const csv = exportTransactionsToCsv(vault);
              triggerDownload(`trezva-transactions-${getLocalDateStr()}.csv`, csv, 'text/csv;charset=utf-8');
              setCsvFeedback('Exported transactions CSV.');
            }}
          >
            <Download size={15} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <label className="btn btn-sm btn-ghost" style={{ cursor: 'pointer' }}>
            <Upload size={15} aria-hidden="true" />
            <span>Import CSV</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const text = await file.text();
                  const parsed = parseCsvTransactions(text, vault);
                  await onMutate((draft) => {
                    draft.transactions.push(...parsed.transactions);
                  }, `Imported ${parsed.transactions.length} transactions (${parsed.skippedCount} skipped).`);
                  setCsvFeedback(`Imported ${parsed.transactions.length} rows.`);
                } catch (err) {
                  setCsvFeedback(err instanceof Error ? err.message : 'Failed to import CSV.');
                }
              }}
            />
          </label>
        </div>
      </div>

      {csvFeedback ? <div className="banner banner-ok">{csvFeedback}</div> : null}

      {/* Global Search & Filters */}
      <section className="card" aria-label="Search and filter transactions">
        <div className="form-grid">
          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="tx-search">Global Search</label>
              <input
                id="tx-search"
                type="search"
                placeholder="Description, note, category, tag, amount..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="tx-f-type">Type</label>
              <select id="tx-f-type" value={filterType} onChange={(e) => setFilterType(e.target.value as 'ALL' | TransactionType)}>
                <option value="ALL">All types</option>
                <option value="expense">Expenses only</option>
                <option value="income">Income only</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="tx-f-sort">Sort by</label>
              <select id="tx-f-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="highest">Highest amount</option>
                <option value="lowest">Lowest amount</option>
              </select>
            </div>
          </div>

          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="tx-f-cat">Category</label>
              <select id="tx-f-cat" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
                <option value="ALL">All categories</option>
                {vault.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.kind})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="tx-f-acc">Account</label>
              <select id="tx-f-acc" value={filterAcc} onChange={(e) => setFilterAcc(e.target.value)}>
                <option value="ALL">All accounts</option>
                {vault.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="tx-f-tag">Tag</label>
              <input
                id="tx-f-tag"
                type="text"
                placeholder="Filter by tag..."
                value={filterTag}
                onChange={(e) => setFilterTag(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="tx-f-from">From Date</label>
                <input id="tx-f-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="tx-f-to">To Date</label>
                <input id="tx-f-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="tx-f-min">Min Amount</label>
                <input id="tx-f-min" type="number" min="0" step="0.01" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="tx-f-max">Max Amount</label>
                <input id="tx-f-max" type="number" min="0" step="0.01" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transactions List */}
      <section className="card" aria-label="Transaction records">
        <div className="card-header">
          <h3 className="card-title">Entries ({filtered.length})</h3>
          {(query || filterType !== 'ALL' || filterCat !== 'ALL' || filterAcc !== 'ALL' || filterTag || dateFrom || dateTo || minAmount || maxAmount) ? (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setQuery('');
                setFilterType('ALL');
                setFilterCat('ALL');
                setFilterAcc('ALL');
                setFilterTag('');
                setDateFrom('');
                setDateTo('');
                setMinAmount('');
                setMaxAmount('');
              }}
            >
              Reset Filters
            </button>
          ) : null}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <p>{vault.transactions.length === 0 ? 'No transactions recorded yet.' : 'No transactions match your filters.'}</p>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => openNewForm('expense')}>
              Add Transaction
            </button>
          </div>
        ) : (
          <div className="row-list">
            {filtered.map((tx) => {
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
                        <span className="badge">{cat?.name || 'Other'}</span>
                        <span>{acc?.name || 'Account'}</span>
                        <span>&bull; {tx.date} {tx.time}</span>
                        {tx.notes ? <span>&bull; {tx.notes}</span> : null}
                      </div>
                      {tx.tags.length > 0 ? (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                          {tx.tags.map((t) => (
                            <span key={t} className="badge badge-blue">#{t}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="tx-right">
                    <strong className={`num ${tx.type === 'income' ? 'text-green' : 'text-red'}`}>
                      {formatMoney(tx.amountPaise, tx.currency, s, tx.type === 'income' ? '+' : '-')}
                    </strong>
                    <div className="tx-actions">
                      {tx.receiptDataUrl ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label="View receipt"
                          onClick={() => setPreviewReceipt({ url: tx.receiptDataUrl!, title: tx.description || 'Receipt' })}
                        >
                          <Image size={14} aria-hidden="true" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        aria-label={`Duplicate ${tx.description}`}
                        onClick={async () => {
                          await onMutate((draft) => {
                            draft.transactions.push({
                              ...tx,
                              id: generateId('tx'),
                              date: getLocalDateStr(),
                              time: getLocalTimeStr(),
                              createdAt: getLocalDateStr()
                            });
                          }, `Duplicated "${tx.description}".`);
                        }}
                      >
                        <Copy size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        aria-label={`Edit ${tx.description}`}
                        onClick={() => openEditForm(tx)}
                      >
                        <Edit3 size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        aria-label={`Delete ${tx.description}`}
                        onClick={async () => {
                          const idx = vault.transactions.findIndex((x) => x.id === tx.id);
                          await onMutate(
                            (draft) => {
                              draft.transactions = draft.transactions.filter((x) => x.id !== tx.id);
                            },
                            `Deleted "${tx.description}".`,
                            {
                              label: tx.description,
                              restore: (draft) => {
                                if (!draft.transactions.some((x) => x.id === tx.id)) {
                                  draft.transactions.splice(Math.min(idx, draft.transactions.length), 0, tx);
                                }
                              }
                            }
                          );
                        }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add/Edit Modal */}
      <Modal
        open={formOpen}
        title={editingId ? 'Edit Transaction' : 'Add Transaction'}
        onClose={() => setFormOpen(false)}
      >
        <form className="form-grid" onSubmit={handleSave} noValidate>
          <div className="segmented" role="group" aria-label="Transaction type">
            <button
              type="button"
              className={txType === 'expense' ? 'active-expense' : ''}
              onClick={() => {
                setTxType('expense');
                const c = vault.categories.find((x) => x.kind === 'expense');
                if (c) setCategoryId(c.id);
              }}
            >
              Expense
            </button>
            <button
              type="button"
              className={txType === 'income' ? 'active-income' : ''}
              onClick={() => {
                setTxType('income');
                const c = vault.categories.find((x) => x.kind === 'income');
                if (c) setCategoryId(c.id);
              }}
            >
              Income
            </button>
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="tf-amt">Amount</label>
              <input id="tf-amt" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="tf-acc">Account</label>
              <select id="tf-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="tf-cat">Category</label>
              <select id="tf-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {catsForForm.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="tf-desc">Description</label>
              <input id="tf-desc" type="text" maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="field">
              <label htmlFor="tf-date">Date</label>
              <input id="tf-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="tf-time">Time</label>
              <input id="tf-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="tf-tags">Tags (comma separated)</label>
            <input id="tf-tags" type="text" value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="tf-notes">Notes</label>
            <textarea id="tf-notes" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="tf-receipt">Optional Receipt Image</label>
            <input
              id="tf-receipt"
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const dataUrl = await compressReceiptImage(f);
                  setReceiptDataUrl(dataUrl);
                  setReceiptName(f.name);
                } catch (err) {
                  setFormErr(err instanceof Error ? err.message : 'Receipt attachment failed.');
                }
              }}
            />
            {receiptDataUrl ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span className="badge badge-green">Attached: {receiptName || 'Receipt'}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => { setReceiptDataUrl(undefined); setReceiptName(undefined); }}
                >
                  Remove
                </button>
              </div>
            ) : null}
          </div>

          {formErr ? <div className="banner banner-danger" role="alert">{formErr}</div> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!previewReceipt} title={previewReceipt?.title || 'Receipt'} onClose={() => setPreviewReceipt(null)}>
        {previewReceipt ? (
          <img
            src={previewReceipt.url}
            alt="Attached transaction receipt"
            style={{ width: '100%', borderRadius: 10, maxHeight: '65dvh', objectFit: 'contain' }}
          />
        ) : null}
      </Modal>
    </div>
  );
}

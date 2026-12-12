import { useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { CATEGORY_ICON_NAMES, CategoryIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';
import { generateId } from '../core/defaults';
import type { Category, CategoryKind, TrezvaVault } from '../core/types';

interface CategoriesViewProps {
  vault: TrezvaVault;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
}

const COLOR_PRESETS = ['#E07A2F', '#3B82F6', '#EC4899', '#8B5CF6', '#10B981', '#F59E0B', '#6366F1', '#18875C', '#64748B'];

export function CategoriesView({ vault, onMutate }: CategoriesViewProps) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [icon, setIcon] = useState<string>('tag');
  const [color, setColor] = useState('#3B82F6');
  const [editing, setEditing] = useState<Category | null>(null);
  const [err, setErr] = useState('');

  const [reassignTarget, setReassignTarget] = useState<Category | null>(null);
  const [reassignToId, setReassignToId] = useState('');

  const usageCount = (catId: string) =>
    vault.transactions.filter((t) => t.categoryId === catId).length +
    vault.recurring.filter((r) => r.categoryId === catId).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!name.trim()) {
      setErr('Enter a category name.');
      return;
    }
    const ok = await onMutate((draft) => {
      if (editing) {
        const target = draft.categories.find((c) => c.id === editing.id);
        if (target) {
          target.name = name.trim();
          target.icon = icon;
          target.color = color;
        }
      } else {
        draft.categories.push({
          id: generateId('cat'),
          name: name.trim(),
          kind,
          icon,
          color,
          isDefault: false
        });
      }
    }, editing ? 'Category updated.' : `Category "${name.trim()}" created.`);

    if (ok) {
      setEditing(null);
      setName('');
    }
  };

  const handleDeleteClick = (cat: Category) => {
    const sameKindOthers = vault.categories.filter((c) => c.kind === cat.kind && c.id !== cat.id);
    if (sameKindOthers.length === 0) {
      setErr('At least one category must remain for this type.');
      return;
    }
    const used = usageCount(cat.id);
    if (used > 0) {
      setReassignTarget(cat);
      setReassignToId(sameKindOthers[0].id);
      return;
    }
    onMutate((draft) => {
      draft.categories = draft.categories.filter((c) => c.id !== cat.id);
      draft.budgets = draft.budgets.filter((b) => b.categoryId !== cat.id);
    }, `Deleted category "${cat.name}".`);
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Categories</h2>
          <p className="muted">Customize expense & income categories, icons, and colors with safe reassignment</p>
        </div>
      </div>

      <section className="card" aria-label="Create or edit category">
        <div className="card-header">
          <h3 className="card-title">{editing ? `Edit Category: ${editing.name}` : 'Create Category'}</h3>
        </div>
        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          <div className="form-row form-row-3">
            <div className="field">
              <label htmlFor="cat-name">Category Name</label>
              <input id="cat-name" type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="cat-kind">Type</label>
              <select id="cat-kind" value={kind} disabled={!!editing} onChange={(e) => setKind(e.target.value as CategoryKind)}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="cat-icon">Icon</label>
              <select id="cat-icon" value={icon} onChange={(e) => setIcon(e.target.value)}>
                {CATEGORY_ICON_NAMES.map((ic) => (
                  <option key={ic} value={ic}>{ic}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>Color</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ${hex}`}
                  className="btn btn-sm"
                  style={{
                    width: 40,
                    padding: 0,
                    background: hex,
                    borderColor: color === hex ? 'var(--text)' : 'transparent',
                    borderWidth: color === hex ? 3 : 1
                  }}
                  onClick={() => setColor(hex)}
                />
              ))}
            </div>
          </div>

          {err ? <div className="banner banner-danger" role="alert">{err}</div> : null}

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              <span>{editing ? 'Save Category' : 'Add Category'}</span>
            </button>
            {editing ? (
              <button type="button" className="btn btn-ghost" onClick={() => { setEditing(null); setName(''); }}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <div className="grid-2">
        {(['expense', 'income'] as CategoryKind[]).map((k) => {
          const list = vault.categories.filter((c) => c.kind === k);
          return (
            <section key={k} className="card" aria-label={`${k} categories`}>
              <div className="card-header">
                <h3 className="card-title">{k === 'expense' ? `Expense Categories (${list.length})` : `Income Categories (${list.length})`}</h3>
              </div>
              <div className="row-list">
                {list.map((c) => {
                  const used = usageCount(c.id);
                  return (
                    <div key={c.id} className="tx-row">
                      <div className="tx-left">
                        <span className="cat-icon-box" style={{ color: c.color }}>
                          <CategoryIcon name={c.icon} />
                        </span>
                        <div className="tx-main">
                          <div className="tx-title">{c.name}</div>
                          <div className="tx-meta">{used} linked records</div>
                        </div>
                      </div>
                      <div className="tx-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label={`Edit ${c.name}`}
                          onClick={() => {
                            setEditing(c);
                            setName(c.name);
                            setKind(c.kind);
                            setIcon(c.icon);
                            setColor(c.color);
                          }}
                        >
                          <Edit3 size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          aria-label={`Delete ${c.name}`}
                          onClick={() => handleDeleteClick(c)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <Modal
        open={!!reassignTarget}
        title={`Reassign & Delete "${reassignTarget?.name || ''}"`}
        onClose={() => setReassignTarget(null)}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setReassignTarget(null)}>Cancel</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                if (!reassignTarget || !reassignToId) return;
                await onMutate((draft) => {
                  draft.transactions.forEach((t) => {
                    if (t.categoryId === reassignTarget.id) t.categoryId = reassignToId;
                  });
                  draft.recurring.forEach((r) => {
                    if (r.categoryId === reassignTarget.id) r.categoryId = reassignToId;
                  });
                  draft.budgets = draft.budgets.filter((b) => b.categoryId !== reassignTarget.id);
                  draft.categories = draft.categories.filter((c) => c.id !== reassignTarget.id);
                }, `Reassigned records and deleted "${reassignTarget.name}".`);
                setReassignTarget(null);
              }}
            >
              Reassign & Delete
            </button>
          </>
        }
      >
        {reassignTarget ? (
          <div className="form-grid">
            <p>
              <strong>{usageCount(reassignTarget.id)}</strong> transactions or recurring rules still use{' '}
              <strong>{reassignTarget.name}</strong>. Select a replacement category before deleting it.
            </p>
            <div className="field">
              <label htmlFor="cat-reassign">Move existing records to</label>
              <select id="cat-reassign" value={reassignToId} onChange={(e) => setReassignToId(e.target.value)}>
                {vault.categories
                  .filter((c) => c.kind === reassignTarget.kind && c.id !== reassignTarget.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </select>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

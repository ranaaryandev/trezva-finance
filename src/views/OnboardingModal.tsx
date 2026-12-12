import { useState } from 'react';
import { CURRENCY_META, toMinorUnits } from '../core/money';
import type { CurrencyCode, TrezvaVault } from '../core/types';
import { Modal } from '../components/Modal';

interface OnboardingModalProps {
  open: boolean;
  vault: TrezvaVault;
  onComplete: (updater: (draft: TrezvaVault) => void) => Promise<boolean>;
}

export function OnboardingModal({ open, vault, onComplete }: OnboardingModalProps) {
  const [currency, setCurrency] = useState<CurrencyCode>(vault.profile.currency);
  const [cashStart, setCashStart] = useState('0');
  const [bankStart, setBankStart] = useState('0');
  const [saving, setSaving] = useState(false);

  const handleFinish = async (skip: boolean) => {
    setSaving(true);
    await onComplete((draft) => {
      if (!skip) {
        draft.profile.currency = currency;
        if (draft.accounts[0]) {
          draft.accounts[0].currency = currency;
          draft.accounts[0].initialBalancePaise = Math.max(0, toMinorUnits(cashStart));
        }
        if (draft.accounts[1]) {
          draft.accounts[1].currency = currency;
          draft.accounts[1].initialBalancePaise = Math.max(0, toMinorUnits(bankStart));
        }
      }
      draft.profile.onboardingCompleted = true;
    });
    setSaving(false);
  };

  return (
    <Modal open={open} title="Welcome to Trezva — Quick Setup" onClose={() => handleFinish(true)}>
      <div className="form-grid">
        <p className="muted">
          Set your default currency and starting balances. Everything stays encrypted locally on your device.
        </p>

        <div className="field">
          <label htmlFor="ob-currency">Primary Currency</label>
          <select id="ob-currency" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
            {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
              <option key={code} value={code}>
                {CURRENCY_META[code].name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row form-row-2">
          <div className="field">
            <label htmlFor="ob-cash">Starting Cash Wallet Balance</label>
            <input
              id="ob-cash"
              type="number"
              step="0.01"
              min="0"
              value={cashStart}
              onChange={(e) => setCashStart(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ob-bank">Starting Primary Bank Balance</label>
            <input
              id="ob-bank"
              type="number"
              step="0.01"
              min="0"
              value={bankStart}
              onChange={(e) => setBankStart(e.target.value)}
            />
          </div>
        </div>

        <div className="card" style={{ background: 'var(--surface-muted)' }}>
          <div className="card-title" style={{ fontSize: '0.9rem', marginBottom: 6 }}>Quick Tips</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            <li>Use <strong>Quick Add</strong> (or press <code>N</code> on desktop) to log any expense or income in seconds.</li>
            <li>Transfers between accounts update both balances without skewing spending reports.</li>
            <li>Export an encrypted JSON backup regularly from <strong>Settings</strong>.</li>
          </ul>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => handleFinish(true)}>
            Skip Setup
          </button>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleFinish(false)}>
            {saving ? 'Saving...' : 'Save & Enter Dashboard'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

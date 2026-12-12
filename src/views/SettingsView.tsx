import { useState } from 'react';
import { Download, Lock, Upload } from 'lucide-react';
import { Modal } from '../components/Modal';
import { getLocalDateStr } from '../core/dates';
import { exportTransactionsToCsv, parseCsvTransactions, triggerDownload } from '../core/importExport';
import { CURRENCY_META } from '../core/money';
import type { CurrencyCode, TrezvaVault } from '../core/types';

interface SettingsViewProps {
  vault: TrezvaVault;
  isDemoMode: boolean;
  storageAvailable: boolean;
  onMutate: (mutator: (draft: TrezvaVault) => void, msg?: string) => Promise<boolean>;
  onLock: () => void;
  onChangePassword: (oldPw: string, newPw: string) => Promise<string | null>;
  onExportEncryptedJson: () => Promise<void>;
  onImportEncryptedJson: (file: File, password: string) => Promise<string | null>;
}

export function SettingsView({
  vault,
  isDemoMode,
  storageAvailable,
  onMutate,
  onLock,
  onChangePassword,
  onExportEncryptedJson,
  onImportEncryptedJson
}: SettingsViewProps) {
  const s = vault.settings;

  const [displayName, setDisplayName] = useState(vault.profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(vault.profile.currency);
  const [cigLimit, setCigLimit] = useState(String(s.cigDailyLimit || 0));

  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [pendingBackupFile, setPendingBackupFile] = useState<File | null>(null);
  const [backupPw, setBackupPw] = useState('');
  const [backupErr, setBackupErr] = useState('');

  const [csvErr, setCsvErr] = useState('');

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    if (newPw.length < 4) {
      setPwMsg('New password must be at least 4 characters.');
      return;
    }
    if (newPw !== confPw) {
      setPwMsg('New password confirmation does not match.');
      return;
    }
    const err = await onChangePassword(oldPw, newPw);
    if (err) {
      setPwMsg(err);
    } else {
      setOldPw('');
      setNewPw('');
      setConfPw('');
      setPwMsg('Password changed and vault re-encrypted.');
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2 className="page-title">Settings & Data Management</h2>
          <p className="muted">Preferences, encryption controls, multi-currency rates, and portable backups</p>
        </div>
        <button type="button" className="btn btn-sm btn-danger" onClick={onLock}>
          <Lock size={15} aria-hidden="true" />
          <span>{isDemoMode ? 'Exit Demo' : 'Lock Vault'}</span>
        </button>
      </div>

      {/* Profile & Currency */}
      <div className="grid-2">
        <section className="card" aria-label="User profile and currency">
          <div className="card-header">
            <h3 className="card-title">Profile & Currency</h3>
          </div>
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              await onMutate((draft) => {
                draft.profile.displayName = displayName.trim() || 'Personal Ledger';
                draft.profile.currency = currency;
              }, 'Profile & base currency updated.');
            }}
          >
            <div className="field">
              <label htmlFor="set-name">Ledger Name</label>
              <input id="set-name" type="text" maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="set-cur">Default Currency</label>
              <select id="set-cur" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>{CURRENCY_META[code].name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Save Profile</button>
          </form>
        </section>

        {/* Appearance, Formatting & Notifications */}
        <section className="card" aria-label="Appearance and preferences">
          <div className="card-header">
            <h3 className="card-title">Appearance & Alerts</h3>
          </div>
          <div className="form-grid">
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="set-theme">Theme</label>
                <select
                  id="set-theme"
                  value={s.theme}
                  onChange={(e) =>
                    onMutate((draft) => {
                      draft.settings.theme = e.target.value as typeof s.theme;
                    }, 'Theme preference updated.')
                  }
                >
                  <option value="auto">System Default</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="set-dec">Currency Decimals</label>
                <select
                  id="set-dec"
                  value={s.currencyDecimals}
                  onChange={(e) =>
                    onMutate((draft) => {
                      draft.settings.currencyDecimals = e.target.value as typeof s.currencyDecimals;
                    }, 'Number formatting updated.')
                  }
                >
                  <option value="auto">Smart (hide .00)</option>
                  <option value="whole">Whole Units Only</option>
                  <option value="minor">Always 2 Decimals</option>
                </select>
              </div>
            </div>

            <form
              className="form-row form-row-2"
              style={{ alignItems: 'end' }}
              onSubmit={(e) => {
                e.preventDefault();
                const val = Math.max(0, parseInt(cigLimit, 10) || 0);
                onMutate((draft) => {
                  draft.settings.cigDailyLimit = val;
                }, val === 0 ? 'Daily cigarette limit disabled.' : `Daily cigarette limit set to ${val}.`);
              }}
            >
              <div className="field">
                <label htmlFor="set-cig">Daily Cigarette Limit (0 = off)</label>
                <input id="set-cig" type="number" min="0" step="1" value={cigLimit} onChange={(e) => setCigLimit(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary">Save Limit</button>
            </form>

            <div className="field">
              <label htmlFor="set-autolock">Auto-Lock When Idle</label>
              <select
                id="set-autolock"
                value={String(s.autoLockMinutes ?? 15)}
                onChange={(e) =>
                  onMutate((draft) => {
                    draft.settings.autoLockMinutes = Number(e.target.value) as 0 | 5 | 15 | 30;
                  }, 'Auto-lock timeout updated.')
                }
              >
                <option value="5">After 5 minutes</option>
                <option value="15">After 15 minutes</option>
                <option value="30">After 30 minutes</option>
                <option value="0">Never (manual lock only)</option>
              </select>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                style={{ width: 18, height: 18, minHeight: 18 }}
                checked={s.notifications.enabled}
                onChange={(e) =>
                  onMutate((draft) => {
                    draft.settings.notifications.enabled = e.target.checked;
                  }, e.target.checked ? 'In-app reminders enabled.' : 'Reminders muted.')
                }
              />
              <span>Enable in-app reminders for due bills & budget limits</span>
            </label>
          </div>
        </section>
      </div>

      {/* Backup & Import/Export */}
      <section className="card" aria-label="Backup, export, and import">
        <div className="card-header">
          <h3 className="card-title">Import & Export (JSON Encrypted Backup & CSV)</h3>
        </div>
        <div className="form-row form-row-2">
          <div className="stack">
            <p className="muted">
              Encrypted JSON backups preserve your entire vault (accounts, transactions, budgets, goals, people, habits) using AES-256-GCM without exposing plaintext.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" disabled={isDemoMode} onClick={onExportEncryptedJson}>
                <Download size={16} aria-hidden="true" />
                <span>Export Encrypted JSON</span>
              </button>
              <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
                <Upload size={16} aria-hidden="true" />
                <span>Restore JSON Backup</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setPendingBackupFile(f);
                    setBackupPw('');
                    setBackupErr('');
                    setImportModalOpen(true);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="stack">
            <p className="muted">
              Export or import standard CSV spreadsheets (requires Date & Amount columns). Imported CSV rows are validated before merging.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const csv = exportTransactionsToCsv(vault);
                  triggerDownload(`trezva-transactions-${getLocalDateStr()}.csv`, csv, 'text/csv;charset=utf-8');
                }}
              >
                <Download size={16} aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
                <Upload size={16} aria-hidden="true" />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setCsvErr('');
                    try {
                      const text = await f.text();
                      const res = parseCsvTransactions(text, vault);
                      await onMutate((draft) => {
                        draft.transactions.push(...res.transactions);
                      }, `Imported ${res.transactions.length} transactions from CSV.`);
                    } catch (err) {
                      setCsvErr(err instanceof Error ? err.message : 'Invalid CSV file.');
                    }
                  }}
                />
              </label>
            </div>
            {csvErr ? <div className="banner banner-danger" role="alert">{csvErr}</div> : null}
          </div>
        </div>
      </section>

      {/* Change Password & Vault Info */}
      <div className="grid-2">
        {!isDemoMode ? (
          <section className="card" aria-label="Change vault password">
            <div className="card-header">
              <h3 className="card-title">Change Password</h3>
            </div>
            <form className="form-grid" onSubmit={handlePasswordSubmit} noValidate>
              <div className="field">
                <label htmlFor="spw-old">Current Password</label>
                <input id="spw-old" type="password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required />
              </div>
              <div className="form-row form-row-2">
                <div className="field">
                  <label htmlFor="spw-new">New Password (min 4)</label>
                  <input id="spw-new" type="password" minLength={4} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="spw-conf">Confirm New Password</label>
                  <input id="spw-conf" type="password" minLength={4} value={confPw} onChange={(e) => setConfPw(e.target.value)} required />
                </div>
              </div>
              {pwMsg ? (
                <div className={`banner ${pwMsg.includes('re-encrypted') ? 'banner-ok' : 'banner-danger'}`} role="alert">
                  {pwMsg}
                </div>
              ) : null}
              <button type="submit" className="btn btn-primary">Re-encrypt Vault</button>
            </form>
          </section>
        ) : null}

        <section className="card" aria-label="Vault security metadata">
          <div className="card-header">
            <h3 className="card-title">Vault Security Metadata</h3>
          </div>
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="stat-tile">
              <div className="stat-label">Schema Version</div>
              <div className="stat-value num">v{vault.version}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Encryption</div>
              <div className="stat-value" style={{ fontSize: '0.95rem' }}>AES-256-GCM</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Key Derivation</div>
              <div className="stat-value" style={{ fontSize: '0.95rem' }}>PBKDF2 (200k)</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Storage Engine</div>
              <div className="stat-value" style={{ fontSize: '0.95rem' }}>
                {isDemoMode ? 'Demo Memory' : storageAvailable ? 'IndexedDB' : 'Memory Only'}
              </div>
            </div>
          </div>
        </section>
      </div>

      <Modal open={importModalOpen} title="Verify & Restore Encrypted Backup" onClose={() => setImportModalOpen(false)}>
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            setBackupErr('');
            if (!pendingBackupFile || !backupPw) {
              setBackupErr('Enter the backup password.');
              return;
            }
            const err = await onImportEncryptedJson(pendingBackupFile, backupPw);
            if (err) setBackupErr(err);
            else setImportModalOpen(false);
          }}
        >
          <p className="muted">
            Existing data will not be replaced until the backup decrypts and passes strict schema validation.
          </p>
          <div className="field">
            <label htmlFor="imp-bak-pw">Backup Password</label>
            <input id="imp-bak-pw" type="password" value={backupPw} onChange={(e) => setBackupPw(e.target.value)} autoFocus />
          </div>
          {backupErr ? <div className="banner banner-danger" role="alert">{backupErr}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setImportModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Verify & Restore</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldAlert, Upload } from 'lucide-react';
import { Modal } from '../components/Modal';

interface AuthViewProps {
  hasExistingVault: boolean;
  isLegacyMigration: boolean;
  cryptoSupported: boolean;
  storageAvailable: boolean;
  onBackToLanding: () => void;
  onCreateVault: (password: string, displayName: string) => Promise<string | null>;
  onUnlockVault: (password: string) => Promise<string | null>;
  onStartDemo: () => void;
  onResetVault: () => Promise<void>;
  onImportEncryptedBackup: (file: File, password: string) => Promise<string | null>;
}

export function AuthView({
  hasExistingVault,
  isLegacyMigration,
  cryptoSupported,
  storageAvailable,
  onBackToLanding,
  onCreateVault,
  onUnlockVault,
  onStartDemo,
  onResetVault,
  onImportEncryptedBackup
}: AuthViewProps) {
  const [mode, setMode] = useState<'unlock' | 'signup'>(hasExistingVault ? 'unlock' : 'signup');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restorePw, setRestorePw] = useState('');
  const [restoreErr, setRestoreErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!cryptoSupported) return;

    if (mode === 'signup') {
      if (password.length < 4) {
        setError('Password must be at least 4 characters.');
        return;
      }
      if (password !== confirmPw) {
        setError('Passwords do not match.');
        return;
      }
      setBusy(true);
      const err = await onCreateVault(password, displayName || 'Personal Ledger');
      setBusy(false);
      if (err) setError(err);
    } else {
      if (!password) {
        setError('Enter your password.');
        return;
      }
      setBusy(true);
      const err = await onUnlockVault(password);
      setBusy(false);
      if (err) setError(err);
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreErr('');
    if (!restoreFile) {
      setRestoreErr('Choose an encrypted backup JSON file.');
      return;
    }
    if (!restorePw) {
      setRestoreErr('Enter the backup password.');
      return;
    }
    setBusy(true);
    const err = await onImportEncryptedBackup(restoreFile, restorePw);
    setBusy(false);
    if (err) setRestoreErr(err);
    else setRestoreOpen(false);
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 460 }} className="stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onBackToLanding}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back</span>
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onStartDemo}>
            Guest Demo
          </button>
        </div>

        <section className="card" aria-labelledby="auth-title">
          <div className="card-header">
            <div className="brand-row">
              <span className="brand-mark" aria-hidden="true">
                T<span className="brand-mark-dot" />
              </span>
              <div>
                <h1 id="auth-title" className="card-title">
                  {mode === 'signup' ? 'Create Encrypted Vault' : 'Unlock Trezva Vault'}
                </h1>
                <p className="muted">
                  {isLegacyMigration
                    ? 'Existing encrypted v1 vault detected — unlock to upgrade seamlessly.'
                    : mode === 'signup'
                      ? 'Local-first AES-256-GCM encryption'
                      : 'Enter your vault password to decrypt locally'}
                </p>
              </div>
            </div>
          </div>

          {!cryptoSupported ? (
            <div className="banner banner-danger" role="alert">
              <span>
                Web Crypto API is unavailable in this browser context. Open Trezva over HTTPS or localhost to enable encryption.
              </span>
            </div>
          ) : null}

          {!storageAvailable ? (
            <div className="banner banner-warn" role="alert" style={{ marginBottom: 12 }}>
              <span>
                Persistent browser storage (IndexedDB) is unavailable. Data exists only in memory and will disappear when this page closes.
              </span>
            </div>
          ) : null}

          <form className="form-grid" onSubmit={handleSubmit} noValidate>
            {mode === 'signup' ? (
              <div className="field">
                <label htmlFor="auth-name">Profile / Ledger Name</label>
                <input
                  id="auth-name"
                  type="text"
                  maxLength={80}
                  placeholder="e.g., Aryan's Finances"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="auth-pw">Password</label>
              <input
                id="auth-pw"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={4}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {mode === 'signup' ? (
              <div className="field">
                <label htmlFor="auth-pw-confirm">Confirm Password (min 4 chars)</label>
                <input
                  id="auth-pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={4}
                  required
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                />
              </div>
            ) : null}

            {error ? <div className="banner banner-danger" role="alert">{error}</div> : null}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy || !cryptoSupported}>
              <Lock size={16} aria-hidden="true" />
              <span>{busy ? 'Processing...' : mode === 'signup' ? 'Create Vault' : 'Unlock Vault'}</span>
            </button>

            <div className="banner banner-warn">
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>
                  Passwords are never stored anywhere. Forgotten passwords cannot be recovered without an exported backup.
                </span>
              </div>
            </div>
          </form>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setRestoreOpen(true)}>
              <Upload size={15} aria-hidden="true" />
              <span>Restore Backup</span>
            </button>
            {hasExistingVault ? (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setResetOpen(true)}>
                <KeyRound size={15} aria-hidden="true" />
                <span>Reset / Forgot Password</span>
              </button>
            ) : null}
          </div>

          <p className="muted" style={{ marginTop: 12, fontSize: '0.78rem' }}>
            Local-first privacy: Trezva operates entirely on your device with no third-party cloud or Google OAuth servers, so your financial records never leave your browser.
          </p>
        </section>
      </div>

      <Modal
        open={resetOpen}
        title="Reset Local Vault"
        onClose={() => setResetOpen(false)}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setResetOpen(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={resetConfirmText !== 'RESET'}
              onClick={async () => {
                await onResetVault();
                setResetOpen(false);
                setResetConfirmText('');
                setMode('signup');
              }}
            >
              Erase Vault & Start Fresh
            </button>
          </>
        }
      >
        <div className="form-grid">
          <div className="banner banner-danger">
            This permanently deletes the encrypted vault stored on this device. Exported backups on your filesystem are not affected.
          </div>
          <div className="field">
            <label htmlFor="reset-confirm-inp">Type RESET to confirm</label>
            <input
              id="reset-confirm-inp"
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <Modal open={restoreOpen} title="Restore Encrypted Backup" onClose={() => setRestoreOpen(false)}>
        <form className="form-grid" onSubmit={handleRestoreSubmit}>
          <div className="field">
            <label htmlFor="auth-restore-file">Backup JSON file</label>
            <input
              id="auth-restore-file"
              type="file"
              accept=".json,application/json"
              onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="field">
            <label htmlFor="auth-restore-pw">Backup password</label>
            <input
              id="auth-restore-pw"
              type="password"
              value={restorePw}
              onChange={(e) => setRestorePw(e.target.value)}
            />
          </div>
          {restoreErr ? <div className="banner banner-danger" role="alert">{restoreErr}</div> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setRestoreOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Decrypting...' : 'Verify & Restore'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

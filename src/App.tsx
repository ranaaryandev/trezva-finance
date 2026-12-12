import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell, type NavPageId } from './components/AppShell';
import { QuickAddModal } from './components/QuickAddModal';
import {
  decryptEnvelope,
  deriveAesKey,
  encryptPayload,
  generateSalt16,
  isWebCryptoSupported
} from './core/crypto';
import { getLocalDateStr } from './core/dates';
import { VAULT_SCHEMA_VERSION, createEmptyVault, createGuestDemoVault, generateId } from './core/defaults';
import { triggerDownload } from './core/importExport';
import {
  clearEncryptedVault,
  isIndexedDbAvailable,
  readEncryptedVault,
  writeEncryptedVault
} from './core/storage';
import type { EncryptedEnvelope, Transaction, TransactionType, TrezvaVault } from './core/types';
import { validateAndNormalizeVault } from './core/validation';
import { AccountsView } from './views/AccountsView';
import { AuthView } from './views/AuthView';
import { BudgetsView } from './views/BudgetsView';
import { CategoriesView } from './views/CategoriesView';
import { CigarettesView } from './views/CigarettesView';
import { DashboardView } from './views/DashboardView';
import { GoalsView } from './views/GoalsView';
import { LandingView } from './views/LandingView';
import { OnboardingModal } from './views/OnboardingModal';
import { PeopleView } from './views/PeopleView';
import { PlanningView } from './views/PlanningView';
import { RecurringView } from './views/RecurringView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import { TransactionsView } from './views/TransactionsView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [stage, setStage] = useState<'landing' | 'auth' | 'app'>('landing');
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');

  const [hasExistingVault, setHasExistingVault] = useState(false);
  const [isLegacyMigration, setIsLegacyMigration] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const cryptoSupported = isWebCryptoSupported();

  const [vault, setVault] = useState<TrezvaVault | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const activeKeyRef = useRef<CryptoKey | null>(null);
  const activeSaltRef = useRef<Uint8Array | null>(null);
  const memoryEnvelopeRef = useRef<EncryptedEnvelope | null>(null);
  const savingLockRef = useRef(false);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<TransactionType>('expense');

  const [toast, setToast] = useState<{ msg: string; undo?: { label: string; restore: (d: TrezvaVault) => void } } | null>(null);
  const [saveErr, setSaveErr] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const [isOffline, setIsOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const showToast = useCallback(
    (msg: string, undo?: { label: string; restore: (d: TrezvaVault) => void }) => {
      setToast({ msg, undo });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 8000);
    },
    []
  );

  const applyTheme = useCallback((v: TrezvaVault | null) => {
    const pref = v?.settings.theme || 'auto';
    if (pref === 'light' || pref === 'dark') {
      document.documentElement.setAttribute('data-theme', pref);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, []);

  // Boot check: probe IndexedDB & existing encrypted vault
  useEffect(() => {
    let alive = true;
    (async () => {
      const idbOk = await isIndexedDbAvailable();
      const stored = await readEncryptedVault();
      if (!alive) return;
      setStorageAvailable(idbOk);
      setHasExistingVault(Boolean(stored.envelope));
      setIsLegacyMigration(stored.source === 'legacy_localstorage');
      setStage(stored.envelope ? 'auth' : 'landing');
      setBooting(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Network & PWA Install Listeners
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBip = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBip);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBip);
    };
  }, []);

  // Desktop keyboard shortcuts (N -> Quick Add, / -> Transactions search)
  useEffect(() => {
    if (stage !== 'app') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setQuickAddType('expense');
        setQuickAddOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        setActivePage('transactions');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleCreateVault = async (password: string, displayName: string): Promise<string | null> => {
    try {
      const salt = generateSalt16();
      const key = await deriveAesKey(password, salt);
      const initial = createEmptyVault(displayName, 'INR');
      const env = await encryptPayload(initial, key, salt, VAULT_SCHEMA_VERSION);

      if (storageAvailable) {
        await writeEncryptedVault(env);
      } else {
        memoryEnvelopeRef.current = env;
      }

      activeKeyRef.current = key;
      activeSaltRef.current = salt;
      setVault(initial);
      setIsDemoMode(false);
      setHasExistingVault(true);
      applyTheme(initial);
      setActivePage('dashboard');
      setStage('app');
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to create encrypted vault.';
    }
  };

  const handleUnlockVault = async (password: string): Promise<string | null> => {
    try {
      const stored = await readEncryptedVault();
      const env = stored.envelope || memoryEnvelopeRef.current;
      if (!env) return 'No stored vault found.';

      const decrypted = await decryptEnvelope(env, password);
      const normalized = validateAndNormalizeVault(decrypted.raw);

      // If unlocked from legacy v1 localStorage, automatically persist upgraded v2 encrypted envelope to IndexedDB
      if (stored.source === 'legacy_localstorage' && storageAvailable) {
        const upgradedEnv = await encryptPayload(normalized, decrypted.key, decrypted.saltBytes, VAULT_SCHEMA_VERSION);
        await writeEncryptedVault(upgradedEnv);
        setIsLegacyMigration(false);
      }

      activeKeyRef.current = decrypted.key;
      activeSaltRef.current = decrypted.saltBytes;
      setVault(normalized);
      setIsDemoMode(false);
      applyTheme(normalized);
      setActivePage('dashboard');
      setStage('app');
      return null;
    } catch (err) {
      if (err instanceof Error && err.message === 'WRONG_PASSWORD') return 'Wrong password.';
      return err instanceof Error ? err.message : 'Failed to decrypt vault.';
    }
  };

  const handleStartDemo = () => {
    const demo = createGuestDemoVault();
    activeKeyRef.current = null;
    activeSaltRef.current = null;
    setVault(demo);
    setIsDemoMode(true);
    applyTheme(demo);
    setActivePage('dashboard');
    setStage('app');
  };

  const handleLock = useCallback(() => {
    activeKeyRef.current = null;
    activeSaltRef.current = null;
    setVault(null);
    setIsDemoMode(false);
    setToast(null);
    setSaveErr('');
    applyTheme(null);
    setStage(hasExistingVault ? 'auth' : 'landing');
  }, [applyTheme, hasExistingVault]);

  // Idle auto-lock timer to clear encryption key and decrypted state from RAM when unattended
  useEffect(() => {
    if (stage !== 'app' || isDemoMode || !vault) return;
    const mins = vault.settings.autoLockMinutes ?? 15;
    if (mins <= 0) return;

    let timerId: number;
    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        handleLock();
      }, mins * 60 * 1000);
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [stage, isDemoMode, vault, handleLock]);

  const handleResetVault = async () => {
    await clearEncryptedVault();
    memoryEnvelopeRef.current = null;
    activeKeyRef.current = null;
    activeSaltRef.current = null;
    setHasExistingVault(false);
    setIsLegacyMigration(false);
  };

  const handleMutate = useCallback(
    async (
      mutator: (draft: TrezvaVault) => void,
      toastMsg?: string,
      undoSnapshot?: { label: string; restore: (draft: TrezvaVault) => void }
    ): Promise<boolean> => {
      if (!vault || savingLockRef.current) return false;
      savingLockRef.current = true;
      const prev = vault;

      try {
        const candidate = structuredClone(vault);
        mutator(candidate);
        const validated = validateAndNormalizeVault(candidate);

        if (!isDemoMode) {
          if (!activeKeyRef.current || !activeSaltRef.current) {
            throw new Error('Encryption session missing.');
          }
          const env = await encryptPayload(
            validated,
            activeKeyRef.current,
            activeSaltRef.current,
            VAULT_SCHEMA_VERSION
          );
          if (storageAvailable) {
            await writeEncryptedVault(env);
          } else {
            memoryEnvelopeRef.current = env;
          }
        }

        setVault(validated);
        applyTheme(validated);
        setSaveErr('');
        if (toastMsg) {
          const suffix = isDemoMode ? ' (demo memory)' : !storageAvailable ? ' (memory only)' : '';
          showToast(toastMsg + suffix, undoSnapshot);
        }
        return true;
      } catch (err) {
        setVault(prev);
        setSaveErr(
          'Save failed — previous valid state preserved. ' +
            (err instanceof Error ? err.message : 'Storage or encryption error.')
        );
        return false;
      } finally {
        savingLockRef.current = false;
      }
    },
    [vault, isDemoMode, storageAvailable, applyTheme, showToast]
  );

  const handleChangePassword = async (oldPw: string, newPw: string): Promise<string | null> => {
    if (isDemoMode) return 'Exit demo mode to use vault passwords.';
    try {
      const stored = await readEncryptedVault();
      const env = stored.envelope || memoryEnvelopeRef.current;
      if (!env) return 'No encrypted vault found.';
      const dec = await decryptEnvelope(env, oldPw);
      const validated = validateAndNormalizeVault(dec.raw);

      const newSalt = generateSalt16();
      const newKey = await deriveAesKey(newPw, newSalt);
      const newEnv = await encryptPayload(validated, newKey, newSalt, VAULT_SCHEMA_VERSION);
      if (storageAvailable) await writeEncryptedVault(newEnv);
      else memoryEnvelopeRef.current = newEnv;

      activeKeyRef.current = newKey;
      activeSaltRef.current = newSalt;
      setVault(validated);
      return null;
    } catch (err) {
      if (err instanceof Error && err.message === 'WRONG_PASSWORD') return 'Wrong password.';
      return err instanceof Error ? err.message : 'Password change failed.';
    }
  };

  const handleExportEncryptedJson = async () => {
    if (!vault || !activeKeyRef.current || !activeSaltRef.current) return;
    const env = await encryptPayload(vault, activeKeyRef.current, activeSaltRef.current, VAULT_SCHEMA_VERSION);
    const payload = {
      format: 'trezva-encrypted-backup',
      version: VAULT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      s: env.s,
      iv: env.iv,
      ct: env.ct
    };
    triggerDownload(`trezva-backup-${getLocalDateStr()}.json`, JSON.stringify(payload, null, 2), 'application/json');
    showToast('Encrypted JSON backup downloaded.');
  };

  const handleImportEncryptedJson = async (file: File, password: string): Promise<string | null> => {
    try {
      if (file.size > 10 * 1024 * 1024) {
        return 'Backup file exceeds the 10 MB safety limit.';
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const validFormat =
        parsed.format === 'trezva-encrypted-backup' || parsed.format === 'rupeevault-encrypted-backup';
      if (!validFormat || typeof parsed.s !== 'string' || typeof parsed.iv !== 'string' || typeof parsed.ct !== 'string') {
        return 'Invalid backup format or missing encrypted fields.';
      }
      const env: EncryptedEnvelope = {
        v: Number(parsed.version || 1),
        s: parsed.s,
        iv: parsed.iv,
        ct: parsed.ct
      };
      const dec = await decryptEnvelope(env, password);
      const normalized = validateAndNormalizeVault(dec.raw);

      const targetKey = activeKeyRef.current || dec.key;
      const targetSalt = activeSaltRef.current || dec.saltBytes;
      const savedEnv = await encryptPayload(normalized, targetKey, targetSalt, VAULT_SCHEMA_VERSION);

      if (storageAvailable) await writeEncryptedVault(savedEnv);
      else memoryEnvelopeRef.current = savedEnv;

      activeKeyRef.current = targetKey;
      activeSaltRef.current = targetSalt;
      setVault(normalized);
      setIsDemoMode(false);
      setHasExistingVault(true);
      applyTheme(normalized);
      setStage('app');
      showToast('Backup verified and restored.');
      return null;
    } catch (err) {
      if (err instanceof Error && err.message === 'WRONG_PASSWORD') return 'Wrong password.';
      return err instanceof Error ? err.message : 'Backup decryption or validation failed.';
    }
  };

  if (booting) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p className="muted">Initializing Trezva encrypted vault...</p>
      </div>
    );
  }

  if (stage === 'landing') {
    return (
      <LandingView
        hasExistingVault={hasExistingVault}
        canInstallPwa={!!installPrompt}
        onInstallPwa={handleInstallPwa}
        onOpenAuth={() => setStage('auth')}
        onStartDemo={handleStartDemo}
      />
    );
  }

  if (stage === 'auth' || !vault) {
    return (
      <AuthView
        hasExistingVault={hasExistingVault}
        isLegacyMigration={isLegacyMigration}
        cryptoSupported={cryptoSupported}
        storageAvailable={storageAvailable}
        onBackToLanding={() => setStage('landing')}
        onCreateVault={handleCreateVault}
        onUnlockVault={handleUnlockVault}
        onStartDemo={handleStartDemo}
        onResetVault={handleResetVault}
        onImportEncryptedBackup={handleImportEncryptedJson}
      />
    );
  }

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={setActivePage}
        onQuickAdd={() => {
          setQuickAddType('expense');
          setQuickAddOpen(true);
        }}
        onLock={handleLock}
        isDemoMode={isDemoMode}
        isOffline={isOffline}
        canInstallPwa={!!installPrompt}
        onInstallPwa={handleInstallPwa}
        profileName={vault.profile.displayName}
      >
        {saveErr ? (
          <div className="banner banner-danger" role="alert" style={{ marginBottom: 14 }}>
            <span>{saveErr}</span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSaveErr('')}>Dismiss</button>
          </div>
        ) : null}

        {activePage === 'dashboard' ? (
          <DashboardView
            vault={vault}
            onNavigate={setActivePage}
            onQuickAdd={(t = 'expense') => {
              setQuickAddType(t);
              setQuickAddOpen(true);
            }}
            onMutate={handleMutate}
          />
        ) : null}
        {activePage === 'transactions' ? <TransactionsView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'accounts' ? <AccountsView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'budgets' ? <BudgetsView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'goals' ? <GoalsView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'recurring' ? <RecurringView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'reports' ? <ReportsView vault={vault} /> : null}
        {activePage === 'planning' ? <PlanningView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'people' ? <PeopleView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'cigarettes' ? <CigarettesView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'categories' ? <CategoriesView vault={vault} onMutate={handleMutate} /> : null}
        {activePage === 'settings' ? (
          <SettingsView
            vault={vault}
            isDemoMode={isDemoMode}
            storageAvailable={storageAvailable}
            onMutate={handleMutate}
            onLock={handleLock}
            onChangePassword={handleChangePassword}
            onExportEncryptedJson={handleExportEncryptedJson}
            onImportEncryptedJson={handleImportEncryptedJson}
          />
        ) : null}
      </AppShell>

      <QuickAddModal
        open={quickAddOpen}
        initialType={quickAddType}
        vault={vault}
        onClose={() => setQuickAddOpen(false)}
        onSaveTransaction={async (tx: Transaction, tplName?: string) =>
          handleMutate((draft) => {
            draft.transactions.push(tx);
            if (tplName) {
              draft.templates.push({
                id: generateId('tpl'),
                name: tplName,
                type: tx.type,
                amountPaise: tx.amountPaise,
                categoryId: tx.categoryId,
                accountId: tx.accountId,
                description: tx.description,
                tags: tx.tags
              });
            }
          }, 'Transaction recorded.')
        }
      />

      <OnboardingModal
        open={!isDemoMode && !vault.profile.onboardingCompleted}
        vault={vault}
        onComplete={(updater) => handleMutate(updater, 'Setup saved.')}
      />

      {toast ? (
        <div className="toast-bar" role="status" aria-live="polite">
          <span>{toast.msg}</span>
          {toast.undo ? (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={async () => {
                const snap = toast.undo;
                setToast(null);
                if (snap) {
                  await handleMutate(snap.restore, `Restored "${snap.label}".`);
                }
              }}
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

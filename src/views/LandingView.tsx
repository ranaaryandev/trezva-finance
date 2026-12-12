import { Download, Landmark, Lock, PieChart, ShieldCheck, Smartphone, WifiOff } from 'lucide-react';

interface LandingViewProps {
  hasExistingVault: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onOpenAuth: () => void;
  onStartDemo: () => void;
}

export function LandingView({
  hasExistingVault,
  canInstallPwa,
  onInstallPwa,
  onOpenAuth,
  onStartDemo
}: LandingViewProps) {
  return (
    <div className="landing-shell">
      <header className="landing-nav">
        <div className="brand-row">
          <span className="brand-mark" aria-hidden="true">
            T<span className="brand-mark-dot" />
          </span>
          <span className="brand-name">Trezva</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canInstallPwa ? (
            <button type="button" className="btn btn-sm btn-ghost" onClick={onInstallPwa}>
              <Download size={15} aria-hidden="true" />
              <span>Install PWA</span>
            </button>
          ) : null}
          <button type="button" className="btn btn-sm btn-ghost" onClick={onStartDemo}>
            Guest Demo
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onOpenAuth}>
            {hasExistingVault ? 'Unlock Vault' : 'Get Started'}
          </button>
        </div>
      </header>

      <main className="landing-hero">
        <div className="stack">
          <div>
            <span className="badge badge-warn" style={{ marginBottom: 12 }}>
              Local-First &bull; AES-256-GCM Encrypted &bull; Offline PWA
            </span>
            <h1 className="hero-headline">
              Know where every rupee goes, without handing your data to a cloud server.
            </h1>
            <p className="muted" style={{ fontSize: '1rem', maxWidth: 560 }}>
              Trezva unifies multi-account tracking, transfers, smart budgets, savings goals, recurring bills,
              shared people ledgers, and analytics inside an encrypted on-device IndexedDB vault.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
              <Lock size={17} aria-hidden="true" />
              <span>{hasExistingVault ? 'Unlock My Vault' : 'Create Private Vault'}</span>
            </button>
            <button type="button" className="btn" onClick={onStartDemo}>
              Explore Guest Demo
            </button>
          </div>

          <div className="grid-2" style={{ marginTop: 8 }}>
            <div className="card">
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <ShieldCheck size={20} className="text-green" aria-hidden="true" />
                <div>
                  <h2 className="card-title" style={{ fontSize: '0.95rem' }}>Zero-Knowledge Encryption</h2>
                  <p className="muted">PBKDF2 (200k SHA-256) + AES-256-GCM. No bank passwords, no telemetry, no plaintext storage.</p>
                </div>
              </div>
            </div>
            <div className="card">
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <Landmark size={20} className="text-accent" aria-hidden="true" />
                <div>
                  <h2 className="card-title" style={{ fontSize: '0.95rem' }}>Integer-Paise Precision</h2>
                  <p className="muted">Multi-account balances, transfers, budgets, and reports calculated in exact integer minor units.</p>
                </div>
              </div>
            </div>
            <div className="card">
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <WifiOff size={20} className="text-green" aria-hidden="true" />
                <div>
                  <h2 className="card-title" style={{ fontSize: '0.95rem' }}>True Offline PWA</h2>
                  <p className="muted">Install on Android, iOS, or desktop and log expenses anywhere without internet access.</p>
                </div>
              </div>
            </div>
            <div className="card">
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <PieChart size={20} className="text-accent" aria-hidden="true" />
                <div>
                  <h2 className="card-title" style={{ fontSize: '0.95rem' }}>Complete Planning Suite</h2>
                  <p className="muted">Financial calendar, net worth estimates, no-spend challenges, CSV/JSON/PDF export.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="card" aria-label="Architecture highlights">
          <div className="card-header">
            <span className="card-title">Why Trezva?</span>
            <Smartphone size={18} className="text-accent" aria-hidden="true" />
          </div>
          <div className="row-list">
            <div className="tx-row">
              <div className="tx-main">
                <div className="tx-title">Built for INR (₹) + Multi-Currency</div>
                <div className="tx-meta">Indian numbering formatting with USD, EUR, GBP, AED & SGD support.</div>
              </div>
            </div>
            <div className="tx-row">
              <div className="tx-main">
                <div className="tx-title">Adaptive Mobile + Desktop Workspace</div>
                <div className="tx-meta">One-handed mobile bottom bar and multi-column desktop sidebar.</div>
              </div>
            </div>
            <div className="tx-row">
              <div className="tx-main">
                <div className="tx-title">Portable Encrypted & CSV Backups</div>
                <div className="tx-meta">Import/export CSV spreadsheets or password-protected JSON vaults anytime.</div>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

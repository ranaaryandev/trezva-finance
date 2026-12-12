import { useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Cigarette,
  Download,
  Flame,
  Landmark,
  LayoutDashboard,
  Lock,
  Menu,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Settings,
  Tags,
  Users
} from 'lucide-react';
import { Modal } from './Modal';

export type NavPageId =
  | 'dashboard'
  | 'transactions'
  | 'accounts'
  | 'budgets'
  | 'goals'
  | 'recurring'
  | 'reports'
  | 'planning'
  | 'people'
  | 'cigarettes'
  | 'categories'
  | 'settings';

interface AppShellProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  onQuickAdd: () => void;
  onLock: () => void;
  isDemoMode: boolean;
  isOffline: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  profileName: string;
  children: ReactNode;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: NavPageId; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    title: 'Core',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'transactions', label: 'Transactions', icon: Receipt },
      { id: 'accounts', label: 'Accounts & Transfers', icon: Landmark },
      { id: 'budgets', label: 'Budgets', icon: ArrowLeftRight },
      { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 }
    ]
  },
  {
    title: 'Planning',
    items: [
      { id: 'goals', label: 'Savings Goals', icon: PiggyBank },
      { id: 'recurring', label: 'Recurring & Bills', icon: Repeat },
      { id: 'planning', label: 'Calendar & Net Worth', icon: CalendarDays }
    ]
  },
  {
    title: 'Ledgers',
    items: [
      { id: 'people', label: 'People & Shared', icon: Users },
      { id: 'cigarettes', label: 'Habit Tracker', icon: Cigarette }
    ]
  },
  {
    title: 'System',
    items: [
      { id: 'categories', label: 'Categories', icon: Tags },
      { id: 'settings', label: 'Settings & Backup', icon: Settings }
    ]
  }
];

const PAGE_LABELS: Record<NavPageId, string> = {
  dashboard: 'Dashboard',
  transactions: 'Transactions',
  accounts: 'Accounts & Transfers',
  budgets: 'Budgets',
  goals: 'Savings Goals',
  recurring: 'Recurring & Subscriptions',
  reports: 'Reports & Analytics',
  planning: 'Calendar, Challenges & Net Worth',
  people: 'People & Shared Ledger',
  cigarettes: 'Cigarette & Habit Tracker',
  categories: 'Categories',
  settings: 'Settings & Data Management'
};

export function AppShell({
  activePage,
  onNavigate,
  onQuickAdd,
  onLock,
  isDemoMode,
  isOffline,
  canInstallPwa,
  onInstallPwa,
  profileName,
  children
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const navigateAndClose = (id: NavPageId) => {
    setMoreOpen(false);
    onNavigate(id);
  };

  return (
    <div className="app-layout">
      {/* Desktop Sidebar */}
      <aside className="desktop-sidebar" aria-label="Main navigation">
        <div className="brand-row" style={{ padding: '4px 6px' }}>
          <span className="brand-mark" aria-hidden="true">
            T<span className="brand-mark-dot" />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="brand-name">Trezva</div>
            <div className="muted" style={{ fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {isDemoMode ? 'Guest Demo Mode' : profileName}
            </div>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-block" onClick={onQuickAdd}>
          <Plus size={18} aria-hidden="true" />
          <span>Quick Add</span>
        </button>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="sidebar-nav-group">
              <div className="nav-section-label">{group.title}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-link ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(item.id)}
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <button type="button" className="btn btn-danger btn-block" onClick={onLock}>
          <Lock size={16} aria-hidden="true" />
          <span>{isDemoMode ? 'Exit Demo' : 'Lock Vault'}</span>
        </button>
      </aside>

      <div className="main-column">
        {/* Desktop Topbar */}
        <header className="desktop-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="card-title" style={{ fontSize: '1.15rem' }}>{PAGE_LABELS[activePage]}</h1>
            {isDemoMode ? <span className="badge badge-warn">Demo Mode (Ephemeral)</span> : null}
            {isOffline ? <span className="badge badge-blue">Offline</span> : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {canInstallPwa ? (
              <button type="button" className="btn btn-sm btn-ghost" onClick={onInstallPwa}>
                <Download size={15} aria-hidden="true" />
                <span>Install App</span>
              </button>
            ) : null}
            <button type="button" className="btn btn-sm btn-primary" onClick={onQuickAdd}>
              <Plus size={16} aria-hidden="true" />
              <span>Add Entry (N)</span>
            </button>
          </div>
        </header>

        {/* Mobile Topbar */}
        <header className="mobile-topbar">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true">
              T<span className="brand-mark-dot" />
            </span>
            <div>
              <div className="brand-name" style={{ fontSize: '1rem', lineHeight: 1.15 }}>Trezva</div>
              <div className="muted" style={{ fontSize: '0.74rem' }}>{PAGE_LABELS[activePage]}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {canInstallPwa ? (
              <button type="button" className="btn btn-sm btn-ghost" onClick={onInstallPwa} aria-label="Install app">
                <Download size={16} aria-hidden="true" />
              </button>
            ) : null}
            <button type="button" className="btn btn-sm btn-primary" onClick={onQuickAdd} aria-label="Quick add transaction">
              <Plus size={16} aria-hidden="true" />
              <span>Add</span>
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={onLock} aria-label="Lock vault">
              <Lock size={15} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="content-container" tabIndex={-1}>
          {isDemoMode ? (
            <div className="banner banner-warn no-print" style={{ marginBottom: 14 }}>
              <div>
                <strong>Guest Demo Mode:</strong> Exploring sample data in memory only. Create an encrypted vault in Settings or Exit Demo to keep your real finances private.
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={onLock}>
                Exit Demo
              </button>
            </div>
          ) : null}
          {isOffline ? (
            <div className="banner banner-ok no-print" style={{ marginBottom: 14 }}>
              <span>Offline mode active — all transactions, budgets, and reports continue saving locally.</span>
            </div>
          ) : null}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`bottom-nav-btn ${activePage === 'dashboard' ? 'active' : ''}`}
          aria-current={activePage === 'dashboard' ? 'page' : undefined}
          onClick={() => navigateAndClose('dashboard')}
        >
          <LayoutDashboard size={18} aria-hidden="true" />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${activePage === 'transactions' ? 'active' : ''}`}
          aria-current={activePage === 'transactions' ? 'page' : undefined}
          onClick={() => navigateAndClose('transactions')}
        >
          <Receipt size={18} aria-hidden="true" />
          <span>Ledger</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${activePage === 'budgets' ? 'active' : ''}`}
          aria-current={activePage === 'budgets' ? 'page' : undefined}
          onClick={() => navigateAndClose('budgets')}
        >
          <Flame size={18} aria-hidden="true" />
          <span>Budgets</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${activePage === 'accounts' ? 'active' : ''}`}
          aria-current={activePage === 'accounts' ? 'page' : undefined}
          onClick={() => navigateAndClose('accounts')}
        >
          <Landmark size={18} aria-hidden="true" />
          <span>Accounts</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${
            ['goals', 'recurring', 'reports', 'planning', 'people', 'cigarettes', 'categories', 'settings'].includes(activePage)
              ? 'active'
              : ''
          }`}
          onClick={() => setMoreOpen(true)}
        >
          <Menu size={18} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer Sheet */}
      <Modal open={moreOpen} title="All Trezva Tools" onClose={() => setMoreOpen(false)}>
        <div className="stack">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="nav-section-label">{group.title}</div>
              <div className="grid-2" style={{ gap: 8, marginTop: 4 }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`btn btn-sm ${activePage === item.id ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ justifyContent: 'flex-start' }}
                      onClick={() => navigateAndClose(item.id)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

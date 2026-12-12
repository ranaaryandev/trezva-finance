# Trezva Finance

> A private, local-first personal finance manager and installable Progressive Web App (PWA) with `AES-256-GCM` encrypted IndexedDB storage, integer-paise precision, multi-account transfers, smart budgets, savings goals, and offline support.

[![CI Pipeline](https://github.com/ranaaryandev/trezva-finance/actions/workflows/ci.yml/badge.svg)](https://github.com/ranaaryandev/trezva-finance/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/ranaaryandev/trezva-finance/actions/workflows/deploy.yml/badge.svg)](https://github.com/ranaaryandev/trezva-finance/actions/workflows/deploy.yml)
[![Tests: 13 Passing](https://img.shields.io/badge/tests-13%20passing-brightgreen.svg)](https://github.com/ranaaryandev/trezva-finance)
[![E2E: 11 Viewports Verified](https://img.shields.io/badge/E2E-11%20viewports%20verified-teal.svg)](https://github.com/ranaaryandev/trezva-finance)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

🌐 **Live Demo:** [https://ranaaryandev.github.io/trezva-finance/](https://ranaaryandev.github.io/trezva-finance/)  
📦 **GitHub Repository:** [https://github.com/ranaaryandev/trezva-finance](https://github.com/ranaaryandev/trezva-finance)

---

## Screenshots

### Landing & Desktop Workspace (Dark Mode)
![Trezva Landing Page](assets/screenshots/landing-desktop.png)

![Trezva Desktop Dashboard](assets/screenshots/dashboard-desktop-dark.png)

### Reports & Mobile Experience (Light Mode)
| Reports & Analytics (Desktop) | Mobile PWA (390px Light Mode) |
| :---: | :---: |
| ![Trezva Reports](assets/screenshots/reports-desktop.png) | <img src="assets/screenshots/dashboard-mobile-light.png" alt="Trezva Mobile Dashboard" width="260" /> |

---

## Core Highlights

- **Zero-Knowledge Local Encryption**: `PBKDF2` (`SHA-256`, `200,000` iterations, 16-byte salt) + `AES-256-GCM` (fresh 12-byte IV per save) stored in IndexedDB (`TrezvaVaultDB`), plus configurable idle auto-lock.
- **Zero Floating-Point Errors**: All monetary values use exact integer minor units (`paise` / `cents`), defaulting to `INR (₹)` with multi-currency conversion (`USD`, `EUR`, `GBP`, `AED`, `SGD`).
- **Multi-Account Ledger & Transfers**: Cash, Bank, Savings, Credit Card, Digital Wallet, and Custom accounts. Transfers move balances accurately without counting as income or expense.
- **Full Financial Planning**: Monthly & category budgets (`75%`/`90%`/`100%+` alerts), daily spending allowance, savings goals, recurring bills & subscriptions, financial calendar, no-spend challenges, net worth overview, people/shared expenses, and habit tracking.
- **Portable & Offline-Ready**: Installable mobile/desktop PWA with Service Worker offline caching, encrypted `.json` backup/restore, CSV import/export (with `CWE-1236` formula injection protection), and printable PDF reports.
- **1-Click Guest Demo Mode**: Explore all features instantly with sample data in memory before creating a private vault.

---

## Quick Start

```bash
git clone https://github.com/ranaaryandev/trezva-finance.git
cd trezva-finance
npm install
npm run dev
```

### Build & Test
```bash
npm test          # Vitest unit & integration suite
npm run build     # TypeScript check & Vite production build
npm run test:e2e  # Playwright E2E journeys + 11-viewport responsive checks
```

---

## Project Structure

```text
.github/
  ISSUE_TEMPLATE/   # Bug report & feature request templates
  workflows/        # CI pipeline & GitHub Pages deployment
docs/               # Branding research, feature docs, privacy & QA reports
public/             # Web App Manifest, Service Worker, and PWA icons
src/
  components/       # Adaptive shell, charts, modals, quick-add entry
  core/             # Crypto, IndexedDB storage, integer money, dates, validation, CSV
  styles/           # Responsive CSS design system (320px–1920px, light & dark)
  views/            # Dashboard, Transactions, Accounts, Budgets, Goals, Reports, Settings
tests/
  unit/             # Finance, crypto, validation & CSV unit tests
  e2e/              # Playwright journeys & multi-viewport overflow verification
```

---

## Documentation & Policies

- [Security Policy](SECURITY.md)
- [Privacy & Architecture](docs/PRIVACY.md)
- [Feature Documentation](docs/FEATURES.md)
- [QA, Responsive & Performance Report](docs/QA_AND_PERFORMANCE_REPORT.md)
- [Research & Brand Identity](docs/RESEARCH_AND_BRANDING.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

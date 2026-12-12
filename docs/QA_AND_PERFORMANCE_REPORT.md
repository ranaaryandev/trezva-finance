# QA, Responsive Testing & Performance Report

## 1. Automated Unit & Integration Tests (Vitest)
Executed via `npm test`:
- **`tests/unit/finance.test.ts`** (6 tests): Verified integer-paise arithmetic (`toMinorUnits`), account balances & non-double-counted transfers, 75%/90%/100%+ budget warning tiers, people debt vs pocket-money exclusion, savings goal math & net worth separation, and leap-year/month-end recurring date clamping.
- **`tests/unit/crypto-validation.test.ts`** (3 tests): Verified PBKDF2-200k + AES-256-GCM encryption with unique 12-byte IVs, wrong-password rejection, legacy v1-to-v2 vault migration, and rejection of invalid calendar dates / negative amounts.
- **`tests/unit/import-export.test.ts`** (2 tests): Verified CSV export/import round-tripping (including commas and tags) and malformed CSV rejection.
- **Observed Result**: `3 test files passed, 11 tests passed`.

## 2. End-to-End & Responsive Suite (Playwright — Headless Chrome)
Executed via `npm run test:e2e` against the production Vite preview build (`http://127.0.0.1:4173`):
- **Journeys 1–8**:
  - PWA manifest verification (`/manifest.webmanifest`).
  - Landing page → Vault creation → Onboarding setup → Quick Add Income → Budgets & over-budget warning → XSS payload literal rendering check → Account transfer → Savings goal & contribution → Recurring bill Confirm & Log → Encrypted JSON export, Vault reset, and Backup verify/restore → Offline mode transaction entry → Reload + Unlock persistence check.
  - **Zero uncaught page/console errors**.
- **Journey 9 — Multi-Viewport Responsive Matrix** (`document.documentElement.scrollWidth <= window.innerWidth` verified across Dashboard, Transactions, Accounts, Budgets, Reports, and Settings):
  - `320 x 640` (Small phone) — **PASS (0 overflow)**
  - `360 x 740` (Standard phone) — **PASS (0 overflow)**
  - `390 x 844` (Large phone) — **PASS (0 overflow)**
  - `430 x 932` (Large mobile) — **PASS (0 overflow)**
  - `667 x 375` (Phone landscape) — **PASS (0 overflow)**
  - `600 x 960` (Small tablet) — **PASS (0 overflow)**
  - `768 x 1024` (Tablet) — **PASS (0 overflow)**
  - `1024 x 768` (Large tablet / landscape) — **PASS (0 overflow)**
  - `1280 x 800` (Small laptop) — **PASS (0 overflow)**
  - `1440 x 900` (Standard desktop) — **PASS (0 overflow)**
  - `1920 x 1080` (Large desktop) — **PASS (0 overflow)**

## 3. Production Bundle Performance (`npm run build`)
- `dist/index.html`: `1.44 kB` (`0.65 kB` gzip)
- `dist/assets/index-*.css`: `14.74 kB` (`3.53 kB` gzip)
- `dist/assets/react-*.js`: `4.21 kB` (`1.58 kB` gzip)
- `dist/assets/icons-*.js`: `33.52 kB` (`8.93 kB` gzip)
- `dist/assets/db-*.js`: `99.69 kB` (`32.61 kB` gzip)
- `dist/assets/index-*.js`: `393.53 kB` (`109.39 kB` gzip)
- Total gzipped JS + CSS footprint: ~`156 kB`, zero chunk warnings, zero external runtime dependencies beyond optional `Bricolage Grotesque` Google Font with `system-ui` fallback.

## 4. Known Limitations
1. **No Cloud Sync / Google OAuth**: Intentional zero-backend design; cross-device sync uses manual encrypted JSON export/import.
2. **Domain & Trademark Clearance**: Brand availability checks for **Trezva** covered Google search, GitHub, and App/Play Store checks; formal WHOIS and legal IP India / WIPO Class 9/36/42 filings remain unverified and are required before commercial release.
3. **Lighthouse / Live Device Install Test**: Production bundle size and Playwright PWA manifest checks passed locally, while automated Lighthouse CI scoring and physical-device PWA home-screen install verification were not executed in this environment.

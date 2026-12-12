# Phase 1 & Phase 2: Project Inspection, Competitor Research & Brand Identity

## 1. Existing Project Inspection (`f:\excel\money tracker\index.html`)

### Existing Architecture & Strengths
- **Stack**: Single-file HTML (`4,707` lines) with inline CSS and vanilla JavaScript.
- **Security**: Client-side Web Crypto API (`PBKDF2` with `SHA-256`, `200,000` iterations, 16-byte random salt, `AES-256-GCM` with fresh 12-byte IV per encryption), storing only `{ v, s, iv, ct }` in `localStorage`.
- **DOM Safety**: Safe `el()` DOM builder using `textContent` (zero `innerHTML`, `alert`, `confirm`, or `prompt`).
- **Working Features**:
  - Password setup, unlock, lock, password change, and encrypted `.json` backup export/import.
  - Expenses & Income with 9 fixed categories, monthly summary bars, search, filters, sort, and Delete + Undo toast.
  - People & Shared Ledger (`spent_on_them`, `they_spent_on_me`, `lent`, `borrowed`, `pocket_money`) with settlement tracking and pocket-money exclusion from debt.
  - Cigarette Tracker with daily/monthly counts, 7-day SVG chart, monthly average, and configurable daily limit warning.
  - Manual cash adjustment (`o = desired - beforeAdjustment`), Budgets (overall + category with 80%/100%/>100% alerts), Recurring reminders with duplicate-occurrence protection, Monthly Reports with month comparison, and Global Search.

### Identified Weaknesses & Gaps
1. **Monetary Arithmetic**: Uses floating-point JS `Number` rounding (`round2`) instead of integer minor units (`paise`).
2. **Storage Scalability**: Stores entire vault inside a single `localStorage` string (~5 MB browser cap), which cannot scale cleanly to receipt attachments or large multi-year ledgers — **IndexedDB** is required.
3. **Missing Multi-Account & Transfers**: No separation of Cash, Bank Accounts, Savings Accounts, Credit Cards, or Digital Wallets, nor account-to-account transfers that avoid double-counting income/expenses.
4. **Missing Core Platform Features**: No landing page, guest/demo mode, custom categories (with icon/color & reassignment protection), savings goals, subscriptions view, CSV import/export, or printable PDF reports.
5. **Missing Premium Capabilities**: No financial calendar, spending insights, no-spend challenges, suggested daily spending allowance, net worth (assets/liabilities), receipt attachments, or smart quick-entry templates.
6. **Desktop & Tablet UX**: Currently capped at `max-width: 560px` everywhere — laptops and desktops lose multi-column dashboards, structured sidebar navigation, and keyboard ergonomics.
7. **Installable PWA**: Missing `manifest.webmanifest`, app icons, install prompt handling, and a Service Worker for true offline asset caching.
8. **Automated E2E & Responsive Testing**: Lacks Vitest unit tests and multi-viewport Playwright tests across 320px–1920px.

---

## 2. Competitor & Open-Source Research Summary

### Open-Source Ecosystem (`expense-tracker`, `personal-finance-tracker`, `budget-tracker`)
- **Common Strengths**: Local-first privacy (Actual Budget, Kosh, BeeCount), envelope/category budgeting, CSV/JSON portability, clean self-hosted web architectures.
- **Common Weaknesses**: Heavy Docker/server setup barriers for everyday users (Firefly III, Actual self-hosted), weak mobile ergonomics on desktop-first web apps, or lack of encryption at rest in browser-stored trackers.

### Commercial Benchmarks
| Product | Core Strength | UX / Architecture Lesson | Gap / Opportunity for Trezva |
| :--- | :--- | :--- | :--- |
| **Money Manager (Realbyte)** | Double-entry precision, multi-account transfers | Utilitarian, dense, slow multi-tap entry | Keep accurate account/transfer ledger while offering 3-second Quick Entry |
| **Cashew** | Local-first privacy, modern Material UI, customization | Clean visual hierarchy & custom categories/goals | Bring native-feeling web + PWA parity across mobile and desktop |
| **Monefy** | Ultra-fast 3-second daily logging | Minimal friction for everyday expenses | Provide smart quick-entry templates & recent category/account chips |
| **Wallet / Spendee** | Shared expenses, visual dashboards, multi-wallet clarity | Strong dark/light visual polish | Avoid paywalled multi-wallets & corporate cloud lock-in |
| **Actual Budget** | End-to-end encryption, local-first speed, zero-float integers | Integer minor-unit accounting + desktop keyboard speed | Add mobile-first PWA ergonomics & effortless onboarding without server setup |

**Strategic Opportunity**: Combine **local-first AES-256-GCM + IndexedDB privacy** (zero server required), **integer-paise accounting accuracy**, **ultra-fast Quick Entry**, **multi-account + shared people ledger + habit tracking**, and **adaptive Mobile Bottom Nav + Desktop Sidebar UI** in one installable PWA.

---

## 3. Phase 2 — Brand Identity & Naming Research

### 22 Original Brand-Name Candidates
1. **Trezva** — *Trésor* (treasury/vault) + *va* (flow)
2. **Nidhva** — *Nidhi* (treasure/reserve) + *va*
3. **Koshnu** — *Kosh* (treasury) + *nu*
4. **Vittora** — *Vitta* (wealth) + *ora*
5. **Vittara** — *Vitta* + *ara*
6. **Koshva** — *Kosh* + *va*
7. **Koshara** — *Kosh* + *ara*
8. **Tallyon** — *Tally* + *on*
9. **Sovra** — *Sovereign* + *aura*
10. **Bilanx** — Latin for balance sheet/scale
11. **Aurev** — *Aureum* (gold) + *rev*
12. **Muntro** — *Munt* (coin/mint) + *ro*
13. **Kovra** — Coined vault/cover term
14. **Zelver** — Coined silver/ledger term
15. **Dravik** — *Dravya* (wealth) + *-ik*
16. **Pruva** — *Prudent* + *va*
17. **Dhanva** — *Dhan* (wealth) + *va*
18. **Arthva** — *Artha* (wealth/purpose) + *va*
19. **Zelvo** — Coined modern fintech term
20. **Arthion** — *Artha* + *-ion*
21. **Ruvik** — *Rupee* / *Rubric* + *-ik*
22. **Koshin** — *Kosh* + *-in*

### Availability & Conflict Comparison (Top Candidates Investigated via Web Search)

> **Legal Disclaimer**: Absence from Google, GitHub, or app store search results does **not** constitute legal trademark clearance or domain/copyright freedom. Formal WHOIS registrar checks and attorney-led searches on IP India TMR (Classes 9, 36, 42) and WIPO Global Brand Database are required before commercial launch.

| Brand Name | Meaning | Pronunciation | Existing Usage Found | GitHub Availability | Domain Status | Trademark Findings | Brand Potential |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Trezva** | Coined from *Trésor* (treasury) + *va* (flow) | `TREZ-vuh` | Only unrelated regional construction entity (*Constructora Trezva*) & Slavic adjective | No competing finance repo found (unverified org handle) | `trezva.com` / `trezva.app` unverified (no active site indexed) | Unverified in IP India / WIPO; note phonetic proximity to *Trezor* (hardware crypto wallet) for Class 9 review | **High (Selected)** — Crisp, global, zero fintech/app-store collisions |
| **Nidhva** | *Nidhi* (treasure/fund) + *va* | `NIDH-vuh` | No active fintech app indexed | No finance repo indexed (unverified) | Unverified | Unverified; phonetic similarity to *Nidhi* / *Nidhify* financial terms must be screened | **High (Backup 1)** — Strong Indian + global resonance |
| **Koshnu** | *Kosh* (treasury) + *nu* | `KOSH-noo` | Fictional pop-culture deity reference; zero finance apps | No finance repo indexed (unverified) | Unverified | Unverified; clean of direct fintech conflicts | **Medium-High (Backup 2)** |
| **Vittora** | *Vitta* (wealth) + *ora* | `vit-TOR-uh` | **Conflict**: Active Apple/Play Store personal finance app (`vittora.app`) | Clashes with commercial app | `vittora.app` taken | Vittora Ventures/Estates LLP active | **Rejected** |
| **Sovra** | Sovereign + aura | `SOV-ruh` | **Conflict**: Active fintech platform (`sovra.money`, `sovra.finance`) | `witlox/sovra`, `yablokolabs/sovra-verify` | Taken | Active international filings | **Rejected** |
| **Koshara** | *Kosh* + *ara* | `ko-SHAR-uh` | **Conflict**: Local-first budgeting prototype & *Koshara Business Advisors* | Exists | Business site active | Class 35 filing | **Rejected** |
| **Tallyon** | Tally + on | `TAL-ee-on` | **Conflict**: App Store *Tallyonn* budget tracker + Tally Solutions | Multiple *tally* repos | Active | Heavy accounting dilution | **Rejected** |
| **Zelvo** | Coined | `ZEL-voh` | **Conflict**: Active personal finance app (`zelvo.io`) | Boilerplates | Taken | Active commercial product | **Rejected** |
| **Kovra** | Coined | `KOV-ruh` | **Conflict**: *Kovra: Warranty Tracker* (iOS) & *Kovra Studio* | `Kouwuoa/kovra` | Active | Commercial app conflict | **Rejected** |
| **Arthva** | *Artha* + *va* | `ARTH-vuh` | **Conflict**: *Arthva Derivatives Pvt Ltd*, *Arthva Capital*, investing app concept | `arthva` npm | Corporate entities | Corporate conflicts | **Rejected** |
| **Dravik** | *Dravya* + *-ik* | `DRAH-vik` | **Conflict**: `dravik` hledger finance TUI on PyPI + `draviks.com` | Active tool | Taken | Commercial conflict | **Rejected** |
| **Pruva** | Prudent + va | `PROO-vuh` | **Conflict**: *Pruva Business* POS app & `pruva.ai` | Active | Taken | Commercial conflict | **Rejected** |
| **Muntro** | Mint + ro | `MUN-troh` | **Conflict**: `muntro.app` indoor cycling app | Active app | Taken | Commercial app conflict | **Rejected** |
| **Ruvik** | Rupee + ik | `ROO-vik` | **Conflict**: *Ruvik Group LLC* utility/market apps | Developer accounts | Active | Corporate conflict | **Rejected** |

### Final Brand Decision
**Selected Brand Name**: **Trezva**  
**Tagline**: *Private Personal Finance & Money Ledger*  
**Rationale**: Zero active fintech, expense-tracker, Play Store, App Store, or GitHub finance repository collisions surfaced in research; short 6-letter global name; pairs cleanly with INR (`₹`) default and multi-currency expansion. Formal WHOIS domain registration and IP India (Classes 9, 36, 42) + WIPO trademark searches are explicitly documented as **unverified** pending legal filing, with **Nidhva** and **Koshnu** reserved as clean backup candidates.

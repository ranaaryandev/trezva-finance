# Changelog

All notable changes to **Trezva** are documented in this file.

## [2.0.0] - 2026-12-12

### Added
- **AES-256-GCM Encrypted IndexedDB Vault**: PBKDF2 (`SHA-256`, `200,000` iterations) + automatic legacy `pfm_vault_v1` migration, idle auto-lock timeout, and atomic rollback on save error.
- **Multi-Account & Transfer Engine**: Cash, Bank, Savings, Credit Card, Digital Wallet, and Custom accounts with non-double-counting transfers and manual balance reconciliation.
- **Integer Minor-Unit Accounting**: Exact paise/cent arithmetic across `INR` (`₹`) and multi-currency (`USD`, `EUR`, `GBP`, `AED`, `SGD`).
- **Complete Finance Suite**: Landing page, Guest Demo Mode, Quick Add (`N` shortcut) with templates & receipt attachments, 12 expense + 7 income customizable categories, Monthly Budgets (`75%`/`90%`/`100%+`), Savings Goals, Recurring & Subscriptions, People & Shared Ledger, Cigarette Habit Tracker, Financial Calendar, No-Spend Challenges, Net Worth Overview, and Printable PDF/CSV/JSON Exports.
- **Installable Responsive PWA**: Web App Manifest, offline Service Worker, desktop sidebar (`>= 960px`), and mobile bottom navigation (`320px`+).
- **Security Hardening**: Strict Content Security Policy, CSV formula injection neutralization (`CWE-1236`), raster-only receipt validation, and 10 MB import caps.

# Privacy & Security Architecture

## 1. Local-First, Zero-Knowledge Storage
- All financial data is stored **exclusively on your device** inside browser IndexedDB (`TrezvaVaultDB`).
- **No Backend / No Telemetry**: Trezva makes zero API calls for analytics, crash reporting, or data collection.
- **No Bank Passwords / No SMS Reading**: Trezva never asks for banking credentials, OTPs, or SMS permissions.

## 2. Cryptographic Specification
- **Key Derivation**: Web Crypto `PBKDF2` with `SHA-256`, `200,000` iterations, and a cryptographically random 16-byte salt (`crypto.getRandomValues`).
- **Encryption**: `AES-256-GCM` authenticated encryption over the serialized JSON vault, using a fresh cryptographically random 12-byte IV on every save.
- **Non-Persistence of Secrets**: Passwords and derived `CryptoKey` objects exist only in memory while unlocked and are cleared immediately when clicking **Lock Vault** or closing the tab.
- **Encrypted Backups**: Exported `.json` backups contain only `{ format, version, exportedAt, s, iv, ct }` and never contain plaintext financial records.

## 3. Input Validation & XSS Protection
- Every decrypted vault and imported backup passes strict schema validation (`src/core/validation.ts`) checking integer minor-unit amounts, calendar date validity, and entity references before replacing state.
- Atomic saves clone the vault before mutation and preserve the previous valid state if encryption or IndexedDB persistence fails.
- React JSX text rendering prevents DOM-based XSS injection; user inputs are never evaluated as raw HTML.

## 4. Known Privacy Limitations
- **Password Recovery**: Because no server or recovery escrow exists, forgotten passwords cannot be recovered without a previously exported encrypted backup (or resetting the local vault).
- **Static Hosting Scope**: Live Google OAuth / multi-device cloud sync is intentionally omitted in this zero-backend release; cross-device transfer is performed via encrypted JSON backup export/import.

# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 2.0.x   | :white_check_mark: |

## Security & Privacy Model

Trezva is engineered as a **zero-backend, local-first, AES-256-GCM encrypted** personal finance application:

1. **Client-Side Cryptography (`src/core/crypto.ts`)**:
   - Key derivation uses Web Crypto `PBKDF2` (`SHA-256`, `200,000` iterations, cryptographically random 16-byte salt).
   - Vault encryption uses `AES-256-GCM` with a fresh cryptographically random 12-byte IV on every save.
   - Passwords and derived `CryptoKey` objects exist strictly in RAM while unlocked and are cleared on manual lock or idle auto-lock timeout (`5`, `15`, or `30` minutes).
2. **Content Security Policy & Zero `eval()`**:
   - `index.html` enforces a strict Content Security Policy (`script-src 'self'; object-src 'none'; connect-src 'self'`).
   - Zero `eval()`, `new Function()`, or `innerHTML` usage with user-supplied data.
3. **CSV & Import Hardening (`src/core/importExport.ts`, `src/core/validation.ts`)**:
   - Exported CSV fields neutralize leading formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) to prevent spreadsheet formula injection (`CWE-1236`).
   - Receipt attachments are validated to raster MIME types (`image/png`, `image/jpeg`, `image/webp`) only, rejecting SVG data URLs.
   - All imported JSON/CSV files enforce a 10 MB size ceiling and strict schema validation before touching existing state.
4. **Zero Telemetry & Zero Credential Collection**:
   - No analytics, tracking scripts, bank passwords, or unofficial SMS scraping.

## Reporting a Vulnerability

If you discover a security issue, please **do not open a public GitHub issue** with exploit details. Contact the maintainer privately via GitHub Security Advisories on `ranaaryandev/trezva-finance`.

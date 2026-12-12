# Contributing to Trezva

Thank you for helping improve **Trezva**!

## Development Workflow

1. **Clone the repository**:
   ```bash
   git clone https://github.com/ranaaryandev/trezva-finance.git
   cd trezva-finance
   ```
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Start local development server**:
   ```bash
   npm run dev
   ```
4. **Run unit tests**:
   ```bash
   npm test
   ```
5. **Run TypeScript check & production build**:
   ```bash
   npm run build
   ```
6. **Run end-to-end & 11-viewport responsive tests**:
   ```bash
   npm run test:e2e
   ```

## Engineering Guidelines

- **Integer Minor Units Only**: Store and compute all money values as integer paise/cents (`toMinorUnits`, `fromMinorUnits`) — never float rupees/dollars.
- **Zero Plaintext Persistence**: Never store unencrypted financial data or passwords in `localStorage`, `sessionStorage`, or `IndexedDB`.
- **Safe Rendering & Validation**: Never use `innerHTML` or `eval()`; validate every imported or decrypted payload through `validateAndNormalizeVault()`.
- **No Secrets**: Never commit `.env` files, keys, or personal credentials.
- **Responsive Parity**: Verify layouts from `320px` mobile to `1920px` desktop with zero horizontal overflow.

# Trezva Feature Documentation

## 1. Landing, Authentication & Onboarding
- **Landing Page**: Overview of privacy, encryption, offline capability, and quick launch actions.
- **Encrypted Vault Auth**: Sign up with password (minimum 4 characters), Unlock, Lock Vault, Change Password, Reset Vault (explicit confirmation), and Encrypted Backup Restore from lock screen.
- **Guest Demo Mode**: Isolated ephemeral demo workspace pre-loaded with sample data so visitors can test every view without creating or modifying a real vault.
- **Quick Onboarding**: Configure primary currency (`INR` default) and starting Cash/Bank balances.

## 2. Dashboard
- **Date Filters**: Today, This Week, This Month, Last Month, This Year, All Time, and Custom Range.
- **Core KPIs**: Total Verified Balance across accounts, Period Income, Period Spending, Period Savings & Savings Rate.
- **Daily Spending Allowance**: Calculates suggested daily allowance from remaining overall monthly budget divided by days left in the month.
- **Real Data Insights & Health Overview**: Summarizes month-over-month spending changes, top category, exceeded budgets, and tracking consistency (strictly derived from stored transactions).
- **Charts & Summaries**: 6-Month Income vs Spending interactive SVG bar chart, category breakdowns, budget progress, upcoming bills, due reminders, and recent transactions.

## 3. Transactions & Quick Add
- **Quick Add (`N` shortcut on desktop)**: 3-second entry with saved templates, recent category/account chips, and frequent description suggestions.
- **Full Ledger**: Add, Edit, Duplicate, Delete (with Undo toast), Tagging, Notes, and Optional Receipt Image attachments (resized via Canvas and encrypted inside IndexedDB).
- **Global Search & Filtering**: Filter by keyword, type, category, account, tag, date range, and min/max amount; sort by newest, oldest, highest, or lowest.
- **CSV Portability**: Export transactions to CSV and import validated CSV files.

## 4. Accounts & Transfers
- **Account Types**: Cash, Bank Account, Savings Account, Credit Card, Digital Wallet, and Custom Accounts.
- **Transfers**: Move funds between accounts without double-counting income or expenses.
- **Balance Reconciliation**: Adjust an account's balance to match actual cash/statement balances via `adjustmentPaise` without altering transaction history.

## 5. Categories
- **12 Default Expense Categories**: Food, Transport, Shopping, Entertainment, Education, Health, Bills, Rent, Travel, Personal care, Subscriptions, Other.
- **7 Default Income Categories**: Salary, Freelancing, Business, Allowance, Investments, Gifts, Other.
- **Customization & Protection**: Create/edit custom categories with Lucide icons and color swatches; blocks deleting categories referenced by existing records until reassigned.

## 6. Budgets & Savings Goals
- **Budgets**: Monthly overall and per-category budgets with historical 6-month tracking and alert badges at 75%, 90%, and 100%+.
- **Savings Goals**: Target amounts, target dates, progress bars, contribution logging, and required monthly/daily savings calculations.

## 7. Recurring Transactions & Subscriptions
- **Schedules**: Bills, subscriptions, regular salaries, and custom-interval payments (`daily`, `weekly`, `monthly`, `yearly`, `custom`).
- **Duplicate Prevention**: Due reminders require explicit **Confirm & Log** or **Skip**, recording each processed date in `processedOccurrences` to prevent duplicate creation.

## 8. People & Shared Ledger + Habit Tracker
- **People**: Track `I spent on them`, `They spent on me`, `I lent them money`, `I took money from them`, and `Pocket money (no return)` with settlement recording. Pocket money updates cash without affecting owed balances.
- **Cigarette & Habit Tracker**: Daily/monthly counts and cost, 7-day chart, and configurable daily limit warning.

## 9. Planning Hub & Reports
- **Financial Calendar**: Month grid showing daily expenses and upcoming recurring bills.
- **No-Spend Challenges**: Track daily no-spend streaks.
- **Net Worth Overview**: Combines verified account balances with clearly labeled manual asset/liability estimates.
- **Reports & Analytics**: Monthly, weekly, daily, yearly, category, account-wise, and budget performance reports with month-to-month comparison and **Print / Save PDF** support.

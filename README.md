# FinFlow Ledger — Personal & Household Finance System

A modern personal & household finance web application built with **Next.js 16**, **Tailwind CSS v4**, **shadcn/ui**, and **Google Apps Script + Google Sheets (`clasp`)**, configured for live static deployment on **GitHub Pages** via **GitHub Actions**.

- **Repository**: https://github.com/kienth/finance
- **Live Frontend**: https://kienth.github.io/finance/

## Features

- **Executive Dashboard**: Monthly inflows, outflows, net cash flow, savings rate, loan debt totals, interactive 6-month Bar/Area cash flow toggle, outflow category donut with centered total, urgent due alerts, and mobile quick-action strip.
- **Cash Flow Ledger (In / Out)**: Unified searchable & filterable ledger covering incomes, daily expenses, bill payments, and loan payments with CSV export and mobile card views.
- **Income Streams**: Track salaries, freelance retainers, investments, and recurring schedules with category composition bar, edit modal, and one-click **Mark Received**.
- **Bills & Recurring Payments**: Track utilities, housing, subscriptions, and credit cards with Auto-Pay tags, edit modal, and one-click **Pay Bill** (logs outflow & auto-advances recurring due dates).
- **Loans & Debt Tracker**: Track original principal, remaining balance, APR, monthly payment, stacked payoff overview graph, estimated months remaining, and **Log Payment** presets (`Standard`, `+25% Extra`, `Pay Off Full`).
- **Due Date Reminder Center**: Prioritized timeline (Overdue, Due Today, Due Soon, Upcoming), notification bell, Browser Push Notifications, and automated **Google Apps Script Daily Email Digests**.
- **Google Sheets Backend (`appscript/` via `clasp`)**: Auto-provisions `Dashboard_Summary`, `Incomes`, `Bills`, `Loans`, and `Transactions` tabs with live formulas, atomic sync (`Push` / `Pull` / `Auto-Sync`), and scheduled 8:00 AM due-date reminder emails.

## Phase 1 — Local Dev & GitHub Pages Deploy

```powershell
npm install
npm run dev
```

Push `main` to `https://github.com/kienth/finance.git` and enable **Settings → Pages → Source: GitHub Actions**.

## Phase 2 — Google Apps Script + Google Sheets (`clasp`)

See the full step-by-step guide in [`appscript/README.md`](./appscript/README.md):

1. Enable **Google Apps Script API** at https://script.google.com/home/usersettings
2. Authenticate and deploy from the repo root:
   ```powershell
   npm --prefix appscript install
   npm run gas:login
   npm run gas:create
   npm run gas:push
   npm run gas:open
   ```
3. In the Apps Script editor, run `setupFinanceSheet` once, then **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`).
4. Paste the Web App URL into **Settings & Sync** in your FinFlow app, click **Test Connection**, and enable **Auto-Sync** + **Daily 8 AM Email Reminders**!

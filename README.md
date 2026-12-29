# FinFlow Ledger — Personal & Household Finance System

A modern personal & household finance web application built with **Next.js 16**, **Tailwind CSS v4**, and **shadcn/ui**, designed for static deployment on **GitHub Pages** via **GitHub Actions** and architected to sync with **Google Apps Script + Google Sheets (`clasp`)**.

## Features (Phase 1 — Live Frontend)

- **Executive Dashboard**: Monthly inflows, outflows, net cash flow, savings rate, loan debt totals, 6-month In vs Out bar chart, outflow category breakdown donut chart, urgent due alerts, and recent activity.
- **Cash Flow Ledger (In / Out)**: Unified searchable & filterable ledger covering incomes, daily expenses, bill payments, and loan payments with CSV export.
- **Income Streams**: Track salaries, freelance retainers, investments, and recurring schedules with one-click **Mark Received** (automatically logs an inflow).
- **Bills & Recurring Payments**: Track utilities, housing, subscriptions, and credit cards with Auto-Pay tags and one-click **Pay Bill** (logs an outflow and auto-advances recurring due dates).
- **Loans & Debt Tracker**: Track original principal, remaining balance, APR, monthly payment, visual payoff progress bars, and **Log Payment** support (including extra principal payments).
- **Due Date Reminder Center**: Dedicated timeline grouped by Overdue, Due Today, Due Within Reminder Window, and Upcoming, plus top-bar notification bell and optional Browser Notifications.
- **Google Apps Script & Sheets Ready**: Built-in Settings panel for your future `clasp`-deployed Apps Script Web App URL + JSON/CSV backup tools.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy Live on GitHub Pages (GitHub Actions)

- **Repository**: https://github.com/kienth/finance
- **Live URL**: https://kienth.github.io/finance/

1. Push this repository to GitHub (`https://github.com/kienth/finance.git`).
2. In your GitHub repository, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow in `.github/workflows/deploy.yml` automatically builds the static Next.js export (`out/`) with `basePath: "/finance"` and publishes your live site at `https://kienth.github.io/finance/`.

## Phase 2 (Coming Next): Google Apps Script + Google Sheets (`clasp`)

An `appscript/` workspace will be added using `clasp` to provision the `Incomes`, `Bills`, `Loans`, and `Transactions` tabs in Google Sheets, deploy the Apps Script Web App endpoint, and optionally send daily email due-date reminders via Apps Script time-driven triggers.

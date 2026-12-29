# FinFlow Ledger — Google Apps Script & Google Sheets Backend (`clasp`)

This folder contains the Google Apps Script backend managed with **`clasp`** that powers:
- **Google Sheets persistence** (`Dashboard_Summary`, `Incomes`, `Bills`, `Loans`, `Transactions`)
- **Web App JSON API** (`doGet` / `doPost`) consumed by your live Next.js frontend at `https://kienth.github.io/finance/`
- **Automated Daily Due-Date Email Digests** (overdue, due today, and due-soon bills & loans)
- **Custom Google Sheet Menu** (`FinFlow Ledger`) for 1-click sheet initialization, test emails, and daily trigger setup

## 1. Prerequisites (One-Time Google Setting)

Enable the Google Apps Script API on your Google account:
1. Open https://script.google.com/home/usersettings
2. Turn **Google Apps Script API** → **ON**

## 2. Install & Authenticate `clasp`

From the repository root (or inside `appscript/`):

```powershell
cd appscript
npm install
npm run login
```

This opens your browser to authorize `clasp` with your Google account.

## 3. Create Your Google Sheet + Apps Script Project

```powershell
npm run create
npm run push:force
```

`npm run create` automatically creates a new Google Sheet named **"FinFlow Ledger — Finance Database"** with a bound Apps Script project and generates your local `appscript/.clasp.json` (git-ignored).

## 4. Deploy as a Web App

1. Run:
   ```powershell
   npm run open:script
   ```
2. Inside the Apps Script editor:
   - Run **`setupFinanceSheet`** once (click **Run** → grant Google Sheets & Mail permissions) to auto-create and style all 5 tabs (`Dashboard_Summary`, `Incomes`, `Bills`, `Loans`, `Transactions`).
   - *(Optional, recommended)* Run **`installDailyReminderTrigger`** once to receive automatic daily 8:00 AM due-date reminder emails!
   - *(Optional security)* In **Project Settings → Script Properties**, add `FINFLOW_API_TOKEN` = any secret passphrase you choose.
3. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy** and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).

## 5. Connect Your Live Frontend

1. Open your live site (`https://kienth.github.io/finance/#settings`) or local dev server.
2. Paste the **Web App URL** (and your optional `FINFLOW_API_TOKEN`) into **Settings & Sync**.
3. Click **Test Connection**, then **Push to Sheets**, and toggle **Auto-Sync** ON!
4. *(Optional)* Enter your email under **Automated Email Reminders** and click **Send Test Email** to verify due-date digests.

## Updating the Backend Later

After editing any file in `appscript/src/`:

```powershell
cd appscript
npm run typecheck
npm run push
```

Then create a new deployment version (or update your active Web App deployment in Apps Script) so the live URL serves your changes.

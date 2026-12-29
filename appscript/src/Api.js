/**
 * FinFlow Ledger — Web App HTTP API (doGet / doPost)
 * Compatible with static Next.js frontend deployed on GitHub Pages.
 */

/**
 * Returns a JSON ContentService response.
 * @param {Record<string, any>} payload
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Verifies optional API_TOKEN stored in Script Properties.
 * If no token is configured in Script Properties, requests are allowed.
 * @param {string} [providedToken]
 * @returns {boolean}
 */
function isAuthorized_(providedToken) {
  const expected = getProp(FINFLOW_CONFIG.PROP_KEYS.API_TOKEN);
  if (!expected) return true;
  return String(providedToken || "").trim() === expected.trim();
}

/**
 * Handles GET requests: ?action=ping | ?action=pullAll
 * @param {GoogleAppsScript.Events.DoGet} e
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || "ping";
    const token = params.token || "";

    if (!isAuthorized_(token)) {
      return jsonResponse_({ ok: false, message: "Unauthorized: Invalid API token." });
    }

    const sheetInfo = setupFinanceSheet();

    if (action === "version") {
      return jsonResponse_({
        ok: true,
        version: computeFinanceVersion(),
        checkedAt: new Date().toISOString(),
      });
    }

    if (action === "ping") {
      const incomes = readSheetRecords(FINFLOW_CONFIG.SHEETS.INCOMES, FINFLOW_CONFIG.SCHEMAS.Incomes);
      const bills = readSheetRecords(FINFLOW_CONFIG.SHEETS.BILLS, FINFLOW_CONFIG.SCHEMAS.Bills);
      const loans = readSheetRecords(FINFLOW_CONFIG.SHEETS.LOANS, FINFLOW_CONFIG.SCHEMAS.Loans);
      const transactions = readSheetRecords(
        FINFLOW_CONFIG.SHEETS.TRANSACTIONS,
        FINFLOW_CONFIG.SCHEMAS.Transactions
      );

      return jsonResponse_({
        ok: true,
        message: "Connected to FinFlow Google Sheets!",
        spreadsheetUrl: sheetInfo.spreadsheetUrl,
        version: computeFinanceVersion(),
        syncedAt: new Date().toISOString(),
        counts: {
          incomes: incomes.length,
          bills: bills.length,
          loans: loans.length,
          transactions: transactions.length,
        },
      });
    }

    if (action === "pullAll") {
      const incomes = readSheetRecords(FINFLOW_CONFIG.SHEETS.INCOMES, FINFLOW_CONFIG.SCHEMAS.Incomes);
      const bills = readSheetRecords(FINFLOW_CONFIG.SHEETS.BILLS, FINFLOW_CONFIG.SCHEMAS.Bills);
      const loans = readSheetRecords(FINFLOW_CONFIG.SHEETS.LOANS, FINFLOW_CONFIG.SCHEMAS.Loans);
      const transactions = readSheetRecords(
        FINFLOW_CONFIG.SHEETS.TRANSACTIONS,
        FINFLOW_CONFIG.SCHEMAS.Transactions
      );

      let savedCategories = [];
      let savedBillCategories = [];
      try {
        const rawCats = getProp(FINFLOW_CONFIG.PROP_KEYS.INCOME_CATEGORIES);
        if (rawCats) savedCategories = JSON.parse(rawCats);
      } catch (e) {
        savedCategories = [];
      }
      try {
        const rawBillCats = getProp(FINFLOW_CONFIG.PROP_KEYS.BILL_CATEGORIES);
        if (rawBillCats) savedBillCategories = JSON.parse(rawBillCats);
      } catch (e) {
        savedBillCategories = [];
      }

      return jsonResponse_({
        ok: true,
        message: "Pulled latest records from Google Sheets.",
        spreadsheetUrl: sheetInfo.spreadsheetUrl,
        version: computeFinanceVersion(),
        syncedAt: new Date().toISOString(),
        incomeCategories: Array.isArray(savedCategories) && savedCategories.length ? savedCategories : undefined,
        billCategories: Array.isArray(savedBillCategories) && savedBillCategories.length ? savedBillCategories : undefined,
        data: {
          incomes: incomes,
          bills: bills,
          loans: loans,
          transactions: transactions,
        },
      });
    }

    return jsonResponse_({ ok: false, message: "Unknown GET action: " + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      message: err && err.message ? err.message : String(err),
    });
  }
}

/**
 * Handles POST requests (text/plain JSON body to avoid CORS preflight issues).
 * Actions: pushAll | testEmail | configure
 * @param {GoogleAppsScript.Events.DoPost} e
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const raw = (e && e.postData && e.postData.contents) || "{}";
    const body = JSON.parse(raw);
    const action = body.action || "";
    const token = body.token || "";

    if (!isAuthorized_(token)) {
      return jsonResponse_({ ok: false, message: "Unauthorized: Invalid API token." });
    }

    const sheetInfo = setupFinanceSheet();

    if (action === "pushAll") {
      const payload = body.payload || {};
      const incomes = Array.isArray(payload.incomes) ? payload.incomes : [];
      const bills = Array.isArray(payload.bills) ? payload.bills : [];
      const loans = Array.isArray(payload.loans) ? payload.loans : [];
      const transactions = Array.isArray(payload.transactions) ? payload.transactions : [];

      writeSheetRecords(FINFLOW_CONFIG.SHEETS.INCOMES, FINFLOW_CONFIG.SCHEMAS.Incomes, incomes);
      writeSheetRecords(FINFLOW_CONFIG.SHEETS.BILLS, FINFLOW_CONFIG.SCHEMAS.Bills, bills);
      writeSheetRecords(FINFLOW_CONFIG.SHEETS.LOANS, FINFLOW_CONFIG.SCHEMAS.Loans, loans);
      writeSheetRecords(
        FINFLOW_CONFIG.SHEETS.TRANSACTIONS,
        FINFLOW_CONFIG.SCHEMAS.Transactions,
        transactions
      );

      if (body.config) {
        if (body.config.reminderDays) {
          setProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_DAYS, String(body.config.reminderDays));
        }
        if (body.config.reminderEmail !== undefined) {
          setProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_EMAIL, String(body.config.reminderEmail));
        }
        if (body.config.currencySymbol) {
          setProp(FINFLOW_CONFIG.PROP_KEYS.CURRENCY_SYMBOL, String(body.config.currencySymbol));
        }
        if (Array.isArray(body.config.incomeCategories) && body.config.incomeCategories.length) {
          setProp(
            FINFLOW_CONFIG.PROP_KEYS.INCOME_CATEGORIES,
            JSON.stringify(body.config.incomeCategories)
          );
        }
        if (Array.isArray(body.config.billCategories) && body.config.billCategories.length) {
          setProp(
            FINFLOW_CONFIG.PROP_KEYS.BILL_CATEGORIES,
            JSON.stringify(body.config.billCategories)
          );
        }
      }

      const syncedAt = new Date().toISOString();
      setProp(FINFLOW_CONFIG.PROP_KEYS.LAST_SYNCED_AT, syncedAt);
      ensureSummaryTab_(getFinanceSpreadsheet());

      return jsonResponse_({
        ok: true,
        message:
          "Synced " +
          incomes.length +
          " incomes, " +
          bills.length +
          " bills, " +
          loans.length +
          " loans & " +
          transactions.length +
          " transactions to Google Sheets.",
        spreadsheetUrl: sheetInfo.spreadsheetUrl,
        version: computeFinanceVersion(),
        syncedAt: syncedAt,
      });
    }

    if (action === "testEmail") {
      if (body.reminderEmail) {
        setProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_EMAIL, String(body.reminderEmail));
      }
      if (body.reminderDays) {
        setProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_DAYS, String(body.reminderDays));
      }
      if (body.currencySymbol) {
        setProp(FINFLOW_CONFIG.PROP_KEYS.CURRENCY_SYMBOL, String(body.currencySymbol));
      }
      const res = sendDueDateReminders(true, body.reminderEmail);
      return jsonResponse_({
        ok: res.sent,
        message: res.message,
        spreadsheetUrl: sheetInfo.spreadsheetUrl,
        counts: res.counts,
      });
    }

    if (action === "configure") {
      if (body.reminderDays) {
        setProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_DAYS, String(body.reminderDays));
      }
      if (body.reminderEmail !== undefined) {
        setProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_EMAIL, String(body.reminderEmail));
      }
      if (body.currencySymbol) {
        setProp(FINFLOW_CONFIG.PROP_KEYS.CURRENCY_SYMBOL, String(body.currencySymbol));
      }
      if (body.enableDailyEmail === true) {
        installDailyReminderTrigger(typeof body.hour === "number" ? body.hour : 8);
      } else if (body.enableDailyEmail === false) {
        removeDailyReminderTriggers();
      }
      return jsonResponse_({
        ok: true,
        message: "Apps Script notification settings updated.",
        spreadsheetUrl: sheetInfo.spreadsheetUrl,
      });
    }

    return jsonResponse_({ ok: false, message: "Unknown POST action: " + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      message: err && err.message ? err.message : String(err),
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {
      // Ignore if lock was not held
    }
  }
}

/**
 * FinFlow Ledger — Google Sheets Provisioning, Formatting & CRUD
 */

/**
 * Resolves the target Spreadsheet:
 * 1. Container-bound active spreadsheet (recommended when created with `clasp create --type sheets`)
 * 2. Saved SPREADSHEET_ID in Script Properties
 * 3. Automatically creates a new spreadsheet and saves its ID
 * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function getFinanceSpreadsheet() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) {
      setProp(FINFLOW_CONFIG.PROP_KEYS.SPREADSHEET_ID, active.getId());
      return active;
    }
  } catch (e) {
    // Standalone web app execution without active spreadsheet
  }

  const savedId = getProp(FINFLOW_CONFIG.PROP_KEYS.SPREADSHEET_ID);
  if (savedId) {
    return SpreadsheetApp.openById(savedId);
  }

  const created = SpreadsheetApp.create("FinFlow Ledger — Finance Database");
  setProp(FINFLOW_CONFIG.PROP_KEYS.SPREADSHEET_ID, created.getId());
  return created;
}

/**
 * Ensures all FinFlow tabs exist with clean frozen headers, filters, and live summary formulas.
 * Safe to run repeatedly (idempotent).
 * @returns {{ spreadsheetId: string, spreadsheetUrl: string }}
 */
function setupFinanceSheet() {
  const ss = getFinanceSpreadsheet();

  ensureDataTab_(ss, FINFLOW_CONFIG.SHEETS.INCOMES, FINFLOW_CONFIG.SCHEMAS.Incomes, "#059669");
  ensureDataTab_(ss, FINFLOW_CONFIG.SHEETS.BILLS, FINFLOW_CONFIG.SCHEMAS.Bills, "#d97706");
  ensureDataTab_(ss, FINFLOW_CONFIG.SHEETS.LOANS, FINFLOW_CONFIG.SCHEMAS.Loans, "#2563eb");
  ensureDataTab_(ss, FINFLOW_CONFIG.SHEETS.SAVINGS, FINFLOW_CONFIG.SCHEMAS.Savings, "#0d9488");
  ensureDataTab_(
    ss,
    FINFLOW_CONFIG.SHEETS.TRANSACTIONS,
    FINFLOW_CONFIG.SCHEMAS.Transactions,
    "#334155"
  );
  ensureCategoriesTab_(ss);
  ensureSummaryTab_(ss);

  // Remove default empty Sheet1 if still present and untouched
  const defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  return {
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
  };
}

/**
 * Creates or validates a single data tab with styled frozen header row.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {string} name
 * @param {string[]} headers
 * @param {string} headerHex
 */
function ensureDataTab_(ss, name, headers, headerHex) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    const range = sheet.getRange(1, 1, 1, headers.length);
    range.setValues([headers]);
    range
      .setBackground(headerHex)
      .setFontColor("#ffffff")
      .setFontWeight("bold")
      .setHorizontalAlignment("left");
    sheet.setFrozenRows(1);
    sheet.setRowHeight(1, 30);
    for (let i = 1; i <= headers.length; i++) {
      sheet.setColumnWidth(i, i === 1 ? 150 : 140);
    }
  }
}

/**
 * Creates or refreshes the executive Dashboard_Summary sheet with live Google Sheets formulas.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 */
function ensureSummaryTab_(ss) {
  let sheet = ss.getSheetByName(FINFLOW_CONFIG.SHEETS.SUMMARY);
  if (!sheet) {
    sheet = ss.insertSheet(FINFLOW_CONFIG.SHEETS.SUMMARY, 0);
  }

  const lastSynced = getProp(FINFLOW_CONFIG.PROP_KEYS.LAST_SYNCED_AT, "Not synced yet");
  const rows = [
    ["FinFlow Ledger — Live Financial Summary", ""],
    ["Last Synced", lastSynced],
    ["Live Web Dashboard", FINFLOW_CONFIG.LIVE_WEB_URL],
    ["", ""],
    ["Metric", "Value"],
    ["Total Money In (All Transactions)", '=SUMIF(Transactions!B:B, "in", Transactions!F:F)'],
    ["Total Money Out (All Transactions)", '=SUMIF(Transactions!B:B, "out", Transactions!F:F)'],
    ["Net Cash Flow", "=B6-B7"],
    ["Received Income Total", '=SUMIF(Incomes!I:I, "received", Incomes!E:E)'],
    ["Expected Income Pending", '=SUMIF(Incomes!I:I, "expected", Incomes!E:E)'],
    ["Unpaid Bills Total", '=SUMIF(Bills!I:I, "unpaid", Bills!E:E)'],
    ["Unpaid Bills Count", '=COUNTIF(Bills!I:I, "unpaid")'],
    ["Total Active Loan Debt", '=SUMIF(Loans!L:L, "active", Loans!F:F)'],
    ["Monthly Loan Commitment", '=SUMIF(Loans!L:L, "active", Loans!H:H)'],
    ["Active Loans Count", '=COUNTIF(Loans!L:L, "active")'],
    ["Total Savings Balance", "=SUM(Savings!E:E)"],
    ["Total Savings Goal Target", "=SUM(Savings!D:D)"],
  ];

  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);

  sheet
    .getRange("A1:B1")
    .merge()
    .setBackground("#065f46")
    .setFontColor("#ffffff")
    .setFontWeight("bold")
    .setFontSize(13);
  sheet.setRowHeight(1, 34);

  sheet
    .getRange("A5:B5")
    .setBackground("#1e293b")
    .setFontColor("#ffffff")
    .setFontWeight("bold");

  // Format currency rows in Philippine Peso (₱)
  sheet.getRange("B6:B11").setNumberFormat('"₱"#,##0.00');
  sheet.getRange("B13:B14").setNumberFormat('"₱"#,##0.00');
  sheet.getRange("B16:B17").setNumberFormat('"₱"#,##0.00');
  sheet.getRange("B12").setNumberFormat("#,##0");
  sheet.getRange("B15").setNumberFormat("#,##0");
  sheet.getRange("A6:A17").setFontWeight("bold");

  sheet.setColumnWidth(1, 290);
  sheet.setColumnWidth(2, 260);
  sheet.setFrozenRows(5);
}

/**
 * Reads all rows from a named data tab into an array of objects.
 * @param {string} sheetName
 * @param {string[]} columns
 * @returns {Record<string, any>[]}
 */
function readSheetRecords(sheetName, columns) {
  const ss = getFinanceSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) {
    return [];
  }

  const numRows = sheet.getLastRow() - 1;
  const values = sheet.getRange(2, 1, numRows, columns.length).getValues();
  const records = [];

  for (let r = 0; r < values.length; r++) {
    const row = values[r];
    if (!row[0] && !row[1]) continue;

    /** @type {Record<string, any>} */
    const obj = {};
    for (let c = 0; c < columns.length; c++) {
      const key = columns[c];
      let val = row[c];

      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
      }

      if (FINFLOW_CONFIG.NUMERIC_FIELDS[key]) {
        obj[key] = val === "" || val === null ? 0 : Number(val);
      } else if (FINFLOW_CONFIG.BOOLEAN_FIELDS[key]) {
        obj[key] = val === true || String(val).toLowerCase() === "true";
      } else if (val !== "" && val !== null && val !== undefined) {
        obj[key] = String(val);
      }
    }
    records.push(obj);
  }

  return records;
}

/**
 * Replaces all data rows in a named tab with the provided records.
 * @param {string} sheetName
 * @param {string[]} columns
 * @param {Record<string, any>[]} records
 */
function writeSheetRecords(sheetName, columns, records) {
  const ss = getFinanceSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    setupFinanceSheet();
    sheet = ss.getSheetByName(sheetName);
  }
  if (!sheet) return;

  // Clear existing data rows while keeping header row intact
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, columns.length).clearContent();
  }

  if (!Array.isArray(records) || records.length === 0) {
    return;
  }

  const rows = records.map(function (rec) {
    return columns.map(function (col) {
      const val = rec ? rec[col] : "";
      if (val === undefined || val === null) return "";
      return val;
    });
  });

  const targetRange = sheet.getRange(2, 1, rows.length, columns.length);
  targetRange.setValues(rows);

  // Format amount columns nicely
  columns.forEach(function (col, idx) {
    if (
      col === "amount" ||
      col === "principalAmount" ||
      col === "remainingBalance" ||
      col === "monthlyPayment" ||
      col === "targetAmount" ||
      col === "currentBalance"
    ) {
      sheet.getRange(2, idx + 1, rows.length, 1).setNumberFormat('"₱"#,##0.00');
    }
  });
}

/**
 * Creates the Categories tab (columns: type, name) and seeds default income & bill categories
 * if the tab is empty. Anyone who edits this tab in Google Sheets updates the dropdowns for all users.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 */
function ensureCategoriesTab_(ss) {
  let sheet = ss.getSheetByName(FINFLOW_CONFIG.SHEETS.CATEGORIES);
  let isBrandNew = false;
  if (!sheet) {
    sheet = ss.insertSheet(FINFLOW_CONFIG.SHEETS.CATEGORIES);
    isBrandNew = true;
  }

  const headers = FINFLOW_CONFIG.SCHEMAS.Categories;
  if (sheet.getLastRow() === 0) {
    isBrandNew = true;
    const range = sheet.getRange(1, 1, 1, headers.length);
    range.setValues([headers]);
    range
      .setBackground("#7c3aed")
      .setFontColor("#ffffff")
      .setFontWeight("bold")
      .setHorizontalAlignment("left");
    sheet.setFrozenRows(1);
    sheet.setRowHeight(1, 30);
    sheet.setColumnWidth(1, 120);
    sheet.setColumnWidth(2, 220);
  }

  if (isBrandNew && sheet.getLastRow() <= 1) {
    const seedRows = [];
    FINFLOW_CONFIG.DEFAULT_INCOME_CATEGORIES.forEach(function (name) {
      seedRows.push(["income", name]);
    });
    FINFLOW_CONFIG.DEFAULT_BILL_CATEGORIES.forEach(function (name) {
      seedRows.push(["bill", name]);
    });
    FINFLOW_CONFIG.DEFAULT_SAVINGS_CATEGORIES.forEach(function (name) {
      seedRows.push(["savings", name]);
    });
    if (seedRows.length > 0) {
      sheet.getRange(2, 1, seedRows.length, 2).setValues(seedRows);
    }
  }
}

/**
 * Reads incomeCategories, billCategories, and savingsCategories directly from the Google Sheet Categories tab.
 * @returns {{ incomeCategories: string[], billCategories: string[], savingsCategories: string[] }}
 */
function readCategoriesSheet() {
  const ss = getFinanceSpreadsheet();
  ensureCategoriesTab_(ss);
  const sheet = ss.getSheetByName(FINFLOW_CONFIG.SHEETS.CATEGORIES);
  if (!sheet || sheet.getLastRow() <= 1) {
    return {
      incomeCategories: FINFLOW_CONFIG.DEFAULT_INCOME_CATEGORIES.slice(),
      billCategories: FINFLOW_CONFIG.DEFAULT_BILL_CATEGORIES.slice(),
      savingsCategories: FINFLOW_CONFIG.DEFAULT_SAVINGS_CATEGORIES.slice(),
    };
  }

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  /** @type {string[]} */
  const incomeCategories = [];
  /** @type {string[]} */
  const billCategories = [];
  /** @type {string[]} */
  const savingsCategories = [];
  /** @type {Record<string, boolean>} */
  const seenInc = {};
  /** @type {Record<string, boolean>} */
  const seenBill = {};
  /** @type {Record<string, boolean>} */
  const seenSav = {};

  for (let i = 0; i < values.length; i++) {
    const type = String(values[i][0] || "").trim().toLowerCase();
    const name = String(values[i][1] || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();

    if (type === "income" && !seenInc[key]) {
      seenInc[key] = true;
      incomeCategories.push(name);
    } else if (type === "bill" && !seenBill[key]) {
      seenBill[key] = true;
      billCategories.push(name);
    } else if (type === "savings" && !seenSav[key]) {
      seenSav[key] = true;
      savingsCategories.push(name);
    }
  }

  return {
    incomeCategories:
      incomeCategories.length > 0
        ? incomeCategories
        : FINFLOW_CONFIG.DEFAULT_INCOME_CATEGORIES.slice(),
    billCategories:
      billCategories.length > 0
        ? billCategories
        : FINFLOW_CONFIG.DEFAULT_BILL_CATEGORIES.slice(),
    savingsCategories:
      savingsCategories.length > 0
        ? savingsCategories
        : FINFLOW_CONFIG.DEFAULT_SAVINGS_CATEGORIES.slice(),
  };
}

/**
 * Writes incomeCategories, billCategories, and savingsCategories into the Google Sheet Categories tab.
 * @param {string[]} incomeCategories
 * @param {string[]} billCategories
 * @param {string[]} [savingsCategories]
 */
function writeCategoriesSheet(incomeCategories, billCategories, savingsCategories) {
  const ss = getFinanceSpreadsheet();
  ensureCategoriesTab_(ss);
  const sheet = ss.getSheetByName(FINFLOW_CONFIG.SHEETS.CATEGORIES);
  if (!sheet) return;

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 2).clearContent();
  }

  const rows = [];
  if (Array.isArray(incomeCategories)) {
    incomeCategories.forEach(function (name) {
      const cleaned = String(name || "").trim();
      if (cleaned) rows.push(["income", cleaned]);
    });
  }
  if (Array.isArray(billCategories)) {
    billCategories.forEach(function (name) {
      const cleaned = String(name || "").trim();
      if (cleaned) rows.push(["bill", cleaned]);
    });
  }
  if (Array.isArray(savingsCategories)) {
    savingsCategories.forEach(function (name) {
      const cleaned = String(name || "").trim();
      if (cleaned) rows.push(["savings", cleaned]);
    });
  }

  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, 2).setValues(rows);
  }
}

/**
 * Computes a compact SHA-256 fingerprint across all data tabs (including Categories) so clients can
 * detect any manual Sheet edit, deletion, category change, or remote push with a tiny ~70-byte check.
 * @returns {string}
 */
function computeFinanceVersion() {
  const ss = getFinanceSpreadsheet();
  const names = [
    FINFLOW_CONFIG.SHEETS.INCOMES,
    FINFLOW_CONFIG.SHEETS.BILLS,
    FINFLOW_CONFIG.SHEETS.LOANS,
    FINFLOW_CONFIG.SHEETS.SAVINGS,
    FINFLOW_CONFIG.SHEETS.TRANSACTIONS,
    FINFLOW_CONFIG.SHEETS.CATEGORIES,
  ];

  const parts = names.map(function (name) {
    const sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() <= 1) return name + ":0";
    const vals = sheet
      .getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn())
      .getValues();
    return name + ":" + JSON.stringify(vals);
  });

  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    parts.join("|"),
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (b) {
      const hex = (b < 0 ? b + 256 : b).toString(16);
      return hex.length === 1 ? "0" + hex : hex;
    })
    .join("")
    .slice(0, 16);
}

/**
 * Adds a custom FinFlow menu inside the Google Sheet UI.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("FinFlow Ledger")
      .addItem("Initialize / Format Sheets", "setupFinanceSheet")
      .addSeparator()
      .addItem("Send Due-Date Email Now", "sendTestDueDateEmail")
      .addItem("Enable Daily 8 AM Reminders", "installDailyReminderTrigger")
      .addItem("Disable Daily Reminders", "removeDailyReminderTriggers")
      .addToUi();
  } catch (e) {
    // Ignore when run outside container UI
  }
}

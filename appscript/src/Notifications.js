/**
 * FinFlow Ledger — Automated Due-Date Email Notifications & Daily Triggers
 */

/**
 * Calculates calendar day difference between YYYY-MM-DD strings.
 * @param {string} fromISO
 * @param {string} toISO
 * @returns {number}
 */
function daysBetweenISOGas_(fromISO, toISO) {
  const aParts = String(fromISO).split("-").map(Number);
  const bParts = String(toISO).split("-").map(Number);
  const a = new Date(aParts[0], (aParts[1] || 1) - 1, aParts[2] || 1);
  const b = new Date(bParts[0], (bParts[1] || 1) - 1, bParts[2] || 1);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Formats a number with currency symbol.
 * @param {number} amount
 * @param {string} symbol
 * @returns {string}
 */
function formatMoneyGas_(amount, symbol) {
  return (
    symbol +
    Number(amount || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

/**
 * Scans unpaid Bills and active Loans and sends an HTML due-date reminder digest.
 * Can be called automatically via daily trigger or manually from the frontend/sheet menu.
 * @param {boolean} [forceSend] Send even if no items are due soon (useful for tests)
 * @param {string} [overrideEmail] Optional recipient email override
 * @returns {{ sent: boolean, recipient: string, counts: { overdue: number, today: number, soon: number }, message: string }}
 */
function sendDueDateReminders(forceSend, overrideEmail) {
  setupFinanceSheet();
  const ss = getFinanceSpreadsheet();
  const tz = Session.getScriptTimeZone();
  const todayISO = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");

  const reminderDays = Number(
    getProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_DAYS, String(FINFLOW_CONFIG.DEFAULT_REMINDER_DAYS))
  );
  const currencySymbol = getProp(
    FINFLOW_CONFIG.PROP_KEYS.CURRENCY_SYMBOL,
    FINFLOW_CONFIG.DEFAULT_CURRENCY_SYMBOL
  );

  const recipient =
    (overrideEmail && String(overrideEmail).trim()) ||
    getProp(FINFLOW_CONFIG.PROP_KEYS.REMINDER_EMAIL) ||
    Session.getEffectiveUser().getEmail();

  if (!recipient) {
    return {
      sent: false,
      recipient: "",
      counts: { overdue: 0, today: 0, soon: 0 },
      message: "No recipient email configured.",
    };
  }

  const bills = readSheetRecords(FINFLOW_CONFIG.SHEETS.BILLS, FINFLOW_CONFIG.SCHEMAS.Bills);
  const loans = readSheetRecords(FINFLOW_CONFIG.SHEETS.LOANS, FINFLOW_CONFIG.SCHEMAS.Loans);

  const overdue = [];
  const dueToday = [];
  const dueSoon = [];

  bills.forEach(function (b) {
    if (b.status === "paid" || !b.dueDate) return;
    const diff = daysBetweenISOGas_(todayISO, b.dueDate);
    const item = {
      kind: "Bill",
      title: b.name || "Bill",
      subtitle: b.provider || b.category || "",
      amount: Number(b.amount || 0),
      dueDate: b.dueDate,
      diff: diff,
      autoPay: Boolean(b.autoPay),
    };
    if (diff < 0) overdue.push(item);
    else if (diff === 0) dueToday.push(item);
    else if (diff <= reminderDays) dueSoon.push(item);
  });

  loans.forEach(function (l) {
    if (l.status === "paid_off" || Number(l.remainingBalance || 0) <= 0 || !l.nextDueDate) return;
    const diff = daysBetweenISOGas_(todayISO, l.nextDueDate);
    const item = {
      kind: "Loan",
      title: l.name || "Loan",
      subtitle: l.lender || l.type || "",
      amount: Math.min(Number(l.monthlyPayment || 0), Number(l.remainingBalance || 0)),
      dueDate: l.nextDueDate,
      diff: diff,
      autoPay: false,
    };
    if (diff < 0) overdue.push(item);
    else if (diff === 0) dueToday.push(item);
    else if (diff <= reminderDays) dueSoon.push(item);
  });

  const totalCount = overdue.length + dueToday.length + dueSoon.length;
  if (totalCount === 0 && !forceSend) {
    return {
      sent: false,
      recipient: recipient,
      counts: { overdue: 0, today: 0, soon: 0 },
      message: "No bills or loans due within the reminder window.",
    };
  }

  const sortByDiff = function (a, b) {
    return a.diff - b.diff;
  };
  overdue.sort(sortByDiff);
  dueToday.sort(sortByDiff);
  dueSoon.sort(sortByDiff);

  const renderSection = function (title, color, list) {
    if (!list.length) return "";
    const rows = list
      .map(function (it) {
        const rel =
          it.diff < 0
            ? Math.abs(it.diff) + "d overdue"
            : it.diff === 0
            ? "Due today"
            : "In " + it.diff + "d";
        return (
          '<tr>' +
          '<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">' +
          '<strong style="color:#0f172a;">' +
          it.title +
          "</strong>" +
          (it.autoPay
            ? ' <span style="font-size:11px;background:#e2e8f0;color:#334155;padding:2px 6px;border-radius:99px;">Auto-Pay</span>'
            : "") +
          '<div style="font-size:12px;color:#64748b;">' +
          it.kind +
          " · " +
          it.subtitle +
          " · " +
          it.dueDate +
          " (" +
          rel +
          ")</div></td>" +
          '<td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;white-space:nowrap;color:#0f172a;">' +
          (it.amount > 0 ? formatMoneyGas_(it.amount, currencySymbol) : "Variable (TBD)") +
          "</td></tr>"
        );
      })
      .join("");

    return (
      '<div style="margin:18px 0;">' +
      '<div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:' +
      color +
      ';margin-bottom:6px;">' +
      title +
      " (" +
      list.length +
      ")</div>" +
      '<table style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;">' +
      rows +
      "</table></div>"
    );
  };

  const totalDueAmount = overdue
    .concat(dueToday, dueSoon)
    .reduce(function (s, i) {
      return s + i.amount;
    }, 0);

  const subject =
    overdue.length > 0
      ? "[FinFlow Alert] " + overdue.length + " Overdue & " + (dueToday.length + dueSoon.length) + " Upcoming Payments"
      : totalCount > 0
      ? "[FinFlow Reminder] " + totalCount + " Payment(s) Due Within " + reminderDays + " Days"
      : "[FinFlow] Test Due-Date Reminder — All Caught Up!";

  const htmlBody =
    '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#f8fafc;color:#0f172a;">' +
    '<div style="background:#059669;color:#ffffff;padding:18px 20px;border-radius:12px;">' +
    '<div style="font-size:18px;font-weight:700;">FinFlow Ledger — Due Date Digest</div>' +
    '<div style="font-size:13px;opacity:0.9;margin-top:4px;">Date: ' +
    todayISO +
    " · Total Due Soon: <strong>" +
    formatMoneyGas_(totalDueAmount, currencySymbol) +
    "</strong></div></div>" +
    (totalCount === 0
      ? '<p style="margin:20px 0;padding:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;color:#065f46;">All bills and loan installments are caught up! No obligations due within the next ' +
        reminderDays +
        " days.</p>"
      : renderSection("Overdue", "#dc2626", overdue) +
        renderSection("Due Today", "#d97706", dueToday) +
        renderSection("Due Within " + reminderDays + " Days", "#ea580c", dueSoon)) +
    '<div style="margin-top:24px;text-align:center;">' +
    '<a href="' +
    FINFLOW_CONFIG.LIVE_WEB_URL +
    '#due-dates" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;margin-right:8px;">Open Live Dashboard</a>' +
    '<a href="' +
    ss.getUrl() +
    '" style="display:inline-block;background:#ffffff;color:#0f172a;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;border:1px solid #cbd5e1;">Open Google Sheet</a>' +
    "</div></div>";

  MailApp.sendEmail({
    to: recipient,
    subject: subject,
    htmlBody: htmlBody,
    body:
      "FinFlow Ledger Due Date Digest (" +
      todayISO +
      ")\nOverdue: " +
      overdue.length +
      ", Due Today: " +
      dueToday.length +
      ", Due Soon: " +
      dueSoon.length +
      "\nTotal: " +
      formatMoneyGas_(totalDueAmount, currencySymbol) +
      "\nDashboard: " +
      FINFLOW_CONFIG.LIVE_WEB_URL,
  });

  return {
    sent: true,
    recipient: recipient,
    counts: { overdue: overdue.length, today: dueToday.length, soon: dueSoon.length },
    message: "Reminder email sent to " + recipient,
  };
}

/**
 * Convenience function callable from the Google Sheet menu or Apps Script editor.
 */
function sendTestDueDateEmail() {
  return sendDueDateReminders(true);
}

/**
 * Installs a single daily 8 AM time-driven trigger for sendDueDateReminders.
 * Idempotent: clears previous FinFlow reminder triggers before creating one.
 * @param {number} [hour]
 */
function installDailyReminderTrigger(hour) {
  removeDailyReminderTriggers();
  const targetHour = typeof hour === "number" ? hour : 8;
  ScriptApp.newTrigger("sendDueDateReminders")
    .timeBased()
    .everyDays(1)
    .atHour(targetHour)
    .create();
}

/**
 * Removes any existing daily reminder triggers.
 */
function removeDailyReminderTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === "sendDueDateReminders") {
      ScriptApp.deleteTrigger(t);
    }
  });
}

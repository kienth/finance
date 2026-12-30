/**
 * FinFlow Ledger — Configuration & Schema Definitions
 * Matches the Next.js frontend TypeScript models 1-to-1.
 */

const FINFLOW_CONFIG = {
  APP_NAME: "FinFlow Ledger",
  LIVE_WEB_URL: "https://kienth.github.io/finance/",
  DEFAULT_REMINDER_DAYS: 7,
  DEFAULT_CURRENCY_SYMBOL: "₱",
  PROP_KEYS: {
    SPREADSHEET_ID: "FINFLOW_SPREADSHEET_ID",
    API_TOKEN: "FINFLOW_API_TOKEN",
    REMINDER_EMAIL: "FINFLOW_REMINDER_EMAIL",
    REMINDER_DAYS: "FINFLOW_REMINDER_DAYS",
    CURRENCY_SYMBOL: "FINFLOW_CURRENCY_SYMBOL",
    INCOME_CATEGORIES: "FINFLOW_INCOME_CATEGORIES",
    BILL_CATEGORIES: "FINFLOW_BILL_CATEGORIES",
    LAST_SYNCED_AT: "FINFLOW_LAST_SYNCED_AT",
  },
  SHEETS: {
    SUMMARY: "Dashboard_Summary",
    INCOMES: "Incomes",
    BILLS: "Bills",
    LOANS: "Loans",
    SAVINGS: "Savings",
    TRANSACTIONS: "Transactions",
    CATEGORIES: "Categories",
  },
  DEFAULT_INCOME_CATEGORIES: [
    "Salary",
    "Business",
    "Freelance",
    "Side Hustle",
    "Investments",
    "Rental",
    "Commission",
    "Bonus",
    "Remittance",
    "Allowance",
    "Other",
  ],
  DEFAULT_BILL_CATEGORIES: [
    "Housing",
    "Electricity",
    "Water",
    "Internet & Phone",
    "Groceries",
    "Food & Dining",
    "Transportation",
    "Subscriptions",
    "Credit Card",
    "Insurance",
    "Health",
    "Shopping",
    "Education",
    "Condo / HOA",
    "Other",
  ],
  DEFAULT_SAVINGS_CATEGORIES: [
    "Emergency Fund",
    "Pag-IBIG MP2",
    "Travel",
    "Home",
    "Education",
    "Investment",
    "Retirement",
    "Purchase Goal",
    "General",
  ],
  SCHEMAS: {
    Incomes: [
      "id",
      "name",
      "source",
      "category",
      "amount",
      "frequency",
      "receivedDate",
      "nextExpectedDate",
      "status",
      "account",
      "notes",
      "createdAt",
    ],
    Bills: [
      "id",
      "name",
      "provider",
      "category",
      "amount",
      "dueDate",
      "frequency",
      "autoPay",
      "status",
      "lastPaidDate",
      "account",
      "notes",
      "createdAt",
    ],
    Loans: [
      "id",
      "name",
      "lender",
      "type",
      "principalAmount",
      "remainingBalance",
      "interestRate",
      "monthlyPayment",
      "nextDueDate",
      "startDate",
      "endDate",
      "status",
      "paymentsMade",
      "notes",
      "createdAt",
    ],
    Savings: [
      "id",
      "name",
      "category",
      "targetAmount",
      "currentBalance",
      "targetDate",
      "notes",
      "createdAt",
    ],
    Transactions: [
      "id",
      "type",
      "kind",
      "title",
      "category",
      "amount",
      "date",
      "account",
      "relatedId",
      "notes",
      "createdAt",
    ],
    Categories: ["type", "name"],
  },
  NUMERIC_FIELDS: {
    amount: true,
    principalAmount: true,
    remainingBalance: true,
    interestRate: true,
    monthlyPayment: true,
    paymentsMade: true,
    targetAmount: true,
    currentBalance: true,
  },
  BOOLEAN_FIELDS: {
    autoPay: true,
  },
};

/**
 * Helper to read a script property with fallback.
 * @param {string} key
 * @param {string} [fallback]
 * @returns {string}
 */
function getProp(key, fallback) {
  const val = PropertiesService.getScriptProperties().getProperty(key);
  return val !== null && val !== "" ? val : fallback || "";
}

/**
 * Helper to set a script property.
 * @param {string} key
 * @param {string} value
 */
function setProp(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, String(value ?? ""));
}

export type CurrencyCode = "USD" | "PHP" | "EUR" | "GBP" | "SGD" | "JPY" | "AUD" | "CAD";

export type Frequency = "once" | "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";

export type IncomeCategory = string;

export const DEFAULT_INCOME_CATEGORIES: string[] = [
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
];

export type BillCategory = string;

export const DEFAULT_BILL_CATEGORIES: string[] = [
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
];

export type ExpenseCategory =
  | "Food & Dining"
  | "Groceries"
  | "Transportation"
  | "Shopping"
  | "Health"
  | "Entertainment"
  | "Travel"
  | "Family & Gifts"
  | "Bills & Utilities"
  | "Loan Payment"
  | "Other";

export type LoanType =
  | "Mortgage"
  | "Auto Loan"
  | "Personal Loan"
  | "Student Loan"
  | "Credit Line"
  | "Business Loan"
  | "Other";

export type PaymentAccount = "Bank" | "Cash" | "Credit Card" | "E-Wallet" | "Savings" | "Other";

export interface IncomeItem {
  id: string;
  name: string;
  source: string;
  category: IncomeCategory;
  amount: number;
  frequency: Frequency;
  receivedDate: string; // YYYY-MM-DD
  nextExpectedDate?: string; // YYYY-MM-DD
  status: "received" | "expected";
  account: PaymentAccount;
  notes?: string;
  createdAt: string;
}

export interface BillItem {
  id: string;
  name: string;
  provider: string;
  category: BillCategory;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  frequency: Extract<Frequency, "once" | "monthly" | "quarterly" | "yearly">;
  autoPay: boolean;
  status: "unpaid" | "paid";
  lastPaidDate?: string;
  account: PaymentAccount;
  notes?: string;
  createdAt: string;
}

export interface LoanItem {
  id: string;
  name: string;
  lender: string;
  type: LoanType;
  principalAmount: number;
  remainingBalance: number;
  interestRate: number; // annual %
  monthlyPayment: number;
  nextDueDate: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  status: "active" | "paid_off";
  paymentsMade: number;
  notes?: string;
  createdAt: string;
}

export interface TransactionItem {
  id: string;
  type: "in" | "out";
  kind: "income" | "expense" | "bill_payment" | "loan_payment";
  title: string;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  account: PaymentAccount;
  relatedId?: string;
  notes?: string;
  createdAt: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  reminderDays: number;
  browserNotifications: boolean;
  appsScriptUrl: string;
  appsScriptToken: string;
  autoSync?: boolean;
  reminderEmail?: string;
  spreadsheetUrl?: string | null;
  incomeCategories?: string[];
  billCategories?: string[];
  savingsCategories?: string[];
  lastSyncedAt: string | null;
}

export type SavingsCategory = string;

export const DEFAULT_SAVINGS_CATEGORIES: string[] = [
  "Emergency Fund",
  "Pag-IBIG MP2",
  "Travel",
  "Home",
  "Education",
  "Investment",
  "Retirement",
  "Purchase Goal",
  "General",
];

export interface SavingsItem {
  id: string;
  name: string;
  category: SavingsCategory;
  targetAmount: number; // 0 = open-ended savings fund
  currentBalance: number;
  targetDate?: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface FinanceState {
  incomes: IncomeItem[];
  bills: BillItem[];
  loans: LoanItem[];
  savings: SavingsItem[];
  transactions: TransactionItem[];
  settings: AppSettings;
}

export type DueUrgency = "overdue" | "today" | "soon" | "upcoming";

export interface DueAlertItem {
  id: string;
  itemType: "bill" | "loan";
  refId: string;
  title: string;
  subtitle: string;
  category: string;
  amount: number;
  dueDate: string;
  daysUntilDue: number;
  urgency: DueUrgency;
  autoPay?: boolean;
}

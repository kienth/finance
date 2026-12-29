import type { CurrencyCode, DueAlertItem, DueUrgency, Frequency, BillItem, LoanItem } from "@/types/finance";

export const CURRENCIES: Record<
  CurrencyCode,
  { code: CurrencyCode; symbol: string; label: string; locale: string }
> = {
  USD: { code: "USD", symbol: "$", label: "US Dollar ($)", locale: "en-US" },
  PHP: { code: "PHP", symbol: "₱", label: "Philippine Peso (₱)", locale: "en-PH" },
  EUR: { code: "EUR", symbol: "€", label: "Euro (€)", locale: "de-DE" },
  GBP: { code: "GBP", symbol: "£", label: "British Pound (£)", locale: "en-GB" },
  SGD: { code: "SGD", symbol: "S$", label: "Singapore Dollar (S$)", locale: "en-SG" },
  JPY: { code: "JPY", symbol: "¥", label: "Japanese Yen (¥)", locale: "ja-JP" },
  AUD: { code: "AUD", symbol: "A$", label: "Australian Dollar (A$)", locale: "en-AU" },
  CAD: { code: "CAD", symbol: "C$", label: "Canadian Dollar (C$)", locale: "en-CA" },
};

export function formatCurrency(amount: number, currency: CurrencyCode = "USD"): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: "currency",
      currency: cfg.code,
      maximumFractionDigits: cfg.code === "JPY" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${cfg.symbol}${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = "USD"): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: "currency",
      currency: cfg.code,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(amount);
  } catch {
    return formatCurrency(amount, currency);
  }
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(baseISO: string, days: number): string {
  const d = parseISODate(baseISO);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addMonthsISO(baseISO: string, months: number): string {
  const d = parseISODate(baseISO);
  const origDay = d.getDate();
  d.setMonth(d.getMonth() + months);
  // Clamp end-of-month rollover (e.g. Jan 31 -> Feb 28)
  if (d.getDate() < origDay) {
    d.setDate(0);
  }
  return toISODate(d);
}

export function advanceByFrequency(dateISO: string, frequency: Frequency): string {
  switch (frequency) {
    case "weekly":
      return addDaysISO(dateISO, 7);
    case "biweekly":
      return addDaysISO(dateISO, 14);
    case "monthly":
      return addMonthsISO(dateISO, 1);
    case "quarterly":
      return addMonthsISO(dateISO, 3);
    case "yearly":
      return addMonthsISO(dateISO, 12);
    default:
      return dateISO;
  }
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function formatShortDate(iso: string): string {
  if (!iso) return "—";
  const d = parseISODate(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(d);
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7); // YYYY-MM
}

export function getDueUrgency(daysUntilDue: number, reminderDays: number): DueUrgency {
  if (daysUntilDue < 0) return "overdue";
  if (daysUntilDue === 0) return "today";
  if (daysUntilDue <= reminderDays) return "soon";
  return "upcoming";
}

export function formatRelativeDue(daysUntilDue: number): string {
  if (daysUntilDue < -1) return `${Math.abs(daysUntilDue)} days overdue`;
  if (daysUntilDue === -1) return "1 day overdue";
  if (daysUntilDue === 0) return "Due today";
  if (daysUntilDue === 1) return "Due tomorrow";
  return `Due in ${daysUntilDue} days`;
}

export function computeDueAlerts(
  bills: BillItem[],
  loans: LoanItem[],
  reminderDays: number,
  referenceDateISO: string = todayISO()
): DueAlertItem[] {
  const alerts: DueAlertItem[] = [];

  for (const bill of bills) {
    if (bill.status === "paid") continue;
    const daysUntilDue = daysBetweenISO(referenceDateISO, bill.dueDate);
    alerts.push({
      id: `bill-${bill.id}`,
      itemType: "bill",
      refId: bill.id,
      title: bill.name,
      subtitle: bill.provider,
      category: bill.category,
      amount: bill.amount,
      dueDate: bill.dueDate,
      daysUntilDue,
      urgency: getDueUrgency(daysUntilDue, reminderDays),
      autoPay: bill.autoPay,
    });
  }

  for (const loan of loans) {
    if (loan.status === "paid_off" || loan.remainingBalance <= 0) continue;
    const daysUntilDue = daysBetweenISO(referenceDateISO, loan.nextDueDate);
    alerts.push({
      id: `loan-${loan.id}`,
      itemType: "loan",
      refId: loan.id,
      title: loan.name,
      subtitle: loan.lender,
      category: loan.type,
      amount: Math.min(loan.monthlyPayment, loan.remainingBalance),
      dueDate: loan.nextDueDate,
      daysUntilDue,
      urgency: getDueUrgency(daysUntilDue, reminderDays),
    });
  }

  return alerts.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

export function monthlyEquivalent(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case "weekly":
      return (amount * 52) / 12;
    case "biweekly":
      return (amount * 26) / 12;
    case "monthly":
      return amount;
    case "quarterly":
      return amount / 3;
    case "yearly":
      return amount / 12;
    case "once":
    default:
      return 0;
  }
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import {
  DEFAULT_BILL_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  type AppSettings,
  type BillItem,
  type DueAlertItem,
  type FinanceState,
  type IncomeItem,
  type LoanItem,
  type TransactionItem,
} from "@/types/finance";
import { createDemoState, createEmptyState } from "@/lib/demo-data";
import {
  fetchAppsScriptVersion,
  pullStateFromAppsScript,
  pushStateToAppsScript,
  saveCategoriesToAppsScript,
  testAppsScriptConnection,
} from "@/lib/appscript-client";
import {
  addMonthsISO,
  advanceByFrequency,
  computeDueAlerts,
  formatCurrency,
  generateId,
  todayISO,
} from "@/lib/format";

const STORAGE_KEY = "finflow_ledger_state_v1";

export type SyncStatus = "idle" | "syncing" | "synced" | "error";

// Module-level external store backed by localStorage (React 19 useSyncExternalStore)
const SERVER_SNAPSHOT: FinanceState = createDemoState();
let clientSnapshot: FinanceState | null = null;
const listeners = new Set<() => void>();

function readClientSnapshot(): FinanceState {
  if (clientSnapshot) return clientSnapshot;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FinanceState;
      if (parsed && Array.isArray(parsed.transactions) && parsed.settings) {
        clientSnapshot = {
          ...parsed,
          settings: {
            ...parsed.settings,
            currency: "PHP",
            incomeCategories:
              Array.isArray(parsed.settings.incomeCategories) &&
              parsed.settings.incomeCategories.length > 0
                ? parsed.settings.incomeCategories
                : [...DEFAULT_INCOME_CATEGORIES],
            billCategories:
              Array.isArray(parsed.settings.billCategories) &&
              parsed.settings.billCategories.length > 0
                ? parsed.settings.billCategories
                : [...DEFAULT_BILL_CATEGORIES],
          },
        };
        return clientSnapshot;
      }
    }
  } catch {
    // Fall back to demo state
  }
  clientSnapshot = createDemoState();
  return clientSnapshot;
}

function writeClientState(updater: (prev: FinanceState) => FinanceState) {
  const prev = readClientSnapshot();
  const next = updater(prev);
  clientSnapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((l) => l());
}

function subscribeStore(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      clientSnapshot = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getServerSnapshot(): FinanceState {
  return SERVER_SNAPSHOT;
}

interface FinanceContextValue {
  state: FinanceState;
  dueAlerts: DueAlertItem[];
  urgentAlerts: DueAlertItem[];
  syncStatus: SyncStatus;
  incomeCategories: string[];
  billCategories: string[];
  // Incomes
  addIncome: (income: Omit<IncomeItem, "id" | "createdAt">, alsoLogTransaction?: boolean) => void;
  updateIncome: (id: string, patch: Partial<IncomeItem>) => void;
  deleteIncome: (id: string) => void;
  markIncomeReceived: (id: string) => void;
  addIncomeCategory: (category: string) => boolean;
  deleteIncomeCategory: (category: string) => void;
  exportIncomeReportCSV: (incomesToExport: IncomeItem[], label?: string) => void;
  // Bills
  addBill: (bill: Omit<BillItem, "id" | "createdAt">) => void;
  updateBill: (id: string, patch: Partial<BillItem>) => void;
  deleteBill: (id: string) => void;
  payBill: (id: string, customAmount?: number, paidDate?: string) => void;
  addBillCategory: (category: string) => boolean;
  deleteBillCategory: (category: string) => void;
  exportBillReportCSV: (billsToExport: BillItem[], label?: string) => void;
  // Loans
  addLoan: (loan: Omit<LoanItem, "id" | "createdAt">) => void;
  updateLoan: (id: string, patch: Partial<LoanItem>) => void;
  deleteLoan: (id: string) => void;
  logLoanPayment: (id: string, amount: number, paidDate?: string, note?: string) => void;
  // Transactions
  addTransaction: (tx: Omit<TransactionItem, "id" | "createdAt">) => void;
  deleteTransaction: (id: string) => void;
  // Settings & Data management
  updateSettings: (patch: Partial<AppSettings>) => void;
  replaceData: (
    data: Partial<FinanceState>,
    spreadsheetUrl?: string,
    categories?: { incomeCategories?: string[]; billCategories?: string[] }
  ) => void;
  syncFromSheets: (silent?: boolean) => Promise<boolean>;
  resetDemoData: () => void;
  clearAllData: () => void;
  exportJSON: () => void;
  exportTransactionsCSV: () => void;
  importJSON: (jsonText: string) => boolean;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribeStore, readClientSnapshot, getServerSnapshot);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const isFirstRenderRef = useRef(true);
  const skipNextAutoSyncRef = useRef(false);
  const isPushingRef = useRef(false);
  const isPullingRef = useRef(false);
  const lastPullMsRef = useRef(0);
  const lastRemoteVersionRef = useRef<string | null>(null);

  const dueAlerts = useMemo(
    () => computeDueAlerts(state.bills, state.loans, state.settings.reminderDays),
    [state.bills, state.loans, state.settings.reminderDays]
  );

  const urgentAlerts = useMemo(
    () => dueAlerts.filter((a) => a.urgency === "overdue" || a.urgency === "today" || a.urgency === "soon"),
    [dueAlerts]
  );

  const incomeCategories = useMemo(() => {
    const base =
      state.settings.incomeCategories && state.settings.incomeCategories.length > 0
        ? state.settings.incomeCategories
        : DEFAULT_INCOME_CATEGORIES;
    const set = new Set<string>(base);
    for (const inc of state.incomes) {
      if (inc.category?.trim()) set.add(inc.category.trim());
    }
    return Array.from(set);
  }, [state.settings.incomeCategories, state.incomes]);

  const billCategories = useMemo(() => {
    const base =
      state.settings.billCategories && state.settings.billCategories.length > 0
        ? state.settings.billCategories
        : DEFAULT_BILL_CATEGORIES;
    const set = new Set<string>(base);
    for (const bill of state.bills) {
      if (bill.category?.trim()) set.add(bill.category.trim());
    }
    return Array.from(set);
  }, [state.settings.billCategories, state.bills]);

  const syncFromSheets = useCallback(async (silent = false): Promise<boolean> => {
    const current = readClientSnapshot();
    const url = current.settings.appsScriptUrl.trim();
    if (!url || isPushingRef.current || isPullingRef.current) return false;

    isPullingRef.current = true;
    lastPullMsRef.current = Date.now();
    setSyncStatus("syncing");
    try {
      const res = await pullStateFromAppsScript(url, current.settings.appsScriptToken);
      if (res.ok && res.data) {
        const nextIncomes = res.data.incomes ?? [];
        const nextBills = res.data.bills ?? [];
        const nextLoans = res.data.loans ?? [];
        const nextTransactions = res.data.transactions ?? [];

        const latest = readClientSnapshot();
        const nextIncCats =
          res.incomeCategories && res.incomeCategories.length > 0
            ? res.incomeCategories
            : latest.settings.incomeCategories;
        const nextBillCats =
          res.billCategories && res.billCategories.length > 0
            ? res.billCategories
            : latest.settings.billCategories;

        const dataChanged =
          JSON.stringify(latest.incomes) !== JSON.stringify(nextIncomes) ||
          JSON.stringify(latest.bills) !== JSON.stringify(nextBills) ||
          JSON.stringify(latest.loans) !== JSON.stringify(nextLoans) ||
          JSON.stringify(latest.transactions) !== JSON.stringify(nextTransactions);
        const catsChanged =
          JSON.stringify(latest.settings.incomeCategories) !== JSON.stringify(nextIncCats) ||
          JSON.stringify(latest.settings.billCategories) !== JSON.stringify(nextBillCats);
        const changed = dataChanged || catsChanged;

        if (dataChanged) {
          skipNextAutoSyncRef.current = true;
        }

        writeClientState((prev) => ({
          incomes: dataChanged ? nextIncomes : prev.incomes,
          bills: dataChanged ? nextBills : prev.bills,
          loans: dataChanged ? nextLoans : prev.loans,
          transactions: dataChanged ? nextTransactions : prev.transactions,
          settings: {
            ...prev.settings,
            incomeCategories: nextIncCats,
            billCategories: nextBillCats,
            spreadsheetUrl: res.spreadsheetUrl ?? prev.settings.spreadsheetUrl ?? null,
            lastSyncedAt: res.syncedAt ?? new Date().toISOString(),
          },
        }));
        if (res.version) {
          lastRemoteVersionRef.current = res.version;
        }
        setSyncStatus("synced");
        if (!silent) {
          toast.success("Synced latest data from Google Sheets");
        } else if (changed) {
          toast.info("Updated from Google Sheets");
        }
        return true;
      } else {
        setSyncStatus("error");
        if (!silent) toast.error(res.message);
        return false;
      }
    } finally {
      isPullingRef.current = false;
    }
  }, []);

  // Lightweight revision check: only pulls full sheet rows when fingerprint changes
  const checkVersionAndSync = useCallback(async () => {
    const current = readClientSnapshot();
    const url = current.settings.appsScriptUrl.trim();
    if (!url || isPushingRef.current || isPullingRef.current) return;

    lastPullMsRef.current = Date.now();
    const ver = await fetchAppsScriptVersion(url, current.settings.appsScriptToken);
    if (!ver.ok || !ver.version) {
      // Fallback for older deployments without ?action=version
      await syncFromSheets(true);
      return;
    }
    if (ver.version !== lastRemoteVersionRef.current) {
      await syncFromSheets(true);
    }
  }, [syncFromSheets]);

  // 2-Way Auto-Pull: full pull on load, then lightweight version check on focus & every 10s
  useEffect(() => {
    if (!state.settings.autoSync || !state.settings.appsScriptUrl.trim()) {
      return;
    }

    // Initial full sync when Auto-Sync is active on load / enabled
    void syncFromSheets(true);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastPullMsRef.current < 3000) return;
      void checkVersionAndSync();
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkVersionAndSync();
      }
    }, 10000);

    return () => {
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.clearInterval(interval);
    };
  }, [state.settings.autoSync, state.settings.appsScriptUrl, syncFromSheets, checkVersionAndSync]);

  // Always fetch shared Categories tab from Google Sheets on load when URL is set (even if Auto-Sync is OFF)
  useEffect(() => {
    const url = state.settings.appsScriptUrl.trim();
    if (!url || state.settings.autoSync) return;

    let cancelled = false;
    void testAppsScriptConnection(url, state.settings.appsScriptToken).then((res) => {
      if (cancelled || !res.ok) return;
      if (res.version) lastRemoteVersionRef.current = res.version;
      if (res.incomeCategories?.length || res.billCategories?.length) {
        writeClientState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            incomeCategories:
              res.incomeCategories && res.incomeCategories.length > 0
                ? res.incomeCategories
                : prev.settings.incomeCategories,
            billCategories:
              res.billCategories && res.billCategories.length > 0
                ? res.billCategories
                : prev.settings.billCategories,
            spreadsheetUrl: res.spreadsheetUrl ?? prev.settings.spreadsheetUrl ?? null,
          },
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [state.settings.appsScriptUrl, state.settings.appsScriptToken, state.settings.autoSync]);

  // Helper to immediately persist Categories tab changes directly to Google Sheets
  const persistCategoriesToSheet = useCallback(
    async (nextIncomeCats: string[], nextBillCats: string[]) => {
      const current = readClientSnapshot();
      const url = current.settings.appsScriptUrl.trim();
      if (!url) return;
      setSyncStatus("syncing");
      const res = await saveCategoriesToAppsScript(
        url,
        current.settings.appsScriptToken,
        nextIncomeCats,
        nextBillCats
      );
      if (res.ok) {
        if (res.version) lastRemoteVersionRef.current = res.version;
        setSyncStatus("synced");
        writeClientState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            lastSyncedAt: res.syncedAt ?? new Date().toISOString(),
            spreadsheetUrl: res.spreadsheetUrl ?? prev.settings.spreadsheetUrl ?? null,
          },
        }));
      } else {
        setSyncStatus("error");
        toast.error(`Saved locally, but failed to update Sheet Categories: ${res.message}`);
      }
    },
    []
  );

  // Debounced background Auto-Push to Google Sheets when local data changes
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    if (!state.settings.autoSync || !state.settings.appsScriptUrl.trim()) {
      return;
    }

    const timer = window.setTimeout(async () => {
      if (isPullingRef.current) return;
      isPushingRef.current = true;
      setSyncStatus("syncing");
      try {
        const latest = readClientSnapshot();
        const res = await pushStateToAppsScript(
          latest.settings.appsScriptUrl,
          latest.settings.appsScriptToken,
          latest
        );
        if (res.ok) {
          if (res.version) {
            lastRemoteVersionRef.current = res.version;
          }
          setSyncStatus("synced");
          writeClientState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              lastSyncedAt: res.syncedAt ?? new Date().toISOString(),
              spreadsheetUrl: res.spreadsheetUrl ?? prev.settings.spreadsheetUrl ?? null,
            },
          }));
        } else {
          setSyncStatus("error");
        }
      } finally {
        isPushingRef.current = false;
      }
    }, 1200);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.incomes,
    state.bills,
    state.loans,
    state.transactions,
    state.settings.appsScriptUrl,
    state.settings.appsScriptToken,
  ]);

  // Trigger browser notification once per session if enabled and urgent alerts exist
  useEffect(() => {
    if (!state.settings.browserNotifications || urgentAlerts.length === 0) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const sessionKey = `finflow_notified_${todayISO()}`;
    if (window.sessionStorage.getItem(sessionKey)) return;

    const overdueCount = urgentAlerts.filter((a) => a.urgency === "overdue").length;
    const todayCount = urgentAlerts.filter((a) => a.urgency === "today").length;
    const body =
      overdueCount > 0
        ? `${overdueCount} overdue and ${urgentAlerts.length - overdueCount} upcoming due items need attention.`
        : todayCount > 0
        ? `${todayCount} payment(s) due today and ${urgentAlerts.length - todayCount} coming up soon.`
        : `${urgentAlerts.length} payment(s) due within the next ${state.settings.reminderDays} days.`;

    try {
      new Notification("FinFlow Due Date Reminder", { body });
      window.sessionStorage.setItem(sessionKey, "1");
    } catch {
      // Ignore browser notification errors
    }
  }, [state.settings.browserNotifications, state.settings.reminderDays, urgentAlerts]);

  const addIncome = useCallback(
    (income: Omit<IncomeItem, "id" | "createdAt">, alsoLogTransaction = true) => {
      const id = generateId("inc");
      const createdAt = new Date().toISOString();
      const newIncome: IncomeItem = { ...income, id, createdAt };

      writeClientState((prev) => {
        const nextTransactions =
          alsoLogTransaction && income.status === "received"
            ? [
                {
                  id: generateId("tx"),
                  type: "in" as const,
                  kind: "income" as const,
                  title: income.name,
                  category: income.category,
                  amount: income.amount,
                  date: income.receivedDate,
                  account: income.account,
                  relatedId: id,
                  notes: income.notes,
                  createdAt,
                },
                ...prev.transactions,
              ]
            : prev.transactions;
        return {
          ...prev,
          incomes: [newIncome, ...prev.incomes],
          transactions: nextTransactions,
        };
      });
      toast.success(`Income "${income.name}" added`);
    },
    []
  );

  const updateIncome = useCallback((id: string, patch: Partial<IncomeItem>) => {
    writeClientState((prev) => ({
      ...prev,
      incomes: prev.incomes.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
    toast.success("Income updated");
  }, []);

  const deleteIncome = useCallback((id: string) => {
    writeClientState((prev) => ({
      ...prev,
      incomes: prev.incomes.filter((i) => i.id !== id),
    }));
    toast.success("Income deleted");
  }, []);

  const markIncomeReceived = useCallback((id: string) => {
    const today = todayISO();
    const createdAt = new Date().toISOString();
    writeClientState((prev) => {
      const target = prev.incomes.find((i) => i.id === id);
      if (!target) return prev;
      const nextDate =
        target.frequency !== "once" ? advanceByFrequency(today, target.frequency) : undefined;
      const updatedIncomes = prev.incomes.map((i) =>
        i.id === id
          ? {
              ...i,
              status: "received" as const,
              receivedDate: today,
              nextExpectedDate: nextDate,
            }
          : i
      );
      const tx: TransactionItem = {
        id: generateId("tx"),
        type: "in",
        kind: "income",
        title: target.name,
        category: target.category,
        amount: target.amount,
        date: today,
        account: target.account,
        relatedId: target.id,
        notes: target.notes,
        createdAt,
      };
      return {
        ...prev,
        incomes: updatedIncomes,
        transactions: [tx, ...prev.transactions],
      };
    });
    toast.success("Income marked received & logged to cash flow");
  }, []);

  const addIncomeCategory = useCallback(
    (rawName: string): boolean => {
      const cleaned = rawName.trim();
      if (!cleaned) return false;
      let added = false;
      let nextIncomeCats: string[] = [];
      let currentBillCats: string[] = [];
      writeClientState((prev) => {
        const existing =
          prev.settings.incomeCategories && prev.settings.incomeCategories.length > 0
            ? prev.settings.incomeCategories
            : [...DEFAULT_INCOME_CATEGORIES];
        currentBillCats =
          prev.settings.billCategories && prev.settings.billCategories.length > 0
            ? prev.settings.billCategories
            : [...DEFAULT_BILL_CATEGORIES];
        if (existing.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
          return prev;
        }
        added = true;
        nextIncomeCats = [...existing, cleaned];
        return {
          ...prev,
          settings: {
            ...prev.settings,
            incomeCategories: nextIncomeCats,
          },
        };
      });
      if (added) {
        toast.success(`Income category "${cleaned}" saved`);
        void persistCategoriesToSheet(nextIncomeCats, currentBillCats);
      } else {
        toast.info(`Category "${cleaned}" already exists`);
      }
      return added;
    },
    [persistCategoriesToSheet]
  );

  const deleteIncomeCategory = useCallback(
    (category: string) => {
      let nextIncomeCats: string[] = [];
      let currentBillCats: string[] = [];
      writeClientState((prev) => {
        const existing =
          prev.settings.incomeCategories && prev.settings.incomeCategories.length > 0
            ? prev.settings.incomeCategories
            : [...DEFAULT_INCOME_CATEGORIES];
        currentBillCats =
          prev.settings.billCategories && prev.settings.billCategories.length > 0
            ? prev.settings.billCategories
            : [...DEFAULT_BILL_CATEGORIES];
        const filtered = existing.filter((c) => c !== category);
        nextIncomeCats = filtered.length > 0 ? filtered : ["Other"];
        return {
          ...prev,
          settings: {
            ...prev.settings,
            incomeCategories: nextIncomeCats,
          },
        };
      });
      toast.success(`Removed category "${category}"`);
      void persistCategoriesToSheet(nextIncomeCats, currentBillCats);
    },
    [persistCategoriesToSheet]
  );

  const exportIncomeReportCSV = useCallback((incomesToExport: IncomeItem[], label = "all") => {
    const escape = (v: string | number | undefined) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    // Group summary by category
    const summaryMap = new Map<
      string,
      { count: number; received: number; expected: number; total: number }
    >();
    let grandTotal = 0;
    for (const inc of incomesToExport) {
      const cur = summaryMap.get(inc.category) ?? { count: 0, received: 0, expected: 0, total: 0 };
      cur.count += 1;
      if (inc.status === "received") cur.received += inc.amount;
      else cur.expected += inc.amount;
      cur.total += inc.amount;
      grandTotal += inc.amount;
      summaryMap.set(inc.category, cur);
    }

    const lines: string[] = [
      "INCOME CATEGORY SUMMARY REPORT",
      "Category,Entries,Received (PHP),Expected (PHP),Total (PHP),Share (%)",
    ];
    Array.from(summaryMap.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .forEach(([cat, s]) => {
        const share = grandTotal > 0 ? ((s.total / grandTotal) * 100).toFixed(1) : "0.0";
        lines.push([cat, s.count, s.received, s.expected, s.total, `${share}%`].map(escape).join(","));
      });
    lines.push("");
    lines.push("DETAILED INCOME ENTRIES");
    lines.push("Date,Category,Income Name,Source,Frequency,Status,Account,Amount (PHP),Notes");
    incomesToExport.forEach((inc) => {
      lines.push(
        [
          inc.receivedDate,
          inc.category,
          inc.name,
          inc.source,
          inc.frequency,
          inc.status,
          inc.account,
          inc.amount,
          inc.notes ?? "",
        ]
          .map(escape)
          .join(",")
      );
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finflow-income-report-${label}-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Income Category Report CSV");
  }, []);

  const addBill = useCallback((bill: Omit<BillItem, "id" | "createdAt">) => {
    const newBill: BillItem = {
      ...bill,
      id: generateId("bill"),
      createdAt: new Date().toISOString(),
    };
    writeClientState((prev) => ({ ...prev, bills: [newBill, ...prev.bills] }));
    toast.success(`Bill "${bill.name}" added`);
  }, []);

  const updateBill = useCallback((id: string, patch: Partial<BillItem>) => {
    writeClientState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
    toast.success("Bill updated");
  }, []);

  const deleteBill = useCallback((id: string) => {
    writeClientState((prev) => ({
      ...prev,
      bills: prev.bills.filter((b) => b.id !== id),
    }));
    toast.success("Bill removed");
  }, []);

  const payBill = useCallback((id: string, customAmount?: number, paidDate?: string) => {
    const payDate = paidDate || todayISO();
    const createdAt = new Date().toISOString();

    writeClientState((prev) => {
      const target = prev.bills.find((b) => b.id === id);
      if (!target) return prev;

      const amount = customAmount ?? target.amount;
      const isRecurring = target.frequency !== "once";
      const nextDueDate = isRecurring ? advanceByFrequency(target.dueDate, target.frequency) : target.dueDate;

      const updatedBills = prev.bills.map((b) =>
        b.id === id
          ? {
              ...b,
              status: isRecurring ? ("unpaid" as const) : ("paid" as const),
              dueDate: nextDueDate,
              lastPaidDate: payDate,
            }
          : b
      );

      const tx: TransactionItem = {
        id: generateId("tx"),
        type: "out",
        kind: "bill_payment",
        title: `${target.name} (${target.provider})`,
        category: "Bills & Utilities",
        amount,
        date: payDate,
        account: target.account,
        relatedId: target.id,
        notes: isRecurring ? `Next due scheduled for ${nextDueDate}` : target.notes,
        createdAt,
      };

      toast.success(
        isRecurring
          ? `Paid ${formatCurrency(amount, prev.settings.currency)} — next due moved to ${nextDueDate}`
          : `Bill "${target.name}" marked paid & logged`
      );

      return {
        ...prev,
        bills: updatedBills,
        transactions: [tx, ...prev.transactions],
      };
    });
  }, []);

  const addBillCategory = useCallback(
    (rawName: string): boolean => {
      const cleaned = rawName.trim();
      if (!cleaned) return false;
      let added = false;
      let currentIncomeCats: string[] = [];
      let nextBillCats: string[] = [];
      writeClientState((prev) => {
        currentIncomeCats =
          prev.settings.incomeCategories && prev.settings.incomeCategories.length > 0
            ? prev.settings.incomeCategories
            : [...DEFAULT_INCOME_CATEGORIES];
        const existing =
          prev.settings.billCategories && prev.settings.billCategories.length > 0
            ? prev.settings.billCategories
            : [...DEFAULT_BILL_CATEGORIES];
        if (existing.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
          return prev;
        }
        added = true;
        nextBillCats = [...existing, cleaned];
        return {
          ...prev,
          settings: {
            ...prev.settings,
            billCategories: nextBillCats,
          },
        };
      });
      if (added) {
        toast.success(`Bill category "${cleaned}" saved`);
        void persistCategoriesToSheet(currentIncomeCats, nextBillCats);
      } else {
        toast.info(`Category "${cleaned}" already exists`);
      }
      return added;
    },
    [persistCategoriesToSheet]
  );

  const deleteBillCategory = useCallback(
    (category: string) => {
      let currentIncomeCats: string[] = [];
      let nextBillCats: string[] = [];
      writeClientState((prev) => {
        currentIncomeCats =
          prev.settings.incomeCategories && prev.settings.incomeCategories.length > 0
            ? prev.settings.incomeCategories
            : [...DEFAULT_INCOME_CATEGORIES];
        const existing =
          prev.settings.billCategories && prev.settings.billCategories.length > 0
            ? prev.settings.billCategories
            : [...DEFAULT_BILL_CATEGORIES];
        const filtered = existing.filter((c) => c !== category);
        nextBillCats = filtered.length > 0 ? filtered : ["Other"];
        return {
          ...prev,
          settings: {
            ...prev.settings,
            billCategories: nextBillCats,
          },
        };
      });
      toast.success(`Removed bill category "${category}"`);
      void persistCategoriesToSheet(currentIncomeCats, nextBillCats);
    },
    [persistCategoriesToSheet]
  );

  const exportBillReportCSV = useCallback((billsToExport: BillItem[], label = "all") => {
    const escape = (v: string | number | boolean | undefined) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const summaryMap = new Map<
      string,
      { count: number; unpaid: number; paid: number; total: number }
    >();
    let grandTotal = 0;
    for (const bill of billsToExport) {
      const cur = summaryMap.get(bill.category) ?? { count: 0, unpaid: 0, paid: 0, total: 0 };
      cur.count += 1;
      if (bill.status === "unpaid") cur.unpaid += bill.amount;
      else cur.paid += bill.amount;
      cur.total += bill.amount;
      grandTotal += bill.amount;
      summaryMap.set(bill.category, cur);
    }

    const lines: string[] = [
      "BILLS CATEGORY SUMMARY REPORT",
      "Category,Bills Count,Unpaid (PHP),Paid (PHP),Total (PHP),Share (%)",
    ];
    Array.from(summaryMap.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .forEach(([cat, s]) => {
        const share = grandTotal > 0 ? ((s.total / grandTotal) * 100).toFixed(1) : "0.0";
        lines.push([cat, s.count, s.unpaid, s.paid, s.total, `${share}%`].map(escape).join(","));
      });
    lines.push("");
    lines.push("DETAILED BILL ENTRIES");
    lines.push("Due Date,Category,Bill Name,Provider,Cycle,Auto-Pay,Status,Account,Amount (PHP),Notes");
    billsToExport.forEach((b) => {
      lines.push(
        [
          b.dueDate,
          b.category,
          b.name,
          b.provider,
          b.frequency,
          b.autoPay ? "Yes" : "No",
          b.status,
          b.account,
          b.amount,
          b.notes ?? "",
        ]
          .map(escape)
          .join(",")
      );
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finflow-bills-report-${label}-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Bills Category Report CSV");
  }, []);

  const addLoan = useCallback((loan: Omit<LoanItem, "id" | "createdAt">) => {
    const newLoan: LoanItem = {
      ...loan,
      id: generateId("loan"),
      createdAt: new Date().toISOString(),
    };
    writeClientState((prev) => ({ ...prev, loans: [newLoan, ...prev.loans] }));
    toast.success(`Loan "${loan.name}" added`);
  }, []);

  const updateLoan = useCallback((id: string, patch: Partial<LoanItem>) => {
    writeClientState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
    toast.success("Loan updated");
  }, []);

  const deleteLoan = useCallback((id: string) => {
    writeClientState((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== id),
    }));
    toast.success("Loan removed");
  }, []);

  const logLoanPayment = useCallback(
    (id: string, amount: number, paidDate?: string, note?: string) => {
      const payDate = paidDate || todayISO();
      const createdAt = new Date().toISOString();

      writeClientState((prev) => {
        const target = prev.loans.find((l) => l.id === id);
        if (!target) return prev;

        const nextBalance = Math.max(0, Number((target.remainingBalance - amount).toFixed(2)));
        const paidOff = nextBalance <= 0;
        const nextDue = addMonthsISO(target.nextDueDate, 1);

        const updatedLoans = prev.loans.map((l) =>
          l.id === id
            ? {
                ...l,
                remainingBalance: nextBalance,
                status: paidOff ? ("paid_off" as const) : ("active" as const),
                paymentsMade: l.paymentsMade + 1,
                nextDueDate: paidOff ? l.nextDueDate : nextDue,
              }
            : l
        );

        const tx: TransactionItem = {
          id: generateId("tx"),
          type: "out",
          kind: "loan_payment",
          title: `${target.name} Payment`,
          category: "Loan Payment",
          amount,
          date: payDate,
          account: "Bank",
          relatedId: target.id,
          notes: note || `${target.lender} — Remaining: ${formatCurrency(nextBalance, prev.settings.currency)}`,
          createdAt,
        };

        toast.success(
          paidOff
            ? `Congratulations! "${target.name}" is completely paid off!`
            : `Logged ${formatCurrency(amount, prev.settings.currency)} toward "${target.name}"`
        );

        return {
          ...prev,
          loans: updatedLoans,
          transactions: [tx, ...prev.transactions],
        };
      });
    },
    []
  );

  const addTransaction = useCallback((tx: Omit<TransactionItem, "id" | "createdAt">) => {
    const newTx: TransactionItem = {
      ...tx,
      id: generateId("tx"),
      createdAt: new Date().toISOString(),
    };
    writeClientState((prev) => ({ ...prev, transactions: [newTx, ...prev.transactions] }));
    toast.success(`${tx.type === "in" ? "Inflow" : "Outflow"} logged`);
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    writeClientState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    toast.success("Transaction removed");
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    writeClientState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch, currency: "PHP" },
    }));
  }, []);

  const replaceData = useCallback(
    (
      data: Partial<FinanceState>,
      spreadsheetUrl?: string,
      categories?: { incomeCategories?: string[]; billCategories?: string[] }
    ) => {
      skipNextAutoSyncRef.current = true;
      writeClientState((prev) => ({
        incomes: data.incomes ?? prev.incomes,
        bills: data.bills ?? prev.bills,
        loans: data.loans ?? prev.loans,
        transactions: data.transactions ?? prev.transactions,
        settings: {
          ...prev.settings,
          ...(data.settings ?? {}),
          incomeCategories:
            categories?.incomeCategories && categories.incomeCategories.length > 0
              ? categories.incomeCategories
              : prev.settings.incomeCategories,
          billCategories:
            categories?.billCategories && categories.billCategories.length > 0
              ? categories.billCategories
              : prev.settings.billCategories,
          spreadsheetUrl: spreadsheetUrl ?? prev.settings.spreadsheetUrl ?? null,
          lastSyncedAt: new Date().toISOString(),
        },
      }));
      setSyncStatus("synced");
    },
    []
  );

  const resetDemoData = useCallback(() => {
    writeClientState((prev) => ({
      ...createDemoState(),
      settings: prev.settings,
    }));
    toast.success("Demo finance data loaded");
  }, []);

  const clearAllData = useCallback(() => {
    writeClientState((prev) => ({
      ...createEmptyState(),
      settings: prev.settings,
    }));
    toast.success("All records cleared");
  }, []);

  const exportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finflow-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported JSON backup");
  }, [state]);

  const exportTransactionsCSV = useCallback(() => {
    const headers = ["Date", "Type", "Kind", "Title", "Category", "Amount", "Account", "Notes"];
    const escape = (v: string | number | undefined) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = state.transactions.map((t) => [
      t.date,
      t.type.toUpperCase(),
      t.kind,
      t.title,
      t.category,
      t.type === "in" ? t.amount : -t.amount,
      t.account,
      t.notes ?? "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finflow-transactions-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported transactions CSV");
  }, [state.transactions]);

  const importJSON = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as FinanceState;
      if (!parsed || !Array.isArray(parsed.transactions)) {
        toast.error("Invalid backup file format");
        return false;
      }
      writeClientState((prev) => ({
        incomes: Array.isArray(parsed.incomes) ? parsed.incomes : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        loans: Array.isArray(parsed.loans) ? parsed.loans : [],
        transactions: parsed.transactions,
        settings: { ...prev.settings, ...(parsed.settings ?? {}) },
      }));
      toast.success("Backup restored successfully");
      return true;
    } catch {
      toast.error("Could not parse JSON file");
      return false;
    }
  }, []);

  const value = useMemo(
    () => ({
      state,
      dueAlerts,
      urgentAlerts,
      syncStatus,
      incomeCategories,
      billCategories,
      addIncome,
      updateIncome,
      deleteIncome,
      markIncomeReceived,
      addIncomeCategory,
      deleteIncomeCategory,
      exportIncomeReportCSV,
      addBill,
      updateBill,
      deleteBill,
      payBill,
      addBillCategory,
      deleteBillCategory,
      exportBillReportCSV,
      addLoan,
      updateLoan,
      deleteLoan,
      logLoanPayment,
      addTransaction,
      deleteTransaction,
      updateSettings,
      replaceData,
      syncFromSheets,
      resetDemoData,
      clearAllData,
      exportJSON,
      exportTransactionsCSV,
      importJSON,
    }),
    [
      state,
      dueAlerts,
      urgentAlerts,
      syncStatus,
      incomeCategories,
      billCategories,
      addIncome,
      updateIncome,
      deleteIncome,
      markIncomeReceived,
      addIncomeCategory,
      deleteIncomeCategory,
      exportIncomeReportCSV,
      addBill,
      updateBill,
      deleteBill,
      payBill,
      addBillCategory,
      deleteBillCategory,
      exportBillReportCSV,
      addLoan,
      updateLoan,
      deleteLoan,
      logLoanPayment,
      addTransaction,
      deleteTransaction,
      updateSettings,
      replaceData,
      syncFromSheets,
      resetDemoData,
      clearAllData,
      exportJSON,
      exportTransactionsCSV,
      importJSON,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used within FinanceProvider");
  return ctx;
}

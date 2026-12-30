import type { FinanceState } from "@/types/finance";
import { CURRENCIES } from "@/lib/format";

export interface SyncResponse {
  ok: boolean;
  message: string;
  data?: Partial<FinanceState>;
  incomeCategories?: string[];
  billCategories?: string[];
  savingsCategories?: string[];
  spreadsheetUrl?: string;
  version?: string;
  syncedAt?: string;
  counts?: {
    incomes?: number;
    bills?: number;
    loans?: number;
    savings?: number;
    transactions?: number;
    overdue?: number;
    today?: number;
    soon?: number;
  };
}

/**
 * Client adapter for Google Apps Script Web App deployed via `clasp`.
 * Uses text/plain POST payloads to avoid CORS preflight failures
 * with Google Apps Script `doPost(e)` endpoints.
 */
export async function testAppsScriptConnection(
  url: string,
  token?: string
): Promise<SyncResponse> {
  if (!url.trim()) {
    return { ok: false, message: "Please enter your Apps Script Web App URL." };
  }
  try {
    const endpoint = new URL(url.trim());
    endpoint.searchParams.set("action", "ping");
    if (token?.trim()) endpoint.searchParams.set("token", token.trim());

    const res = await fetch(endpoint.toString(), { method: "GET" });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Unable to reach endpoint.` };
    }
    const json = (await res.json()) as SyncResponse;
    return {
      ok: Boolean(json.ok),
      message: json.message ?? "Connected to Google Apps Script.",
      spreadsheetUrl: json.spreadsheetUrl,
      incomeCategories: json.incomeCategories,
      billCategories: json.billCategories,
      savingsCategories: json.savingsCategories,
      version: json.version,
      counts: json.counts,
      syncedAt: json.syncedAt ?? new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error contacting Apps Script.",
    };
  }
}

export async function pushStateToAppsScript(
  url: string,
  token: string,
  state: FinanceState
): Promise<SyncResponse> {
  if (!url.trim()) {
    return { ok: false, message: "Apps Script URL is not configured." };
  }
  const currencySymbol = CURRENCIES[state.settings.currency]?.symbol ?? "₱";
  try {
    const res = await fetch(url.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "pushAll",
        token: token.trim(),
        payload: {
          incomes: state.incomes,
          bills: state.bills,
          loans: state.loans,
          savings: state.savings,
          transactions: state.transactions,
        },
        config: {
          reminderDays: state.settings.reminderDays,
          reminderEmail: state.settings.reminderEmail ?? "",
          currencySymbol,
          incomeCategories: state.settings.incomeCategories ?? [],
          billCategories: state.settings.billCategories ?? [],
          savingsCategories: state.settings.savingsCategories ?? [],
        },
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Failed to push data.` };
    }
    const json = (await res.json()) as SyncResponse;
    return {
      ok: Boolean(json.ok),
      message: json.message ?? "Synced to Google Sheets.",
      spreadsheetUrl: json.spreadsheetUrl,
      version: json.version,
      syncedAt: json.syncedAt ?? new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error while pushing to Sheets.",
    };
  }
}

export async function pullStateFromAppsScript(
  url: string,
  token: string
): Promise<SyncResponse> {
  if (!url.trim()) {
    return { ok: false, message: "Apps Script URL is not configured." };
  }
  try {
    const endpoint = new URL(url.trim());
    endpoint.searchParams.set("action", "pullAll");
    if (token.trim()) endpoint.searchParams.set("token", token.trim());

    const res = await fetch(endpoint.toString(), { method: "GET" });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Failed to pull data.` };
    }
    const json = (await res.json()) as SyncResponse;
    return {
      ok: Boolean(json.ok),
      message: json.message ?? "Pulled latest data from Google Sheets.",
      data: json.data,
      incomeCategories: json.incomeCategories,
      billCategories: json.billCategories,
      savingsCategories: json.savingsCategories,
      spreadsheetUrl: json.spreadsheetUrl,
      version: json.version,
      syncedAt: json.syncedAt ?? new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error while pulling from Sheets.",
    };
  }
}

export async function saveCategoriesToAppsScript(
  url: string,
  token: string,
  incomeCategories: string[],
  billCategories: string[],
  savingsCategories: string[]
): Promise<SyncResponse> {
  if (!url.trim()) {
    return { ok: false, message: "Apps Script URL is not configured." };
  }
  try {
    const res = await fetch(url.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "saveCategories",
        token: token.trim(),
        incomeCategories,
        billCategories,
        savingsCategories,
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Failed to save categories.` };
    }
    return (await res.json()) as SyncResponse;
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error saving categories to Sheets.",
    };
  }
}

export async function fetchAppsScriptVersion(
  url: string,
  token?: string
): Promise<{ ok: boolean; version?: string }> {
  if (!url.trim()) return { ok: false };
  try {
    const endpoint = new URL(url.trim());
    endpoint.searchParams.set("action", "version");
    if (token?.trim()) endpoint.searchParams.set("token", token.trim());

    const res = await fetch(endpoint.toString(), { method: "GET" });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as { ok?: boolean; version?: string };
    return { ok: Boolean(json.ok), version: json.version };
  } catch {
    return { ok: false };
  }
}

export async function sendTestDueEmail(
  url: string,
  token: string,
  options: { reminderEmail?: string; reminderDays: number; currencySymbol: string }
): Promise<SyncResponse> {
  if (!url.trim()) {
    return { ok: false, message: "Apps Script URL is not configured." };
  }
  try {
    const res = await fetch(url.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "testEmail",
        token: token.trim(),
        reminderEmail: options.reminderEmail ?? "",
        reminderDays: options.reminderDays,
        currencySymbol: options.currencySymbol,
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Failed to trigger email.` };
    }
    return (await res.json()) as SyncResponse;
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error while sending email.",
    };
  }
}

export async function configureAppsScriptNotifications(
  url: string,
  token: string,
  options: {
    reminderEmail?: string;
    reminderDays: number;
    currencySymbol: string;
    enableDailyEmail?: boolean;
    hour?: number;
  }
): Promise<SyncResponse> {
  if (!url.trim()) {
    return { ok: false, message: "Apps Script URL is not configured." };
  }
  try {
    const res = await fetch(url.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "configure",
        token: token.trim(),
        ...options,
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Failed to update Apps Script.` };
    }
    return (await res.json()) as SyncResponse;
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error configuring Apps Script.",
    };
  }
}

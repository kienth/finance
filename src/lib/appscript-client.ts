import type { FinanceState } from "@/types/finance";

export interface SyncResponse {
  ok: boolean;
  message: string;
  data?: Partial<FinanceState>;
  syncedAt?: string;
}

/**
 * Client adapter for Google Apps Script Web App deployed via `clasp`.
 * Uses text/plain POST payloads to avoid unnecessary CORS preflight issues
 * with Apps Script `doPost(e)` endpoints.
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
    const json = (await res.json()) as { ok?: boolean; message?: string };
    return {
      ok: Boolean(json.ok),
      message: json.message ?? "Connected to Google Apps Script.",
      syncedAt: new Date().toISOString(),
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
          transactions: state.transactions,
        },
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: Failed to push data.` };
    }
    const json = (await res.json()) as { ok?: boolean; message?: string };
    return {
      ok: Boolean(json.ok),
      message: json.message ?? "Synced to Google Sheets.",
      syncedAt: new Date().toISOString(),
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
    const json = (await res.json()) as {
      ok?: boolean;
      message?: string;
      data?: Partial<FinanceState>;
    };
    return {
      ok: Boolean(json.ok),
      message: json.message ?? "Pulled latest data from Google Sheets.",
      data: json.data,
      syncedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error while pulling from Sheets.",
    };
  }
}

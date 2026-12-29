"use client";

import React, { useRef, useState } from "react";
import {
  BellRing,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFinance } from "@/context/finance-context";
import { CURRENCIES } from "@/lib/format";
import {
  pullStateFromAppsScript,
  pushStateToAppsScript,
  testAppsScriptConnection,
} from "@/lib/appscript-client";
import type { CurrencyCode } from "@/types/finance";

export function SettingsView() {
  const {
    state,
    updateSettings,
    replaceData,
    resetDemoData,
    clearAllData,
    exportJSON,
    exportTransactionsCSV,
    importJSON,
  } = useFinance();

  const { settings } = state;
  const [syncBusy, setSyncBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleNotificationToggle = async (checked: boolean) => {
    if (!checked) {
      updateSettings({ browserNotifications: false });
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("Browser notifications are not supported on this device.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      updateSettings({ browserNotifications: true });
      toast.success("Browser due-date notifications enabled");
    } else {
      toast.error("Permission denied in browser settings");
    }
  };

  const handleTestSync = async () => {
    setSyncBusy(true);
    const res = await testAppsScriptConnection(settings.appsScriptUrl, settings.appsScriptToken);
    setSyncBusy(false);
    if (res.ok) {
      updateSettings({ lastSyncedAt: res.syncedAt ?? new Date().toISOString() });
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
  };

  const handlePushSheets = async () => {
    setSyncBusy(true);
    const res = await pushStateToAppsScript(settings.appsScriptUrl, settings.appsScriptToken, state);
    setSyncBusy(false);
    if (res.ok) {
      updateSettings({ lastSyncedAt: res.syncedAt ?? new Date().toISOString() });
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
  };

  const handlePullSheets = async () => {
    setSyncBusy(true);
    const res = await pullStateFromAppsScript(settings.appsScriptUrl, settings.appsScriptToken);
    setSyncBusy(false);
    if (res.ok && res.data) {
      replaceData(res.data);
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        importJSON(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Settings & Google Sheets Sync</h2>
        <p className="text-sm text-muted-foreground">
          Configure currency, due-date reminders, backups, and your Google Apps Script backend.
        </p>
      </div>

      {/* Preferences */}
      <Card className="card-interactive">
        <CardHeader>
          <CardTitle className="text-base">General & Notification Preferences</CardTitle>
          <CardDescription>Customize how amounts and due-date warnings are displayed.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Display Currency</Label>
              <Select
                value={settings.currency}
                onValueChange={(v) => v && updateSettings({ currency: v as CurrencyCode })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(CURRENCIES).map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Due-Date Reminder Lead Time</Label>
              <Select
                value={String(settings.reminderDays)}
                onValueChange={(v) => v && updateSettings({ reminderDays: Number(v) })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 days before due date</SelectItem>
                  <SelectItem value="5">5 days before due date</SelectItem>
                  <SelectItem value="7">7 days before due date</SelectItem>
                  <SelectItem value="14">14 days before due date</SelectItem>
                  <SelectItem value="30">30 days before due date</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-medium flex items-center gap-2">
                <BellRing className="size-4 text-primary" />
                Browser Due-Date Notifications
              </div>
              <p className="text-xs text-muted-foreground">
                Show a desktop notification when overdue or soon-due payments exist.
              </p>
            </div>
            <Switch
              checked={settings.browserNotifications}
              onCheckedChange={handleNotificationToggle}
            />
          </div>
        </CardContent>
      </Card>

      {/* Google Apps Script + Google Sheets (clasp) */}
      <Card className="card-interactive">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <FileSpreadsheet className="size-4 text-emerald-600" />
                Google Apps Script & Google Sheets Sync
              </CardTitle>
              <CardDescription>
                Connect your `clasp`-deployed Apps Script Web App to persist Incomes, Bills, Loans, and Transactions directly in Google Sheets.
              </CardDescription>
            </div>
            <Badge
              variant={settings.appsScriptUrl ? "default" : "secondary"}
              className="gap-1.5"
            >
              <Cloud className="size-3" />
              {settings.appsScriptUrl ? "Endpoint Configured" : "Local Mode (Phase 1)"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="gas-url">Apps Script Web App URL</Label>
              <Input
                id="gas-url"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={settings.appsScriptUrl}
                onChange={(e) => updateSettings({ appsScriptUrl: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gas-token">API Secret Token (Optional)</Label>
              <Input
                id="gas-token"
                type="password"
                placeholder="Shared key"
                value={settings.appsScriptToken}
                onChange={(e) => updateSettings({ appsScriptToken: e.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={syncBusy || !settings.appsScriptUrl}
              onClick={handleTestSync}
            >
              <RefreshCw className={`size-4 ${syncBusy ? "animate-spin" : ""}`} />
              Test Connection
            </Button>
            <Button
              size="sm"
              disabled={syncBusy || !settings.appsScriptUrl}
              onClick={handlePushSheets}
            >
              <CloudUpload className="size-4" />
              Push to Sheets
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={syncBusy || !settings.appsScriptUrl}
              onClick={handlePullSheets}
            >
              <CloudDownload className="size-4" />
              Pull from Sheets
            </Button>
          </div>

          <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
            <div className="font-medium text-foreground">Expected Google Sheet Tabs (Phase 2 via clasp)</div>
            <p>
              <code className="font-mono">Incomes</code> ({state.incomes.length} rows) ·{" "}
              <code className="font-mono">Bills</code> ({state.bills.length} rows) ·{" "}
              <code className="font-mono">Loans</code> ({state.loans.length} rows) ·{" "}
              <code className="font-mono">Transactions</code> ({state.transactions.length} rows)
            </p>
            {settings.lastSyncedAt && (
              <p>Last synced: {new Date(settings.lastSyncedAt).toLocaleString()}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Backup & Data Controls */}
      <Card className="card-interactive">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="size-4 text-primary" />
            Local Backup & Data Management
          </CardTitle>
          <CardDescription>
            Data is saved automatically in your browser. Export or restore anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportJSON}>
            <Download className="size-4" />
            Export Full JSON
          </Button>
          <Button variant="outline" size="sm" onClick={exportTransactionsCSV}>
            <FileSpreadsheet className="size-4" />
            Export Ledger CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-4" />
            Import JSON Backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileImport}
            className="hidden"
          />
          <Button variant="secondary" size="sm" onClick={resetDemoData}>
            <RotateCcw className="size-4" />
            Load Demo Data
          </Button>
          <Button variant="destructive" size="sm" onClick={clearAllData}>
            <Trash2 className="size-4" />
            Clear All Data
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

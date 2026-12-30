"use client";

import React, { useRef, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Mail,
  RefreshCw,
  RotateCcw,
  Terminal,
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
import {
  configureAppsScriptNotifications,
  pullStateFromAppsScript,
  pushStateToAppsScript,
  sendTestDueEmail,
  testAppsScriptConnection,
} from "@/lib/appscript-client";

export function SettingsView() {
  const {
    state,
    syncStatus,
    incomeCategories,
    billCategories,
    savingsCategories,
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
  const [emailBusy, setEmailBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currencySymbol = "₱";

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
      updateSettings({
        lastSyncedAt: res.syncedAt ?? new Date().toISOString(),
        spreadsheetUrl: res.spreadsheetUrl ?? settings.spreadsheetUrl ?? null,
        incomeCategories:
          res.incomeCategories && res.incomeCategories.length > 0
            ? res.incomeCategories
            : settings.incomeCategories,
        billCategories:
          res.billCategories && res.billCategories.length > 0
            ? res.billCategories
            : settings.billCategories,
        savingsCategories:
          res.savingsCategories && res.savingsCategories.length > 0
            ? res.savingsCategories
            : settings.savingsCategories,
      });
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
      updateSettings({
        lastSyncedAt: res.syncedAt ?? new Date().toISOString(),
        spreadsheetUrl: res.spreadsheetUrl ?? settings.spreadsheetUrl ?? null,
        incomeCategories:
          res.incomeCategories && res.incomeCategories.length > 0
            ? res.incomeCategories
            : settings.incomeCategories,
        billCategories:
          res.billCategories && res.billCategories.length > 0
            ? res.billCategories
            : settings.billCategories,
        savingsCategories:
          res.savingsCategories && res.savingsCategories.length > 0
            ? res.savingsCategories
            : settings.savingsCategories,
      });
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
      replaceData(res.data, res.spreadsheetUrl, {
        incomeCategories: res.incomeCategories,
        billCategories: res.billCategories,
        savingsCategories: res.savingsCategories,
      });
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
  };

  const handleSendTestEmail = async () => {
    setEmailBusy(true);
    const res = await sendTestDueEmail(settings.appsScriptUrl, settings.appsScriptToken, {
      reminderEmail: settings.reminderEmail,
      reminderDays: settings.reminderDays,
      currencySymbol,
    });
    setEmailBusy(false);
    if (res.ok) {
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
  };

  const handleConfigureDailyEmail = async (enable: boolean) => {
    setEmailBusy(true);
    const res = await configureAppsScriptNotifications(
      settings.appsScriptUrl,
      settings.appsScriptToken,
      {
        reminderEmail: settings.reminderEmail,
        reminderDays: settings.reminderDays,
        currencySymbol,
        enableDailyEmail: enable,
        hour: 8,
      }
    );
    setEmailBusy(false);
    if (res.ok) {
      toast.success(
        enable ? "Daily 8:00 AM due-date emails enabled in Apps Script!" : "Daily email trigger disabled."
      );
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
    <div className="space-y-5 sm:space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Settings & Google Sheets Sync</h2>
        <p className="text-sm text-muted-foreground">
          Configure currency, due-date reminders, backups, and your `clasp`-deployed Google Apps Script backend.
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
              <Label>Currency</Label>
              <div className="flex h-10 sm:h-9 w-full items-center justify-between rounded-lg border bg-muted/40 px-3 text-sm font-medium">
                <span>Philippine Peso (₱)</span>
                <Badge variant="secondary" className="text-[11px]">
                  PHP
                </Badge>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Due-Date Reminder Lead Time</Label>
              <Select
                value={String(settings.reminderDays)}
                onValueChange={(v) => v && updateSettings({ reminderDays: Number(v) })}
              >
                <SelectTrigger className="w-full h-10 sm:h-9">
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
                Connect your `clasp`-deployed Apps Script Web App to sync Incomes, Bills, Loans, Transactions, and daily due-date emails.
              </CardDescription>
            </div>
            <Badge
              variant={
                syncStatus === "error"
                  ? "destructive"
                  : settings.appsScriptUrl
                  ? "default"
                  : "secondary"
              }
              className="gap-1.5"
            >
              {syncStatus === "syncing" ? (
                <RefreshCw className="size-3 animate-spin" />
              ) : syncStatus === "synced" ? (
                <CheckCircle2 className="size-3" />
              ) : (
                <Cloud className="size-3" />
              )}
              {syncStatus === "syncing"
                ? "Syncing..."
                : syncStatus === "error"
                ? "Sync Failed"
                : settings.appsScriptUrl
                ? settings.autoSync
                  ? "Auto-Sync Active"
                  : "Endpoint Ready"
                : "Local Mode"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="gas-url">Apps Script Web App URL</Label>
              <Input
                id="gas-url"
                className="h-10 sm:h-9"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={settings.appsScriptUrl}
                onChange={(e) => updateSettings({ appsScriptUrl: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gas-token">API Secret Token (Optional)</Label>
              <Input
                id="gas-token"
                className="h-10 sm:h-9"
                type="password"
                placeholder="FINFLOW_API_TOKEN"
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
            {settings.spreadsheetUrl && (
              <a
                href={settings.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
              >
                <ExternalLink className="size-3.5 text-emerald-600" />
                Open Google Sheet
              </a>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
            <div className="space-y-0.5">
              <div className="text-sm font-medium">2-Way Auto-Sync with Google Sheets</div>
              <p className="text-xs text-muted-foreground">
                Pushes app edits automatically (~1.2s) and checks Google Sheets for changes on tab focus &amp; every 10s (only downloads rows when changed).
              </p>
            </div>
            <Switch
              checked={Boolean(settings.autoSync)}
              disabled={!settings.appsScriptUrl}
              onCheckedChange={(checked) => updateSettings({ autoSync: checked })}
            />
          </div>

          <Separator />

          {/* Automated Apps Script Email Reminders */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Mail className="size-4 text-primary" />
              Automated Daily Email Reminders (Apps Script Trigger)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rem-email">Recipient Email (leave blank for your Google account)</Label>
                <Input
                  id="rem-email"
                  type="email"
                  className="h-10 sm:h-9"
                  placeholder="you@gmail.com"
                  value={settings.reminderEmail ?? ""}
                  onChange={(e) => updateSettings({ reminderEmail: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={emailBusy || !settings.appsScriptUrl}
                  onClick={handleSendTestEmail}
                >
                  <Mail className="size-4" />
                  Send Test Email
                </Button>
                <Button
                  size="sm"
                  disabled={emailBusy || !settings.appsScriptUrl}
                  onClick={() => handleConfigureDailyEmail(true)}
                >
                  Enable Daily 8 AM
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={emailBusy || !settings.appsScriptUrl}
                  onClick={() => handleConfigureDailyEmail(false)}
                >
                  Disable
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-muted/50 p-3.5 text-xs text-muted-foreground space-y-2">
            <div className="font-semibold text-foreground flex items-center gap-1.5">
              <Terminal className="size-3.5 text-primary" />
              Quick `clasp` Deploy Commands (from repo root)
            </div>
            <pre className="overflow-x-auto rounded-lg bg-background border p-2.5 font-mono text-[11px] text-foreground leading-relaxed">
{`npm run gas:login
npm run gas:create
npm run gas:push
npm run gas:open   # Run setupFinanceSheet -> Deploy -> Web app (Anyone)`}
            </pre>
            <p>
              Synced tabs: <code className="font-mono">Dashboard_Summary</code>,{" "}
              <code className="font-mono">Incomes</code> ({state.incomes.length}),{" "}
              <code className="font-mono">Bills</code> ({state.bills.length}),{" "}
              <code className="font-mono">Loans</code> ({state.loans.length}),{" "}
              <code className="font-mono">Savings</code> ({state.savings.length}),{" "}
              <code className="font-mono">Transactions</code> ({state.transactions.length}),{" "}
              <code className="font-mono">Categories</code> (
              {incomeCategories.length + billCategories.length + savingsCategories.length})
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

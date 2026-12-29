"use client";

import React, { useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  ArrowLeftRight,
  Bell,
  CalendarClock,
  Cloud,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Receipt,
  Settings,
  Sun,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFinance } from "@/context/finance-context";
import { CURRENCIES, formatCurrency, formatShortDate } from "@/lib/format";
import { UrgencyBadge } from "@/components/urgency-badge";
import { QuickAddDialog, type QuickAddTab } from "@/components/modals/quick-add-dialog";
import { PayBillDialog, PayLoanDialog } from "@/components/modals/payment-dialogs";
import { DashboardView, type NavView } from "@/components/views/dashboard-view";
import { TransactionsView } from "@/components/views/transactions-view";
import { IncomesView } from "@/components/views/incomes-view";
import { BillsView } from "@/components/views/bills-view";
import { LoansView } from "@/components/views/loans-view";
import { DueDatesView } from "@/components/views/due-dates-view";
import { SettingsView } from "@/components/views/settings-view";
import type { BillItem, CurrencyCode, LoanItem } from "@/types/finance";

const NAV_ITEMS: { id: NavView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "transactions", label: "In / Out Ledger", icon: ArrowLeftRight },
  { id: "incomes", label: "Incomes", icon: TrendingUp },
  { id: "bills", label: "Bills", icon: Receipt },
  { id: "loans", label: "Loans", icon: Landmark },
  { id: "due-dates", label: "Due Dates", icon: CalendarClock },
  { id: "settings", label: "Settings & Sync", icon: Settings },
];

const VALID_VIEWS = new Set<NavView>(NAV_ITEMS.map((i) => i.id));

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getHashViewSnapshot(): NavView {
  const hash = window.location.hash.replace(/^#/, "") as NavView;
  return VALID_VIEWS.has(hash) ? hash : "dashboard";
}

function getServerViewSnapshot(): NavView {
  return "dashboard";
}

function updateBrowserHash(view: NavView) {
  if (typeof window === "undefined") return;
  window.history.replaceState(null, "", `#${view}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function FinanceApp() {
  const { state, urgentAlerts, updateSettings } = useFinance();
  const { resolvedTheme, setTheme } = useTheme();

  const activeView = useSyncExternalStore(
    subscribeHash,
    getHashViewSnapshot,
    getServerViewSnapshot
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<QuickAddTab>("income");
  const [payingBill, setPayingBill] = useState<BillItem | null>(null);
  const [payingLoan, setPayingLoan] = useState<LoanItem | null>(null);

  const navigate = (view: NavView) => {
    setMobileNavOpen(false);
    updateBrowserHash(view);
  };

  const openQuickAdd = (tab: QuickAddTab = "income") => {
    setQuickAddTab(tab);
    setQuickAddOpen(true);
  };

  const overdueCount = urgentAlerts.filter((a) => a.urgency === "overdue").length;
  const unpaidBillsCount = state.bills.filter((b) => b.status === "unpaid").length;
  const activeLoansCount = state.loans.filter((l) => l.status === "active").length;

  const renderNavLinks = () => (
    <nav className="flex-1 space-y-1 px-3 py-2">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeView === item.id;
        let badge: React.ReactNode = null;
        if (item.id === "due-dates" && urgentAlerts.length > 0) {
          badge = (
            <Badge
              variant={overdueCount > 0 ? "destructive" : "secondary"}
              className="ml-auto h-5 px-1.5 text-[11px] tabular-nums"
            >
              {urgentAlerts.length}
            </Badge>
          );
        } else if (item.id === "bills" && unpaidBillsCount > 0) {
          badge = (
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">
              {unpaidBillsCount}
            </span>
          );
        } else if (item.id === "loans" && activeLoansCount > 0) {
          badge = (
            <span className="ml-auto text-xs text-muted-foreground tabular-nums">
              {activeLoansCount}
            </span>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate(item.id)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-xs"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
            }`}
          >
            <Icon className={`size-4 shrink-0 ${active ? "text-primary" : ""}`} />
            <span className="truncate">{item.label}</span>
            {badge}
          </button>
        );
      })}
    </nav>
  );

  const renderSyncCard = () => (
    <div className="p-3">
      <button
        type="button"
        onClick={() => navigate("settings")}
        className="w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/50"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
            <Cloud className="size-3.5 text-primary" />
            Google Sheets Sync
          </span>
          <span
            className={`size-2 rounded-full ${
              state.settings.appsScriptUrl ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {state.settings.appsScriptUrl
            ? "Apps Script endpoint configured"
            : "Local storage active · Ready for clasp"}
        </p>
      </button>
    </div>
  );

  const currentNav = NAV_ITEMS.find((i) => i.id === activeView) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:bg-sidebar lg:sticky lg:top-0 lg:h-screen">
        <div className="flex h-16 items-center gap-2.5 border-b px-5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <Wallet className="size-4" />
          </div>
          <div className="leading-tight">
            <div className="font-bold text-sm tracking-tight">FinFlow Ledger</div>
            <div className="text-[11px] text-muted-foreground">Household Finance OS</div>
          </div>
        </div>

        {renderNavLinks()}
        <Separator />
        {renderSyncCard()}
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Menu Sheet */}
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Open navigation"
                  />
                }
              >
                <Menu className="size-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0 flex flex-col">
                <SheetHeader className="border-b px-5 py-4 text-left">
                  <SheetTitle className="flex items-center gap-2.5">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <Wallet className="size-4" />
                    </span>
                    FinFlow Ledger
                  </SheetTitle>
                </SheetHeader>
                {renderNavLinks()}
                <Separator />
                {renderSyncCard()}
              </SheetContent>
            </Sheet>

            <h1 className="text-base font-semibold tracking-tight truncate sm:text-lg">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Currency Selector */}
            <Select
              value={state.settings.currency}
              onValueChange={(v) => v && updateSettings({ currency: v as CurrencyCode })}
            >
              <SelectTrigger className="w-[82px] hidden sm:flex" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(CURRENCIES).map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Due Date Notification Bell */}
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="relative"
                    aria-label="Due date notifications"
                  />
                }
              >
                <Bell className="size-4" />
                {urgentAlerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-white tabular-nums">
                    {urgentAlerts.length > 9 ? "9+" : urgentAlerts.length}
                  </span>
                )}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <PopoverHeader className="border-b px-3.5 py-3 flex flex-row items-center justify-between">
                  <PopoverTitle className="text-sm font-semibold">Due Date Reminders</PopoverTitle>
                  <Badge variant="outline" className="text-[11px]">
                    Next {state.settings.reminderDays}d
                  </Badge>
                </PopoverHeader>

                {urgentAlerts.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    No overdue or imminent bills & loans.
                  </div>
                ) : (
                  <ScrollArea className="max-h-72">
                    <div className="divide-y">
                      {urgentAlerts.map((alert) => (
                        <div key={alert.id} className="p-3 hover:bg-muted/40 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium text-xs truncate">{alert.title}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {formatShortDate(alert.dueDate)}
                              </div>
                            </div>
                            <span className="font-semibold text-xs tabular-nums shrink-0">
                              {formatCurrency(alert.amount, state.settings.currency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <UrgencyBadge urgency={alert.urgency} daysUntilDue={alert.daysUntilDue} />
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                if (alert.itemType === "bill") {
                                  const b = state.bills.find((x) => x.id === alert.refId);
                                  if (b) setPayingBill(b);
                                } else {
                                  const l = state.loans.find((x) => x.id === alert.refId);
                                  if (l) setPayingLoan(l);
                                }
                              }}
                            >
                              Pay
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}

                <div className="border-t p-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => navigate("due-dates")}
                  >
                    Open Full Reminder Center
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            {/* Theme Toggle */}
            <Button
              variant="outline"
              size="icon"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle color theme"
            >
              <Sun className="size-4 hidden dark:block" />
              <Moon className="size-4 block dark:hidden" />
            </Button>

            {/* Primary Quick Add Button */}
            <Button size="sm" onClick={() => openQuickAdd("income")}>
              <Plus className="size-4" />
              <span className="hidden sm:inline">Quick Add</span>
            </Button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {activeView === "dashboard" && (
            <DashboardView
              onNavigate={navigate}
              onPayBill={setPayingBill}
              onPayLoan={setPayingLoan}
            />
          )}
          {activeView === "transactions" && <TransactionsView onOpenQuickAdd={openQuickAdd} />}
          {activeView === "incomes" && <IncomesView onAddIncome={() => openQuickAdd("income")} />}
          {activeView === "bills" && (
            <BillsView onAddBill={() => openQuickAdd("bill")} onPayBill={setPayingBill} />
          )}
          {activeView === "loans" && (
            <LoansView onAddLoan={() => openQuickAdd("loan")} onPayLoan={setPayingLoan} />
          )}
          {activeView === "due-dates" && (
            <DueDatesView onPayBill={setPayingBill} onPayLoan={setPayingLoan} />
          )}
          {activeView === "settings" && <SettingsView />}
        </main>
      </div>

      {/* Modals */}
      <QuickAddDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        tab={quickAddTab}
        onTabChange={setQuickAddTab}
      />
      <PayBillDialog bill={payingBill} onClose={() => setPayingBill(null)} />
      <PayLoanDialog loan={payingLoan} onClose={() => setPayingLoan(null)} />
    </div>
  );
}

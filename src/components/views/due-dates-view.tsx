"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UrgencyBadge } from "@/components/urgency-badge";
import { useFinance } from "@/context/finance-context";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { BillItem, DueAlertItem, LoanItem } from "@/types/finance";

interface DueDatesViewProps {
  onPayBill: (bill: BillItem) => void;
  onPayLoan: (loan: LoanItem) => void;
}

export function DueDatesView({ onPayBill, onPayLoan }: DueDatesViewProps) {
  const { state, dueAlerts, updateSettings } = useFinance();
  const { currency, reminderDays, browserNotifications } = state.settings;

  const grouped = useMemo(() => {
    const overdue: DueAlertItem[] = [];
    const today: DueAlertItem[] = [];
    const soon: DueAlertItem[] = [];
    const upcoming: DueAlertItem[] = [];

    for (const a of dueAlerts) {
      if (a.urgency === "overdue") overdue.push(a);
      else if (a.urgency === "today") today.push(a);
      else if (a.urgency === "soon") soon.push(a);
      else upcoming.push(a);
    }
    return { overdue, today, soon, upcoming };
  }, [dueAlerts]);

  const overdueTotal = grouped.overdue.reduce((s, a) => s + a.amount, 0);
  const windowTotal = [...grouped.today, ...grouped.soon].reduce((s, a) => s + a.amount, 0);

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("Browser notifications are not supported in this browser.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      updateSettings({ browserNotifications: true });
      toast.success("Desktop due-date alerts enabled!");
      new Notification("FinFlow Reminders Active", {
        body: `You will be notified about bills & loans due within ${reminderDays} days.`,
      });
    } else {
      toast.error("Notification permission was denied by your browser.");
    }
  };

  const triggerPay = (alert: DueAlertItem) => {
    if (alert.itemType === "bill") {
      const b = state.bills.find((x) => x.id === alert.refId);
      if (b) onPayBill(b);
    } else {
      const l = state.loans.find((x) => x.id === alert.refId);
      if (l) onPayLoan(l);
    }
  };

  const renderSection = (
    title: string,
    description: string,
    items: DueAlertItem[],
    cardClass: string,
    railClass: string
  ) => {
    if (items.length === 0) return null;
    const subtotal = items.reduce((s, i) => s + i.amount, 0);
    return (
      <Card className={cardClass}>
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 space-y-0">
          <div className="min-w-0">
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription className="text-xs sm:text-sm">{description}</CardDescription>
          </div>
          <Badge variant="outline" className="font-mono tabular-nums shrink-0">
            {items.length} · {formatCurrency(subtotal, currency)}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {items.map((alert) => (
            <div
              key={alert.id}
              className={`flex flex-col gap-3 rounded-xl border border-l-[3px] ${railClass} bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between transition-colors hover:bg-muted/30`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {alert.itemType === "bill" ? (
                    <Receipt className="size-4 text-muted-foreground shrink-0" />
                  ) : (
                    <Landmark className="size-4 text-muted-foreground shrink-0" />
                  )}
                  <span className="font-semibold text-sm">{alert.title}</span>
                  <Badge variant="outline" className="text-[11px]">
                    {alert.itemType === "bill" ? "Bill" : "Loan"}
                  </Badge>
                  {alert.autoPay && (
                    <Badge variant="secondary" className="text-[11px]">
                      Auto-Pay
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {alert.subtitle && (
                    <>
                      <span>{alert.subtitle}</span>
                      <span>·</span>
                    </>
                  )}
                  <span>Due {formatShortDate(alert.dueDate)}</span>
                  <UrgencyBadge urgency={alert.urgency} daysUntilDue={alert.daysUntilDue} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t sm:pt-0 sm:border-t-0 sm:justify-end">
                <span className="text-base font-bold tabular-nums">
                  {alert.amount > 0 ? (
                    formatCurrency(alert.amount, currency)
                  ) : (
                    <Badge variant="secondary" className="text-xs font-medium">
                      Variable
                    </Badge>
                  )}
                </span>
                <Button size="sm" className="h-9" onClick={() => triggerPay(alert)}>
                  {alert.itemType === "bill" ? "Pay Bill" : "Log Payment"}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Due Dates & Reminder Center</h2>
          <p className="text-sm text-muted-foreground">
            Prioritized timeline of every unpaid bill and active loan installment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={String(reminderDays)}
            onValueChange={(v) => v && updateSettings({ reminderDays: Number(v) })}
          >
            <SelectTrigger className="w-[175px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Warn 3 days ahead</SelectItem>
              <SelectItem value="5">Warn 5 days ahead</SelectItem>
              <SelectItem value="7">Warn 7 days ahead</SelectItem>
              <SelectItem value="14">Warn 14 days ahead</SelectItem>
              <SelectItem value="30">Warn 30 days ahead</SelectItem>
            </SelectContent>
          </Select>

          {!browserNotifications ? (
            <Button variant="outline" size="sm" onClick={handleEnableBrowserAlerts}>
              <BellRing className="size-4" />
              Enable Alerts
            </Button>
          ) : (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 h-9 px-3">
              <Bell className="size-3.5 mr-1.5" />
              Alerts Active
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-destructive">
              <AlertTriangle className="size-4" />
              Overdue Amount
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-destructive tabular-nums">
              {formatCurrency(overdueTotal, currency)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CalendarClock className="size-4 text-amber-600" />
              Due Within {reminderDays} Days
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {formatCurrency(windowTotal, currency)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Total Open Obligations</CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {dueAlerts.length} item{dueAlerts.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {dueAlerts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <CheckCircle2 className="size-8 text-emerald-500" />
            <p className="font-medium">You&apos;re completely caught up!</p>
            <p className="text-sm text-muted-foreground">
              No unpaid bills or active loan payments are scheduled right now.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {renderSection(
            "Overdue",
            "Past due date — settle immediately to avoid late fees",
            grouped.overdue,
            "border-destructive/40 bg-destructive/[0.03]",
            "border-l-destructive"
          )}
          {renderSection(
            "Due Today",
            "Payments scheduled for today",
            grouped.today,
            "border-amber-500/40 bg-amber-500/[0.03]",
            "border-l-amber-500"
          )}
          {renderSection(
            `Due Within Next ${reminderDays} Days`,
            "Coming up inside your reminder lead window",
            grouped.soon,
            "border-orange-500/30",
            "border-l-orange-500"
          )}
          {renderSection(
            "Upcoming Later",
            "Scheduled beyond your current alert window",
            grouped.upcoming,
            "",
            "border-l-primary/40"
          )}
        </div>
      )}
    </div>
  );
}

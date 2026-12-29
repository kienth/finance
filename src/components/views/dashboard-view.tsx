"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { UrgencyBadge } from "@/components/urgency-badge";
import { useFinance } from "@/context/finance-context";
import {
  addMonthsISO,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
  todayISO,
} from "@/lib/format";
import type { BillItem, LoanItem } from "@/types/finance";

export type NavView =
  | "dashboard"
  | "transactions"
  | "incomes"
  | "bills"
  | "loans"
  | "due-dates"
  | "settings";

interface DashboardViewProps {
  onNavigate: (view: NavView) => void;
  onPayBill: (bill: BillItem) => void;
  onPayLoan: (loan: LoanItem) => void;
}

const cashFlowConfig = {
  inflow: {
    label: "Money In",
    color: "var(--chart-1)",
  },
  outflow: {
    label: "Money Out",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function DashboardView({ onNavigate, onPayBill, onPayLoan }: DashboardViewProps) {
  const { state, dueAlerts, urgentAlerts } = useFinance();
  const { currency, reminderDays } = state.settings;
  const currentMonth = getMonthKey(todayISO());

  const kpis = useMemo(() => {
    let monthIn = 0;
    let monthOut = 0;
    for (const tx of state.transactions) {
      if (getMonthKey(tx.date) === currentMonth) {
        if (tx.type === "in") monthIn += tx.amount;
        else monthOut += tx.amount;
      }
    }
    const netFlow = monthIn - monthOut;
    const savingsRate = monthIn > 0 ? Math.round((netFlow / monthIn) * 100) : 0;

    const totalDebt = state.loans
      .filter((l) => l.status === "active")
      .reduce((s, l) => s + l.remainingBalance, 0);
    const monthlyLoanCommitment = state.loans
      .filter((l) => l.status === "active")
      .reduce((s, l) => s + l.monthlyPayment, 0);

    const urgentTotal = urgentAlerts.reduce((s, a) => s + a.amount, 0);
    const overdueCount = urgentAlerts.filter((a) => a.urgency === "overdue").length;

    return {
      monthIn,
      monthOut,
      netFlow,
      savingsRate,
      totalDebt,
      monthlyLoanCommitment,
      urgentTotal,
      overdueCount,
    };
  }, [state.transactions, state.loans, currentMonth, urgentAlerts]);

  // 6-month Cash Flow series
  const monthlyChartData = useMemo(() => {
    const today = todayISO();
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      months.push(getMonthKey(addMonthsISO(today, -i)));
    }
    const map = new Map<string, { month: string; inflow: number; outflow: number }>();
    for (const m of months) {
      map.set(m, { month: formatMonthLabel(m), inflow: 0, outflow: 0 });
    }
    for (const tx of state.transactions) {
      const m = getMonthKey(tx.date);
      const entry = map.get(m);
      if (!entry) continue;
      if (tx.type === "in") entry.inflow += tx.amount;
      else entry.outflow += tx.amount;
    }
    return Array.from(map.values());
  }, [state.transactions]);

  // Outflow Breakdown by Category (all recent outflows across last 60 days / all time)
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of state.transactions) {
      if (tx.type !== "out") continue;
      totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
    }
    const sorted = Array.from(totals.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const top = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((s, item) => s + item.value, 0);
    if (rest > 0) top.push({ name: "Other", value: rest });

    const total = top.reduce((s, item) => s + item.value, 0);
    return { items: top, total };
  }, [state.transactions]);

  const pieConfig = useMemo(() => {
    const cfg: ChartConfig = {};
    categoryBreakdown.items.forEach((item, idx) => {
      cfg[item.name] = {
        label: item.name,
        color: PIE_COLORS[idx % PIE_COLORS.length],
      };
    });
    return cfg;
  }, [categoryBreakdown.items]);

  const recentTransactions = useMemo(
    () =>
      [...state.transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
    [state.transactions]
  );

  const handlePayAlert = (alertId: string, itemType: "bill" | "loan", refId: string) => {
    if (itemType === "bill") {
      const b = state.bills.find((x) => x.id === refId);
      if (b) onPayBill(b);
    } else {
      const l = state.loans.find((x) => x.id === refId);
      if (l) onPayLoan(l);
    }
    void alertId;
  };

  return (
    <div className="space-y-6">
      {/* Urgent Due Dates Banner */}
      {urgentAlerts.length > 0 && (
        <Alert
          variant={kpis.overdueCount > 0 ? "destructive" : "default"}
          className={
            kpis.overdueCount > 0
              ? "border-destructive/40 bg-destructive/5"
              : "border-amber-500/40 bg-amber-500/5"
          }
        >
          <AlertTriangle className="size-4" />
          <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {kpis.overdueCount > 0
                ? `${kpis.overdueCount} Overdue & ${urgentAlerts.length - kpis.overdueCount} Due Soon`
                : `${urgentAlerts.length} Payment${urgentAlerts.length > 1 ? "s" : ""} Due Within ${reminderDays} Days`}
            </span>
            <Button
              size="xs"
              variant={kpis.overdueCount > 0 ? "destructive" : "outline"}
              onClick={() => onNavigate("due-dates")}
            >
              Review Due Dates
              <ArrowRight className="size-3" />
            </Button>
          </AlertTitle>
          <AlertDescription>
            Total upcoming obligations requiring attention:{" "}
            <strong className="font-semibold tabular-nums">
              {formatCurrency(kpis.urgentTotal, currency)}
            </strong>
            . Next up: {urgentAlerts[0].title} ({formatShortDate(urgentAlerts[0].dueDate)}).
          </AlertDescription>
        </Alert>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>This Month Inflow</CardDescription>
              <span className="rounded-md bg-emerald-500/10 p-1.5 text-emerald-600 dark:text-emerald-400">
                <ArrowDownLeft className="size-4" />
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {formatCurrency(kpis.monthIn, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {state.incomes.filter((i) => i.status === "expected").length} expected income(s) pending
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>This Month Outflow</CardDescription>
              <span className="rounded-md bg-rose-500/10 p-1.5 text-rose-600 dark:text-rose-400">
                <ArrowUpRight className="size-4" />
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {formatCurrency(kpis.monthOut, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {formatCurrency(kpis.urgentTotal, currency)} due within {reminderDays} days
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Net Cash Flow</CardDescription>
              <span className="rounded-md bg-primary/10 p-1.5 text-primary">
                <TrendingUp className="size-4" />
              </span>
            </div>
            <CardTitle
              className={`text-2xl font-bold tabular-nums ${
                kpis.netFlow >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {kpis.netFlow >= 0 ? "+" : ""}
              {formatCurrency(kpis.netFlow, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            Savings rate: <strong className="text-foreground">{kpis.savingsRate}%</strong> this month
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Total Loan Debt</CardDescription>
              <span className="rounded-md bg-blue-500/10 p-1.5 text-blue-600 dark:text-blue-400">
                <Landmark className="size-4" />
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {formatCurrency(kpis.totalDebt, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {formatCurrency(kpis.monthlyLoanCommitment, currency)}/mo across{" "}
            {state.loans.filter((l) => l.status === "active").length} active loan(s)
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">6-Month Cash Flow (In vs Out)</CardTitle>
            <CardDescription>Monthly inflows compared against bills, loans, and expenses</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={cashFlowConfig} className="h-[260px] w-full aspect-auto">
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex items-center justify-between gap-4 w-full">
                          <span className="text-muted-foreground">
                            {name === "inflow" ? "Money In" : "Money Out"}
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatCurrency(Number(value), currency)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar dataKey="inflow" fill="var(--color-inflow)" radius={[5, 5, 0, 0]} maxBarSize={32} />
                <Bar dataKey="outflow" fill="var(--color-outflow)" radius={[5, 5, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Outflow Breakdown</CardTitle>
            <CardDescription>Top spending categories across logged outflows</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryBreakdown.items.length === 0 ? (
              <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                No outflow data yet
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
                <ChartContainer config={pieConfig} className="h-[200px] w-[200px] shrink-0 aspect-square">
                  <PieChart>
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          formatter={(value, name) => (
                            <div className="flex items-center justify-between gap-3 w-full">
                              <span className="text-muted-foreground">{String(name)}</span>
                              <span className="font-mono font-semibold tabular-nums">
                                {formatCurrency(Number(value), currency)}
                              </span>
                            </div>
                          )}
                        />
                      }
                    />
                    <Pie
                      data={categoryBreakdown.items}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.items.map((item, idx) => (
                        <Cell key={item.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>

                <div className="flex-1 w-full space-y-2.5 text-xs">
                  {categoryBreakdown.items.map((item, idx) => {
                    const pct =
                      categoryBreakdown.total > 0
                        ? Math.round((item.value / categoryBreakdown.total) * 100)
                        : 0;
                    return (
                      <div key={item.name} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          <span className="truncate text-foreground">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="font-medium">
                            {formatCompactCurrency(item.value, currency)}
                          </span>
                          <span className="text-muted-foreground w-8 text-right">{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Upcoming Due Dates + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarClock className="size-4 text-primary" />
                Upcoming Due Dates
              </CardTitle>
              <CardDescription>Bills & loan payments ordered by urgency</CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => onNavigate("due-dates")}>
              View all
              <ArrowRight className="size-3" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {dueAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground gap-2">
                <CheckCircle2 className="size-6 text-emerald-500" />
                All bills and loans are caught up!
              </div>
            ) : (
              dueAlerts.slice(0, 5).map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {alert.itemType === "bill" ? (
                        <Receipt className="size-3.5 text-muted-foreground shrink-0" />
                      ) : (
                        <Landmark className="size-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span className="font-medium text-sm truncate">{alert.title}</span>
                      {alert.autoPay && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          Auto-Pay
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{formatShortDate(alert.dueDate)}</span>
                      <UrgencyBadge urgency={alert.urgency} daysUntilDue={alert.daysUntilDue} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-semibold text-sm tabular-nums">
                      {formatCurrency(alert.amount, currency)}
                    </span>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => handlePayAlert(alert.id, alert.itemType, alert.refId)}
                    >
                      Pay
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Wallet className="size-4 text-primary" />
                Recent In / Out Activity
              </CardTitle>
              <CardDescription>Latest recorded deposits and outflows</CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => onNavigate("transactions")}>
              Full ledger
              <ArrowRight className="size-3" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentTransactions.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No transactions logged yet.
              </div>
            ) : (
              recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                        tx.type === "in"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {tx.type === "in" ? (
                        <ArrowDownLeft className="size-4" />
                      ) : (
                        <ArrowUpRight className="size-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{tx.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {tx.category} · {formatShortDate(tx.date)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-semibold text-sm whitespace-nowrap tabular-nums ${
                      tx.type === "in"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {tx.type === "in" ? "+" : "-"}
                    {formatCurrency(tx.amount, currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

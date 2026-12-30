"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Landmark,
  LineChart,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
import type { QuickAddTab } from "@/components/modals/quick-add-dialog";

export type NavView =
  | "dashboard"
  | "transactions"
  | "incomes"
  | "bills"
  | "loans"
  | "savings"
  | "due-dates"
  | "settings";

interface DashboardViewProps {
  onNavigate: (view: NavView) => void;
  onPayBill: (bill: BillItem) => void;
  onPayLoan: (loan: LoanItem) => void;
  onOpenQuickAdd: (tab: QuickAddTab) => void;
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
  net: {
    label: "Net Cash Flow",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

function pctDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function DashboardView({
  onNavigate,
  onPayBill,
  onPayLoan,
  onOpenQuickAdd,
}: DashboardViewProps) {
  const { state, dueAlerts, urgentAlerts } = useFinance();
  const { currency, reminderDays } = state.settings;
  const [chartMode, setChartMode] = useState<"bars" | "net">("bars");
  const today = todayISO();
  const currentMonth = getMonthKey(today);
  const previousMonth = getMonthKey(addMonthsISO(today, -1));

  const kpis = useMemo(() => {
    let monthIn = 0;
    let monthOut = 0;
    let prevIn = 0;
    let prevOut = 0;

    for (const tx of state.transactions) {
      const mk = getMonthKey(tx.date);
      if (mk === currentMonth) {
        if (tx.type === "in") monthIn += tx.amount;
        else monthOut += tx.amount;
      } else if (mk === previousMonth) {
        if (tx.type === "in") prevIn += tx.amount;
        else prevOut += tx.amount;
      }
    }

    const netFlow = monthIn - monthOut;
    const savingsRate = monthIn > 0 ? Math.max(0, Math.min(100, Math.round((netFlow / monthIn) * 100))) : 0;

    const activeLoans = state.loans.filter((l) => l.status === "active");
    const totalDebt = activeLoans.reduce((s, l) => s + l.remainingBalance, 0);
    const totalOriginalDebt = state.loans.reduce((s, l) => s + l.principalAmount, 0);
    const debtPaidPct =
      totalOriginalDebt > 0
        ? Math.min(100, Math.round(((totalOriginalDebt - totalDebt) / totalOriginalDebt) * 100))
        : 0;
    const monthlyLoanCommitment = activeLoans.reduce((s, l) => s + l.monthlyPayment, 0);

    const urgentTotal = urgentAlerts.reduce((s, a) => s + a.amount, 0);
    const overdueCount = urgentAlerts.filter((a) => a.urgency === "overdue").length;

    return {
      monthIn,
      monthOut,
      netFlow,
      savingsRate,
      inDelta: pctDelta(monthIn, prevIn),
      outDelta: pctDelta(monthOut, prevOut),
      totalDebt,
      debtPaidPct,
      monthlyLoanCommitment,
      urgentTotal,
      overdueCount,
      activeLoanCount: activeLoans.length,
    };
  }, [state.transactions, state.loans, currentMonth, previousMonth, urgentAlerts]);

  // 6-month Cash Flow series
  const monthlyChartData = useMemo(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      months.push(getMonthKey(addMonthsISO(today, -i)));
    }
    const map = new Map<string, { month: string; inflow: number; outflow: number; net: number }>();
    for (const m of months) {
      map.set(m, { month: formatMonthLabel(m), inflow: 0, outflow: 0, net: 0 });
    }
    for (const tx of state.transactions) {
      const m = getMonthKey(tx.date);
      const entry = map.get(m);
      if (!entry) continue;
      if (tx.type === "in") entry.inflow += tx.amount;
      else entry.outflow += tx.amount;
      entry.net = entry.inflow - entry.outflow;
    }
    return Array.from(map.values());
  }, [state.transactions, today]);

  // Outflow Breakdown by Category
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

  const handlePayAlert = (itemType: "bill" | "loan", refId: string) => {
    if (itemType === "bill") {
      const b = state.bills.find((x) => x.id === refId);
      if (b) onPayBill(b);
    } else {
      const l = state.loans.find((x) => x.id === refId);
      if (l) onPayLoan(l);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Mobile Quick Actions Strip */}
      <div className="grid grid-cols-4 gap-2 sm:hidden">
        {(
          [
            { tab: "income", label: "Income", icon: ArrowDownLeft, tone: "text-emerald-600 bg-emerald-500/10" },
            { tab: "expense", label: "Expense", icon: ArrowUpRight, tone: "text-rose-600 bg-rose-500/10" },
            { tab: "bill", label: "Bill", icon: Receipt, tone: "text-amber-600 bg-amber-500/10" },
            { tab: "loan", label: "Loan", icon: Landmark, tone: "text-blue-600 bg-blue-500/10" },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onOpenQuickAdd(item.tab)}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border bg-card py-2.5 px-1 text-xs font-medium shadow-xs active:scale-95 transition-transform"
            >
              <span className={`flex size-8 items-center justify-center rounded-full ${item.tone}`}>
                <Icon className="size-4" />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Urgent Due Dates Banner */}
      {urgentAlerts.length > 0 && (
        <Alert
          variant={kpis.overdueCount > 0 ? "destructive" : "default"}
          className={
            kpis.overdueCount > 0
              ? "border-destructive/40 bg-gradient-to-r from-destructive/10 via-destructive/5 to-transparent rounded-xl"
              : "border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent rounded-xl"
          }
        >
          <AlertTriangle className="size-4" />
          <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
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
          <AlertDescription className="text-xs sm:text-sm">
            Total upcoming obligations:{" "}
            <strong className="font-semibold tabular-nums">
              {formatCurrency(kpis.urgentTotal, currency)}
            </strong>
            . Next up: <span className="font-medium">{urgentAlerts[0].title}</span> (
            {formatShortDate(urgentAlerts[0].dueDate)}).
          </AlertDescription>
        </Alert>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="card-interactive relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 size-24 rounded-full bg-emerald-500/10 blur-2xl" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">This Month Inflow</CardDescription>
              <span className="rounded-lg bg-emerald-500/12 p-2 text-emerald-600 dark:text-emerald-400">
                <ArrowDownLeft className="size-4" />
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight tabular-nums">
              {formatCurrency(kpis.monthIn, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{state.incomes.length} income {state.incomes.length === 1 ? "entry" : "entries"}</span>
            {kpis.inDelta !== null && (
              <Badge
                variant="outline"
                className={`gap-0.5 px-1.5 py-0 text-[11px] tabular-nums ${
                  kpis.inDelta >= 0
                    ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/5"
                    : "text-rose-600 border-rose-500/30 bg-rose-500/5"
                }`}
              >
                {kpis.inDelta >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                {kpis.inDelta >= 0 ? "+" : ""}
                {kpis.inDelta}%
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card className="card-interactive relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 size-24 rounded-full bg-rose-500/10 blur-2xl" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">This Month Outflow</CardDescription>
              <span className="rounded-lg bg-rose-500/12 p-2 text-rose-600 dark:text-rose-400">
                <ArrowUpRight className="size-4" />
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight tabular-nums">
              {formatCurrency(kpis.monthOut, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">
              {formatCurrency(kpis.urgentTotal, currency)} due in {reminderDays}d
            </span>
            {kpis.outDelta !== null && (
              <Badge
                variant="outline"
                className={`gap-0.5 px-1.5 py-0 text-[11px] tabular-nums shrink-0 ${
                  kpis.outDelta <= 0
                    ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/5"
                    : "text-rose-600 border-rose-500/30 bg-rose-500/5"
                }`}
              >
                {kpis.outDelta >= 0 ? "+" : ""}
                {kpis.outDelta}%
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card className="card-interactive relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 size-24 rounded-full bg-primary/10 blur-2xl" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">Net Cash Flow</CardDescription>
              <span className="rounded-lg bg-primary/12 p-2 text-primary">
                <TrendingUp className="size-4" />
              </span>
            </div>
            <CardTitle
              className={`text-2xl font-bold tracking-tight tabular-nums ${
                kpis.netFlow >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {kpis.netFlow >= 0 ? "+" : ""}
              {formatCurrency(kpis.netFlow, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Savings Rate</span>
              <span className="font-semibold text-foreground tabular-nums">{kpis.savingsRate}%</span>
            </div>
            <Progress value={kpis.savingsRate} className="h-1.5" />
          </CardContent>
        </Card>

        <Card className="card-interactive relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 size-24 rounded-full bg-blue-500/10 blur-2xl" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="font-medium">Total Loan Debt</CardDescription>
              <span className="rounded-lg bg-blue-500/12 p-2 text-blue-600 dark:text-blue-400">
                <Landmark className="size-4" />
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight tabular-nums">
              {formatCurrency(kpis.totalDebt, currency)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{formatCurrency(kpis.monthlyLoanCommitment, currency)}/mo</span>
              <span className="font-semibold text-foreground tabular-nums">{kpis.debtPaidPct}% paid</span>
            </div>
            <Progress value={kpis.debtPaidPct} className="h-1.5" />
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4 card-interactive">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3">
            <div>
              <CardTitle className="text-base">6-Month Cash Flow</CardTitle>
              <CardDescription>
                {chartMode === "bars"
                  ? "Monthly inflows compared against bills, loans & expenses"
                  : "Monthly net surplus / deficit trend"}
              </CardDescription>
            </div>
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 self-start sm:self-auto">
              <Button
                type="button"
                size="xs"
                variant={chartMode === "bars" ? "secondary" : "ghost"}
                className="gap-1"
                onClick={() => setChartMode("bars")}
              >
                <BarChart3 className="size-3.5" />
                In / Out
              </Button>
              <Button
                type="button"
                size="xs"
                variant={chartMode === "net" ? "secondary" : "ghost"}
                className="gap-1"
                onClick={() => setChartMode("net")}
              >
                <LineChart className="size-3.5" />
                Net Trend
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ChartContainer config={cashFlowConfig} className="h-[250px] sm:h-[270px] w-full aspect-auto">
              {chartMode === "bars" ? (
                <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={52}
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
                  <Bar dataKey="inflow" fill="var(--color-inflow)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="outflow" fill="var(--color-outflow)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              ) : (
                <AreaChart data={monthlyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                  />
                  <ReferenceLine y={0} stroke="var(--border)" strokeDasharray="3 3" />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value) => (
                          <div className="flex items-center justify-between gap-4 w-full">
                            <span className="text-muted-foreground">Net Flow</span>
                            <span className="font-mono font-semibold tabular-nums">
                              {Number(value) >= 0 ? "+" : ""}
                              {formatCurrency(Number(value), currency)}
                            </span>
                          </div>
                        )}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="net"
                    stroke="var(--chart-1)"
                    strokeWidth={2.5}
                    fill="url(#netFill)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              )}
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 card-interactive">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Outflow Breakdown</CardTitle>
            <CardDescription>Spending share across top categories</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryBreakdown.items.length === 0 ? (
              <div className="flex h-[250px] flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                <p>No outflow data yet</p>
                <Button size="xs" variant="outline" onClick={() => onOpenQuickAdd("expense")}>
                  <Plus className="size-3.5" />
                  Log First Expense
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
                <div className="relative flex items-center justify-center shrink-0">
                  <ChartContainer config={pieConfig} className="h-[195px] w-[195px] aspect-square">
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
                        innerRadius={58}
                        outerRadius={86}
                        paddingAngle={3}
                        cornerRadius={4}
                      >
                        {categoryBreakdown.items.map((item, idx) => (
                          <Cell key={item.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Total Out
                    </span>
                    <span className="text-sm font-bold tabular-nums">
                      {formatCompactCurrency(categoryBreakdown.total, currency)}
                    </span>
                  </div>
                </div>

                <div className="flex-1 w-full space-y-3 text-xs">
                  {categoryBreakdown.items.map((item, idx) => {
                    const pct =
                      categoryBreakdown.total > 0
                        ? Math.round((item.value / categoryBreakdown.total) * 100)
                        : 0;
                    const color = PIE_COLORS[idx % PIE_COLORS.length];
                    return (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="size-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span className="truncate font-medium text-foreground">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="font-semibold">
                              {formatCompactCurrency(item.value, currency)}
                            </span>
                            <span className="text-muted-foreground w-8 text-right">{pct}%</span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full transition-all duration-500 ease-out"
                            style={{ width: `${pct}%`, backgroundColor: color }}
                          />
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
        <Card className="card-interactive">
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
          <CardContent className="space-y-2.5">
            {dueAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground gap-2">
                <CheckCircle2 className="size-6 text-emerald-500" />
                All bills and loans are caught up!
              </div>
            ) : (
              dueAlerts.slice(0, 5).map((alert) => {
                const borderAccent =
                  alert.urgency === "overdue"
                    ? "border-l-destructive"
                    : alert.urgency === "today"
                    ? "border-l-amber-500"
                    : alert.urgency === "soon"
                    ? "border-l-orange-500"
                    : "border-l-primary/40";
                return (
                  <div
                    key={alert.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border border-l-[3px] ${borderAccent} p-3 transition-colors hover:bg-muted/40`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {alert.itemType === "bill" ? (
                          <Receipt className="size-3.5 text-muted-foreground shrink-0" />
                        ) : (
                          <Landmark className="size-3.5 text-muted-foreground shrink-0" />
                        )}
                        <span className="font-medium text-sm truncate">{alert.title}</span>
                        {alert.autoPay && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">
                            Auto
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{formatShortDate(alert.dueDate)}</span>
                        <UrgencyBadge urgency={alert.urgency} daysUntilDue={alert.daysUntilDue} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-semibold text-sm tabular-nums">
                        {alert.amount > 0 ? (
                          formatCurrency(alert.amount, currency)
                        ) : (
                          <Badge variant="secondary" className="text-[11px] font-medium">
                            Variable
                          </Badge>
                        )}
                      </span>
                      <Button
                        size="xs"
                        variant="outline"
                        className="h-8 px-2.5"
                        onClick={() => handlePayAlert(alert.itemType, alert.refId)}
                      >
                        Pay
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="card-interactive">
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
                  className="flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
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
                      <div className="text-xs text-muted-foreground truncate">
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

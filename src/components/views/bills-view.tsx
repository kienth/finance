"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  Pencil,
  Plus,
  Repeat,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { UrgencyBadge } from "@/components/urgency-badge";
import { useFinance } from "@/context/finance-context";
import {
  daysBetweenISO,
  formatCompactCurrency,
  formatCurrency,
  formatShortDate,
  getDueUrgency,
  getMonthKey,
  monthlyEquivalent,
  todayISO,
} from "@/lib/format";
import type { BillItem } from "@/types/finance";

const BILL_COLORS = [
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-1)",
];

const billBarConfig = {
  total: {
    label: "Total",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

interface BillsViewProps {
  onAddBill: () => void;
  onAddExpense: () => void;
  onPayBill: (bill: BillItem) => void;
  onEditBill: (bill: BillItem) => void;
}

export function BillsView({ onAddBill, onAddExpense, onPayBill, onEditBill }: BillsViewProps) {
  const {
    state,
    billCategories,
    deleteBill,
    deleteTransaction,
    addBillCategory,
    deleteBillCategory,
    exportBillReportCSV,
  } = useFinance();
  const { currency, reminderDays } = state.settings;
  const [sectionTab, setSectionTab] = useState<"scheduled" | "urgent" | "paid">("scheduled");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const today = todayISO();
  const currentMonth = getMonthKey(today);

  // Paid expenses + paid bill transactions (excluding loan payments)
  const paidOutflows = useMemo(() => {
    return [...state.transactions]
      .filter((tx) => tx.type === "out" && tx.kind !== "loan_payment")
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.transactions]);

  const enrichedBills = useMemo(() => {
    return state.bills
      .map((bill) => {
        const daysUntilDue = daysBetweenISO(today, bill.dueDate);
        const urgency = getDueUrgency(daysUntilDue, reminderDays);
        return { bill, daysUntilDue, urgency };
      })
      .sort((a, b) => {
        if (a.bill.status !== b.bill.status) return a.bill.status === "unpaid" ? -1 : 1;
        return a.daysUntilDue - b.daysUntilDue;
      });
  }, [state.bills, today, reminderDays]);

  // Combined Category Report across Scheduled Unpaid Bills + Paid Expenses/Bills
  const categoryReport = useMemo(() => {
    const map = new Map<
      string,
      { category: string; count: number; unpaid: number; paid: number; total: number }
    >();
    let grandTotal = 0;

    for (const bill of state.bills) {
      if (bill.status !== "unpaid") continue;
      const cur = map.get(bill.category) ?? {
        category: bill.category,
        count: 0,
        unpaid: 0,
        paid: 0,
        total: 0,
      };
      cur.count += 1;
      cur.unpaid += bill.amount;
      cur.total += bill.amount;
      grandTotal += bill.amount;
      map.set(bill.category, cur);
    }

    for (const tx of paidOutflows) {
      const cat = tx.kind === "bill_payment" ? tx.title : tx.category;
      const cur = map.get(cat) ?? {
        category: cat,
        count: 0,
        unpaid: 0,
        paid: 0,
        total: 0,
      };
      cur.count += 1;
      cur.paid += tx.amount;
      cur.total += tx.amount;
      grandTotal += tx.amount;
      map.set(cat, cur);
    }

    const rows = Array.from(map.values())
      .map((row) => ({
        ...row,
        pct: grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return { rows, grandTotal };
  }, [state.bills, paidOutflows]);

  const scopedBills = useMemo(() => {
    return enrichedBills.filter(({ bill, urgency }) => {
      if (categoryFilter !== "all" && bill.category !== categoryFilter) return false;
      if (sectionTab === "urgent") {
        return (
          bill.status === "unpaid" &&
          (urgency === "overdue" || urgency === "today" || urgency === "soon")
        );
      }
      return bill.status === "unpaid";
    });
  }, [enrichedBills, categoryFilter, sectionTab]);

  const scopedPaidOutflows = useMemo(() => {
    if (categoryFilter === "all") return paidOutflows;
    return paidOutflows.filter((tx) => {
      const cat = tx.kind === "bill_payment" ? tx.title : tx.category;
      return cat === categoryFilter || tx.category === categoryFilter;
    });
  }, [paidOutflows, categoryFilter]);

  const stats = useMemo(() => {
    const unpaidBills = enrichedBills.filter(({ bill }) => {
      if (bill.status !== "unpaid") return false;
      if (categoryFilter !== "all" && bill.category !== categoryFilter) return false;
      return true;
    });
    const unpaidTotal = unpaidBills.reduce((s, x) => s + x.bill.amount, 0);
    const urgentCount = unpaidBills.filter(
      ({ urgency }) => urgency === "overdue" || urgency === "today" || urgency === "soon"
    ).length;
    const estMonthlyBills = unpaidBills.reduce(
      (s, x) => s + monthlyEquivalent(x.bill.amount, x.bill.frequency),
      0
    );
    const paidThisMonth = scopedPaidOutflows
      .filter((tx) => getMonthKey(tx.date) === currentMonth)
      .reduce((s, tx) => s + tx.amount, 0);

    return { unpaidTotal, urgentCount, estMonthlyBills, paidThisMonth };
  }, [enrichedBills, categoryFilter, scopedPaidOutflows, currentMonth]);

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryInput.trim()) return;
    if (addBillCategory(newCategoryInput)) {
      setNewCategoryInput("");
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Bills & Expenses</h2>
          <p className="text-sm text-muted-foreground">
            Track scheduled bills with due-date reminders alongside paid everyday expenses using one shared category list.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setManageCatsOpen(true)}>
            <Tag className="size-4" />
            Categories ({billCategories.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportBillReportCSV(
                scopedBills.map((x) => x.bill),
                categoryFilter === "all" ? sectionTab : categoryFilter.toLowerCase().replace(/\s+/g, "-")
              )
            }
          >
            <Download className="size-4" />
            Export
          </Button>
          <Button variant="outline" size="sm" onClick={onAddExpense}>
            <CheckCircle2 className="size-4 text-emerald-600" />
            Paid Expense
          </Button>
          <Button size="sm" onClick={onAddBill}>
            <Plus className="size-4" />
            Schedule Bill
          </Button>
        </div>
      </div>

      {/* Category Filter Pills */}
      {categoryReport.rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={categoryFilter === "all" ? "default" : "outline"}
            onClick={() => setCategoryFilter("all")}
          >
            All Categories
          </Button>
          {categoryReport.rows.map((row) => (
            <Button
              key={row.category}
              type="button"
              size="xs"
              variant={categoryFilter === row.category ? "default" : "outline"}
              onClick={() =>
                setCategoryFilter((cur) => (cur === row.category ? "all" : row.category))
              }
            >
              {row.category} ({row.count})
            </Button>
          ))}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              Paid This Month
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatCurrency(stats.paidThisMonth, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CalendarClock className="size-3.5 text-amber-600" />
              Unpaid Scheduled
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatCurrency(stats.unpaidTotal, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <AlertCircle className="size-3.5 text-destructive" />
              Due Soon
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums text-destructive">
              {stats.urgentCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Monthly Bills Avg</CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatCurrency(stats.estMonthlyBills, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Combined Bills & Expenses Report by Category */}
      {categoryReport.rows.length > 0 && (
        <Card className="card-interactive">
          <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="size-4 text-primary" />
                Bills & Expenses Report by Category
              </CardTitle>
              <CardDescription>
                Tap any category to filter below · Combined Total:{" "}
                <strong className="text-foreground tabular-nums">
                  {formatCurrency(categoryReport.grandTotal, currency)}
                </strong>
              </CardDescription>
            </div>
            {categoryFilter !== "all" && (
              <Button variant="ghost" size="xs" onClick={() => setCategoryFilter("all")}>
                Clear filter ({categoryFilter})
                <X className="size-3" />
              </Button>
            )}
          </CardHeader>

          <CardContent className="space-y-5">
            <ChartContainer
              config={billBarConfig}
              className="h-[200px] sm:h-[225px] w-full aspect-auto"
            >
              <BarChart
                data={categoryReport.rows.slice(0, 8)}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="category" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value) => (
                        <div className="flex items-center justify-between gap-4 w-full">
                          <span className="text-muted-foreground">Category Total</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatCurrency(Number(value), currency)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {categoryReport.rows.slice(0, 8).map((row, idx) => (
                    <Cell
                      key={row.category}
                      fill={BILL_COLORS[idx % BILL_COLORS.length]}
                      opacity={categoryFilter === "all" || categoryFilter === row.category ? 1 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>

            {/* Mobile Category Breakdown */}
            <div className="space-y-2.5 md:hidden">
              {categoryReport.rows.map((row, idx) => {
                const color = BILL_COLORS[idx % BILL_COLORS.length];
                const active = categoryFilter === row.category;
                return (
                  <button
                    key={row.category}
                    type="button"
                    onClick={() =>
                      setCategoryFilter((cur) => (cur === row.category ? "all" : row.category))
                    }
                    className={`w-full text-left rounded-xl border p-3 space-y-2 transition-colors ${
                      active ? "border-primary bg-primary/5" : "bg-card hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        <span className="font-semibold text-sm truncate">{row.category}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {row.count}
                        </Badge>
                      </div>
                      <span className="font-bold text-sm tabular-nums">
                        {formatCurrency(row.total, currency)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(row.pct, 2)}%`, backgroundColor: color }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>Paid: {formatCurrency(row.paid, currency)}</span>
                      <span>Unpaid: {formatCurrency(row.unpaid, currency)}</span>
                      <span className="font-semibold text-foreground">{row.pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop Category Breakdown */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Entries</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Unpaid Bills</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-40">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryReport.rows.map((row, idx) => {
                    const color = BILL_COLORS[idx % BILL_COLORS.length];
                    const active = categoryFilter === row.category;
                    return (
                      <TableRow
                        key={row.category}
                        onClick={() =>
                          setCategoryFilter((cur) => (cur === row.category ? "all" : row.category))
                        }
                        className={`cursor-pointer ${active ? "bg-primary/5" : ""}`}
                      >
                        <TableCell className="font-medium">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="size-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            {row.category}
                          </span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {row.count}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatCurrency(row.paid, currency)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-rose-600 dark:text-rose-400 font-medium">
                          {formatCurrency(row.unpaid, currency)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-bold">
                          {formatCurrency(row.total, currency)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{ width: `${Math.max(row.pct, 3)}%`, backgroundColor: color }}
                              />
                            </div>
                            <span className="w-9 text-right text-xs font-semibold tabular-nums">
                              {row.pct}%
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Unified Schedule & Paid Expenses Card */}
      <Card>
        <CardHeader className="pb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              {sectionTab === "paid"
                ? `Paid Expenses & Bills (${scopedPaidOutflows.length})`
                : sectionTab === "urgent"
                ? `Due Soon Bills (${scopedBills.length})`
                : `Scheduled Bills (${scopedBills.length})`}
            </CardTitle>
            <CardDescription>
              {sectionTab === "paid"
                ? "Completed expenses and paid bills recorded in your cash flow."
                : 'Clicking "Pay Bill" logs the payment to Paid History and advances recurring due dates.'}
            </CardDescription>
          </div>
          <Tabs
            value={sectionTab}
            onValueChange={(v) => setSectionTab(v as typeof sectionTab)}
            className="w-full sm:w-auto"
          >
            <TabsList className="grid grid-cols-3 w-full sm:inline-flex sm:w-auto">
              <TabsTrigger value="scheduled">Scheduled</TabsTrigger>
              <TabsTrigger value="urgent">Due Soon</TabsTrigger>
              <TabsTrigger value="paid">Paid History</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent>
          {sectionTab === "paid" ? (
            scopedPaidOutflows.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No paid expenses or bill payments yet.
              </div>
            ) : (
              <>
                {/* Mobile Paid Cards */}
                <div className="space-y-2.5 md:hidden">
                  {scopedPaidOutflows.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-start justify-between gap-3 rounded-xl border bg-card p-3.5"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400">
                          <ArrowUpRight className="size-4" />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-sm truncate">{tx.title}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {formatShortDate(tx.date)}
                            {tx.notes ? ` · ${tx.notes}` : ""}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="font-bold text-sm text-rose-600 dark:text-rose-400 tabular-nums">
                          -{formatCurrency(tx.amount, currency)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => deleteTransaction(tx.id)}
                          aria-label="Delete expense"
                        >
                          <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Paid Table */}
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date Paid</TableHead>
                        <TableHead>Category / Bill</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scopedPaidOutflows.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatShortDate(tx.date)}
                          </TableCell>
                          <TableCell className="font-medium">{tx.title}</TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                            {tx.notes || "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap tabular-nums">
                            -{formatCurrency(tx.amount, currency)}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => deleteTransaction(tx.id)}
                              aria-label="Delete expense"
                            >
                              <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )
          ) : scopedBills.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No scheduled bills match this filter.
            </div>
          ) : (
            <>
              {/* Mobile Scheduled Bill Cards */}
              <div className="space-y-3 md:hidden">
                {scopedBills.map(({ bill, daysUntilDue, urgency }) => {
                  const borderAccent =
                    urgency === "overdue"
                      ? "border-l-destructive"
                      : urgency === "today"
                      ? "border-l-amber-500"
                      : urgency === "soon"
                      ? "border-l-orange-500"
                      : "border-l-primary/40";
                  return (
                    <div
                      key={bill.id}
                      className={`rounded-xl border border-l-[3px] ${borderAccent} bg-card p-3.5 space-y-3`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold text-sm">
                            <span className="truncate">{bill.category}</span>
                            {bill.autoPay && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">
                                Auto
                              </Badge>
                            )}
                          </div>
                          {bill.notes && (
                            <div className="text-xs text-muted-foreground truncate">
                              {bill.notes}
                            </div>
                          )}
                        </div>
                        <span className="font-bold text-sm tabular-nums shrink-0">
                          {bill.amount > 0 ? (
                            formatCurrency(bill.amount, currency)
                          ) : (
                            <Badge variant="secondary" className="text-[11px] font-medium">
                              Variable
                            </Badge>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <UrgencyBadge urgency={urgency} daysUntilDue={daysUntilDue} />
                        <span className="text-muted-foreground tabular-nums">
                          Due {formatShortDate(bill.dueDate)} · <span className="capitalize">{bill.frequency}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t">
                        <Button size="xs" className="mr-auto h-8 px-3" onClick={() => onPayBill(bill)}>
                          <CreditCard className="size-3.5" />
                          Pay Bill
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-xs"
                          className="size-8"
                          onClick={() => onEditBill(bill)}
                          aria-label="Edit bill"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="size-8"
                          onClick={() => deleteBill(bill.id)}
                          aria-label="Delete bill"
                        >
                          <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Scheduled Bills Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Cycle</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {scopedBills.map(({ bill, daysUntilDue, urgency }) => (
                      <TableRow key={bill.id}>
                        <TableCell>
                          <div className="flex items-center gap-2 font-medium">
                            <span>{bill.category}</span>
                            {bill.autoPay && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                Auto
                              </Badge>
                            )}
                          </div>
                          {bill.notes && (
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {bill.notes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatShortDate(bill.dueDate)}
                        </TableCell>
                        <TableCell>
                          <UrgencyBadge urgency={urgency} daysUntilDue={daysUntilDue} />
                        </TableCell>
                        <TableCell className="capitalize text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            {bill.frequency !== "once" && <Repeat className="size-3" />}
                            {bill.frequency}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {bill.amount > 0 ? (
                            formatCurrency(bill.amount, currency)
                          ) : (
                            <Badge variant="secondary" className="text-xs font-medium">
                              Variable
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button size="xs" onClick={() => onPayBill(bill)}>
                              <CreditCard className="size-3" />
                              Pay Bill
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => onEditBill(bill)}
                              aria-label="Edit bill"
                            >
                              <Pencil className="size-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => deleteBill(bill.id)}
                              aria-label="Delete bill"
                            >
                              <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Manage Shared Bills & Expenses Categories Modal */}
      <ResponsiveModal
        open={manageCatsOpen}
        onOpenChange={setManageCatsOpen}
        title="Manage Expense & Bill Categories"
        description="Shared across both Paid Expenses and Scheduled Bills, and saved directly in your Google Sheet Categories tab."
        className="sm:max-w-md"
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCustomCategory} className="flex gap-2">
            <Input
              className="h-10 sm:h-9"
              placeholder="e.g. Meralco, PLDT, Groceries, Grab..."
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
            />
            <Button type="submit" className="h-10 sm:h-9 shrink-0">
              <Plus className="size-4" />
              Add
            </Button>
          </form>

          <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto py-1">
            {billCategories.map((cat) => (
              <Badge
                key={cat}
                variant="secondary"
                className="gap-1.5 py-1.5 pl-3 pr-1.5 text-xs font-medium"
              >
                <span>{cat}</span>
                {billCategories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteBillCategory(cat)}
                    className="rounded-full p-0.5 hover:bg-destructive/15 hover:text-destructive transition-colors"
                    aria-label={`Remove ${cat}`}
                  >
                    <X className="size-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>

          <div className="flex justify-end pt-2 border-t">
            <Button type="button" variant="outline" onClick={() => setManageCatsOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </ResponsiveModal>
    </div>
  );
}

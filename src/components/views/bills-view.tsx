"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  Pencil,
  Plus,
  Repeat,
  Tag,
  Trash2,
  X,
  Zap,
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
    label: "Total Bills",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

interface BillsViewProps {
  onAddBill: () => void;
  onPayBill: (bill: BillItem) => void;
  onEditBill: (bill: BillItem) => void;
}

export function BillsView({ onAddBill, onPayBill, onEditBill }: BillsViewProps) {
  const {
    state,
    billCategories,
    deleteBill,
    addBillCategory,
    deleteBillCategory,
    exportBillReportCSV,
  } = useFinance();
  const { currency, reminderDays } = state.settings;
  const [filter, setFilter] = useState<"all" | "unpaid" | "urgent" | "paid">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const today = todayISO();

  const enriched = useMemo(() => {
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

  // Per-Category Bills Report
  const categoryReport = useMemo(() => {
    const map = new Map<
      string,
      { category: string; count: number; unpaid: number; monthly: number; total: number }
    >();
    let grandTotal = 0;

    for (const bill of state.bills) {
      const cur = map.get(bill.category) ?? {
        category: bill.category,
        count: 0,
        unpaid: 0,
        monthly: 0,
        total: 0,
      };
      cur.count += 1;
      if (bill.status === "unpaid") cur.unpaid += bill.amount;
      cur.monthly += monthlyEquivalent(bill.amount, bill.frequency);
      cur.total += bill.amount;
      grandTotal += bill.amount;
      map.set(bill.category, cur);
    }

    const rows = Array.from(map.values())
      .map((row) => ({
        ...row,
        pct: grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return { rows, grandTotal };
  }, [state.bills]);

  const categoryScoped = useMemo(() => {
    if (categoryFilter === "all") return enriched;
    return enriched.filter(({ bill }) => bill.category === categoryFilter);
  }, [enriched, categoryFilter]);

  const filtered = useMemo(() => {
    return categoryScoped.filter(({ bill, urgency }) => {
      if (filter === "unpaid") return bill.status === "unpaid";
      if (filter === "paid") return bill.status === "paid";
      if (filter === "urgent") {
        return bill.status === "unpaid" && (urgency === "overdue" || urgency === "today" || urgency === "soon");
      }
      return true;
    });
  }, [categoryScoped, filter]);

  const stats = useMemo(() => {
    const bills = categoryScoped.map((x) => x.bill);
    const unpaid = bills.filter((b) => b.status === "unpaid");
    const unpaidTotal = unpaid.reduce((s, b) => s + b.amount, 0);
    const urgentCount = categoryScoped.filter(
      ({ bill, urgency }) =>
        bill.status === "unpaid" && (urgency === "overdue" || urgency === "today" || urgency === "soon")
    ).length;
    const estMonthly = bills.reduce(
      (s, b) => s + monthlyEquivalent(b.amount, b.frequency),
      0
    );
    const autoPayCount = bills.filter((b) => b.autoPay).length;
    return { unpaidTotal, urgentCount, estMonthly, autoPayCount, count: bills.length };
  }, [categoryScoped]);

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryInput.trim()) return;
    if (addBillCategory(newCategoryInput)) {
      setNewCategoryInput("");
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Bills & Category Report</h2>
          <p className="text-sm text-muted-foreground">
            Select bill categories without typing, track due dates, and inspect spending per category.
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
                filtered.map((x) => x.bill),
                categoryFilter === "all" ? filter : categoryFilter.toLowerCase().replace(/\s+/g, "-")
              )
            }
          >
            <Download className="size-4" />
            Export Report
          </Button>
          <Button size="sm" onClick={onAddBill}>
            <Plus className="size-4" />
            Add Bill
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
            All Categories ({state.bills.length})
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
            <CardDescription>
              Unpaid {categoryFilter !== "all" ? `(${categoryFilter})` : "Total"}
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
            <CardDescription>Monthly Avg</CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatCurrency(stats.estMonthly, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Zap className="size-3.5 text-emerald-600" />
              Auto-Pay
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {stats.autoPayCount} / {stats.count}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Bills Report by Category */}
      {categoryReport.rows.length > 0 && (
        <Card className="card-interactive">
          <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="size-4 text-primary" />
                Bills Report by Category
              </CardTitle>
              <CardDescription>
                Tap any category to filter the bill schedule below · Scheduled Total:{" "}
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
                data={categoryReport.rows}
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
                  {categoryReport.rows.map((row, idx) => (
                    <Cell
                      key={row.category}
                      fill={BILL_COLORS[idx % BILL_COLORS.length]}
                      opacity={categoryFilter === "all" || categoryFilter === row.category ? 1 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>

            {/* Mobile Category Breakdown Cards */}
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
                      <span>Unpaid: {formatCurrency(row.unpaid, currency)}</span>
                      <span>Monthly: {formatCurrency(row.monthly, currency)}</span>
                      <span className="font-semibold text-foreground">{row.pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop Category Breakdown Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Bills</TableHead>
                    <TableHead className="text-right">Unpaid</TableHead>
                    <TableHead className="text-right">Monthly Avg</TableHead>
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
                        <TableCell className="text-right tabular-nums text-rose-600 dark:text-rose-400 font-medium">
                          {formatCurrency(row.unpaid, currency)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatCurrency(row.monthly, currency)}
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

      {/* Bill Schedule */}
      <Card>
        <CardHeader className="pb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              {categoryFilter === "all"
                ? `Bill Schedule (${filtered.length})`
                : `${categoryFilter} Bills (${filtered.length})`}
            </CardTitle>
            <CardDescription>
              Clicking &ldquo;Pay Bill&rdquo; records an outflow and advances recurring bills to the next cycle.
            </CardDescription>
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)} className="w-full sm:w-auto">
            <TabsList className="grid grid-cols-4 w-full sm:inline-flex sm:w-auto">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="unpaid">Unpaid</TabsTrigger>
              <TabsTrigger value="urgent">Due Soon</TabsTrigger>
              <TabsTrigger value="paid">Paid</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No bills found for this filter.
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="space-y-3 md:hidden">
                {filtered.map(({ bill, daysUntilDue, urgency }) => {
                  const borderAccent =
                    bill.status === "paid"
                      ? "border-l-emerald-500"
                      : urgency === "overdue"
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
                            <span className="truncate">{bill.name}</span>
                            {bill.autoPay && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">
                                Auto
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {bill.provider} · {bill.category}
                          </div>
                        </div>
                        <span className="font-bold text-sm tabular-nums shrink-0">
                          {formatCurrency(bill.amount, currency)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        {bill.status === "paid" ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                            <CheckCircle2 className="size-3 mr-1" />
                            Paid
                          </Badge>
                        ) : (
                          <UrgencyBadge urgency={urgency} daysUntilDue={daysUntilDue} />
                        )}
                        <span className="text-muted-foreground tabular-nums">
                          Due {formatShortDate(bill.dueDate)} · <span className="capitalize">{bill.frequency}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t">
                        {bill.status === "unpaid" && (
                          <Button size="xs" className="mr-auto h-8 px-3" onClick={() => onPayBill(bill)}>
                            <CreditCard className="size-3.5" />
                            Pay Bill
                          </Button>
                        )}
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

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill & Provider</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Cycle</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(({ bill, daysUntilDue, urgency }) => (
                      <TableRow key={bill.id}>
                        <TableCell>
                          <div className="flex items-center gap-2 font-medium">
                            <span>{bill.name}</span>
                            {bill.autoPay && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                Auto
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {bill.provider} · {bill.account}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{bill.category}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatShortDate(bill.dueDate)}
                        </TableCell>
                        <TableCell>
                          {bill.status === "paid" ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                              <CheckCircle2 className="size-3 mr-1" />
                              Paid
                            </Badge>
                          ) : (
                            <UrgencyBadge urgency={urgency} daysUntilDue={daysUntilDue} />
                          )}
                        </TableCell>
                        <TableCell className="capitalize text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            {bill.frequency !== "once" && <Repeat className="size-3" />}
                            {bill.frequency}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {formatCurrency(bill.amount, currency)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {bill.status === "unpaid" && (
                              <Button size="xs" onClick={() => onPayBill(bill)}>
                                <CreditCard className="size-3" />
                                Pay Bill
                              </Button>
                            )}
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

      {/* Manage Bill Categories Modal */}
      <ResponsiveModal
        open={manageCatsOpen}
        onOpenChange={setManageCatsOpen}
        title="Manage Bill Categories"
        description="Add your own recurring billers or categories (e.g. Meralco, PLDT Fiber, Condo Dues) so you can select them without typing."
        className="sm:max-w-md"
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCustomCategory} className="flex gap-2">
            <Input
              className="h-10 sm:h-9"
              placeholder="New bill category name..."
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

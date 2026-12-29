"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Pencil,
  Plus,
  Repeat,
  Tag,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { useFinance } from "@/context/finance-context";
import {
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
  monthlyEquivalent,
} from "@/lib/format";
import type { IncomeItem } from "@/types/finance";

const MIX_COLORS = [
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-2)",
];

const categoryBarConfig = {
  total: {
    label: "Total Income",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

interface IncomesViewProps {
  onAddIncome: () => void;
  onEditIncome: (income: IncomeItem) => void;
}

export function IncomesView({ onAddIncome, onEditIncome }: IncomesViewProps) {
  const {
    state,
    incomeCategories,
    markIncomeReceived,
    deleteIncome,
    addIncomeCategory,
    deleteIncomeCategory,
    exportIncomeReportCSV,
  } = useFinance();
  const { currency } = state.settings;

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const inc of state.incomes) {
      if (inc.receivedDate) set.add(getMonthKey(inc.receivedDate));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.incomes]);

  // Month-filtered incomes (used for the Category Report breakdown)
  const monthFilteredIncomes = useMemo(() => {
    if (monthFilter === "all") return state.incomes;
    return state.incomes.filter((i) => getMonthKey(i.receivedDate) === monthFilter);
  }, [state.incomes, monthFilter]);

  // Category + Month filtered incomes (used for KPIs, CSV export, and list)
  const filteredIncomes = useMemo(() => {
    return monthFilteredIncomes
      .filter((i) => (categoryFilter === "all" ? true : i.category === categoryFilter))
      .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate));
  }, [monthFilteredIncomes, categoryFilter]);

  // Per-Category Income Report
  const categoryReport = useMemo(() => {
    const map = new Map<
      string,
      { category: string; count: number; received: number; expected: number; total: number }
    >();
    let grandTotal = 0;

    for (const inc of monthFilteredIncomes) {
      const cur = map.get(inc.category) ?? {
        category: inc.category,
        count: 0,
        received: 0,
        expected: 0,
        total: 0,
      };
      cur.count += 1;
      if (inc.status === "received") cur.received += inc.amount;
      else cur.expected += inc.amount;
      cur.total += inc.amount;
      grandTotal += inc.amount;
      map.set(inc.category, cur);
    }

    const rows = Array.from(map.values())
      .map((row) => ({
        ...row,
        pct: grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return { rows, grandTotal };
  }, [monthFilteredIncomes]);

  const stats = useMemo(() => {
    const received = filteredIncomes
      .filter((i) => i.status === "received")
      .reduce((s, i) => s + i.amount, 0);
    const expected = filteredIncomes
      .filter((i) => i.status === "expected")
      .reduce((s, i) => s + i.amount, 0);
    const estMonthly = filteredIncomes.reduce(
      (s, i) => s + monthlyEquivalent(i.amount, i.frequency),
      0
    );
    return { received, expected, estMonthly };
  }, [filteredIncomes]);

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryInput.trim()) return;
    if (addIncomeCategory(newCategoryInput)) {
      setNewCategoryInput("");
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Income Streams & Category Report</h2>
          <p className="text-sm text-muted-foreground">
            Select categories without typing, compare earnings per category, and export reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setManageCatsOpen(true)}>
            <Tag className="size-4" />
            Categories ({incomeCategories.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportIncomeReportCSV(
                filteredIncomes,
                categoryFilter === "all" ? monthFilter : categoryFilter.toLowerCase().replace(/\s+/g, "-")
              )
            }
          >
            <Download className="size-4" />
            Export Report
          </Button>
          <Button size="sm" onClick={onAddIncome}>
            <Plus className="size-4" />
            Add Income
          </Button>
        </div>
      </div>

      {/* Category Filter Pills + Month Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={categoryFilter === "all" ? "default" : "outline"}
            onClick={() => setCategoryFilter("all")}
          >
            All Categories ({monthFilteredIncomes.length})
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

        <Select value={monthFilter} onValueChange={(v) => v && setMonthFilter(v)}>
          <SelectTrigger className="w-full sm:w-[155px] h-9">
            <SelectValue placeholder="All Time" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            {availableMonths.map((m) => (
              <SelectItem key={m} value={m}>
                {formatMonthLabel(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              Received {categoryFilter !== "all" ? `(${categoryFilter})` : ""}
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatCurrency(stats.received, currency)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="size-4 text-amber-600 dark:text-amber-400" />
              Expected / Pending
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {formatCurrency(stats.expected, currency)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <TrendingUp className="size-4 text-primary" />
              Est. Monthly Recurring
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {formatCurrency(stats.estMonthly, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Income Report by Category (Bar Chart + Breakdown Table/Cards) */}
      {categoryReport.rows.length > 0 && (
        <Card className="card-interactive">
          <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="size-4 text-primary" />
                Income Report by Category
              </CardTitle>
              <CardDescription>
                Tap any category row to filter entries below · Total:{" "}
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
            {/* Bar Chart by Category */}
            <ChartContainer
              config={categoryBarConfig}
              className="h-[210px] sm:h-[230px] w-full aspect-auto"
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
                      fill={MIX_COLORS[idx % MIX_COLORS.length]}
                      opacity={categoryFilter === "all" || categoryFilter === row.category ? 1 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>

            {/* Per-Category Summary Breakdown (Mobile Cards + Desktop Table) */}
            <div className="space-y-2.5 md:hidden">
              {categoryReport.rows.map((row, idx) => {
                const color = MIX_COLORS[idx % MIX_COLORS.length];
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
                      <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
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
                      <span>Received: {formatCurrency(row.received, currency)}</span>
                      <span>Expected: {formatCurrency(row.expected, currency)}</span>
                      <span className="font-semibold text-foreground">{row.pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Entries</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Expected</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-40">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryReport.rows.map((row, idx) => {
                    const color = MIX_COLORS[idx % MIX_COLORS.length];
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
                        <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                          {formatCurrency(row.received, currency)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatCurrency(row.expected, currency)}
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

      {/* Detailed Income Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {categoryFilter === "all"
              ? `All Income Entries (${filteredIncomes.length})`
              : `${categoryFilter} Entries (${filteredIncomes.length})`}
          </CardTitle>
          <CardDescription>
            Mark expected income as received to automatically log it into your In/Out cash flow ledger.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredIncomes.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No incomes match this filter. Click &ldquo;Add Income&rdquo; to record one.
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="space-y-3 md:hidden">
                {filteredIncomes.map((inc) => (
                  <div
                    key={inc.id}
                    className="rounded-xl border border-l-[3px] border-l-emerald-500 bg-card p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{inc.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {inc.source} · {inc.account}
                        </div>
                      </div>
                      <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                        +{formatCurrency(inc.amount, currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge variant="outline">{inc.category}</Badge>
                      {inc.status === "received" ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                          Received
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25">
                          Expected
                        </Badge>
                      )}
                      <span className="text-muted-foreground capitalize ml-auto tabular-nums">
                        {inc.frequency} · {formatShortDate(inc.receivedDate)}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t">
                      {inc.status === "expected" && (
                        <Button
                          size="xs"
                          className="mr-auto h-8"
                          onClick={() => markIncomeReceived(inc.id)}
                        >
                          Mark Received
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="icon-xs"
                        className="size-8"
                        onClick={() => onEditIncome(inc)}
                        aria-label="Edit income"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="size-8"
                        onClick={() => deleteIncome(inc.id)}
                        aria-label="Delete income"
                      >
                        <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name & Source</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Cadence</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIncomes.map((inc) => (
                      <TableRow key={inc.id}>
                        <TableCell>
                          <div className="font-medium">{inc.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {inc.source} · {inc.account}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{inc.category}</Badge>
                        </TableCell>
                        <TableCell className="capitalize text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            {inc.frequency !== "once" && <Repeat className="size-3" />}
                            {inc.frequency}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                          {formatShortDate(inc.receivedDate)}
                        </TableCell>
                        <TableCell>
                          {inc.status === "received" ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                              Received
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25">
                              Expected
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                          +{formatCurrency(inc.amount, currency)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {inc.status === "expected" && (
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => markIncomeReceived(inc.id)}
                              >
                                Mark Received
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => onEditIncome(inc)}
                              aria-label="Edit income"
                            >
                              <Pencil className="size-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => deleteIncome(inc.id)}
                              aria-label="Delete income"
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

      {/* Manage Income Categories Modal */}
      <ResponsiveModal
        open={manageCatsOpen}
        onOpenChange={setManageCatsOpen}
        title="Manage Income Categories"
        description="Add your own income sources (e.g. Main Job, Online Shop, Rental Unit) so you can select them without typing."
        className="sm:max-w-md"
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCustomCategory} className="flex gap-2">
            <Input
              className="h-10 sm:h-9"
              placeholder="New income category name..."
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
            />
            <Button type="submit" className="h-10 sm:h-9 shrink-0">
              <Plus className="size-4" />
              Add
            </Button>
          </form>

          <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto py-1">
            {incomeCategories.map((cat) => (
              <Badge
                key={cat}
                variant="secondary"
                className="gap-1.5 py-1.5 pl-3 pr-1.5 text-xs font-medium"
              >
                <span>{cat}</span>
                {incomeCategories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteIncomeCategory(cat)}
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

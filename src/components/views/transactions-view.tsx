"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { useFinance } from "@/context/finance-context";
import { formatCurrency, formatMonthLabel, formatShortDate, getMonthKey } from "@/lib/format";
import type { QuickAddTab } from "@/components/modals/quick-add-dialog";

interface TransactionsViewProps {
  onOpenQuickAdd: (tab: QuickAddTab) => void;
}

export function TransactionsView({ onOpenQuickAdd }: TransactionsViewProps) {
  const { state, deleteTransaction, exportTransactionsCSV } = useFinance();
  const { currency } = state.settings;

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "in" | "out">("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of state.transactions) {
      if (tx.date) set.add(getMonthKey(tx.date));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.transactions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.transactions]
      .filter((tx) => {
        if (typeFilter !== "all" && tx.type !== typeFilter) return false;
        if (kindFilter !== "all" && tx.kind !== kindFilter) return false;
        if (monthFilter !== "all" && getMonthKey(tx.date) !== monthFilter) return false;
        if (q) {
          const hay = `${tx.title} ${tx.category} ${tx.account} ${tx.notes ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.transactions, query, typeFilter, kindFilter, monthFilter]);

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of filtered) {
      if (tx.type === "in") totalIn += tx.amount;
      else totalOut += tx.amount;
    }
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [filtered]);

  const kindLabel = (kind: string) => {
    switch (kind) {
      case "income":
        return "Income";
      case "expense":
        return "Expense";
      case "bill_payment":
        return "Bill Payment";
      case "loan_payment":
        return "Loan Payment";
      default:
        return kind;
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Cash Flow Ledger (In / Out)</h2>
          <p className="text-sm text-muted-foreground">
            Every income deposit, daily expense, bill payment, and loan installment in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportTransactionsCSV}>
            <Download className="size-4" />
            Export CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => onOpenQuickAdd("income")}>
            <ArrowDownLeft className="size-4 text-emerald-600" />
            Inflow
          </Button>
          <Button size="sm" onClick={() => onOpenQuickAdd("expense")}>
            <Plus className="size-4" />
            Outflow
          </Button>
        </div>
      </div>

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <ArrowDownLeft className="size-4 text-emerald-600 dark:text-emerald-400" />
              Total Money In
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatCurrency(totals.totalIn, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <ArrowUpRight className="size-4 text-rose-600 dark:text-rose-400" />
              Total Money Out
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {formatCurrency(totals.totalOut, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="size-4 text-primary" />
              Net Cash Flow ({filtered.length} entries)
            </CardDescription>
            <CardTitle
              className={`text-2xl font-bold tabular-nums ${
                totals.net >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {totals.net >= 0 ? "+" : ""}
              {formatCurrency(totals.net, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters + Mobile Card List / Desktop Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search description, category, account, or notes..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-8 h-10 sm:h-9"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              <Select
                value={typeFilter}
                onValueChange={(v) => v && setTypeFilter(v as "all" | "in" | "out")}
              >
                <SelectTrigger className="w-full sm:w-[130px] h-10 sm:h-9">
                  <SelectValue placeholder="Direction" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All In/Out</SelectItem>
                  <SelectItem value="in">Money In</SelectItem>
                  <SelectItem value="out">Money Out</SelectItem>
                </SelectContent>
              </Select>

              <Select value={kindFilter} onValueChange={(v) => v && setKindFilter(v)}>
                <SelectTrigger className="w-full sm:w-[145px] h-10 sm:h-9">
                  <SelectValue placeholder="Entry Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="bill_payment">Bill Payment</SelectItem>
                  <SelectItem value="loan_payment">Loan Payment</SelectItem>
                </SelectContent>
              </Select>

              <Select value={monthFilter} onValueChange={(v) => v && setMonthFilter(v)}>
                <SelectTrigger className="w-full sm:w-[140px] h-10 sm:h-9">
                  <SelectValue placeholder="All Months" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Months</SelectItem>
                  {availableMonths.map((m) => (
                    <SelectItem key={m} value={m}>
                      {formatMonthLabel(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No transactions match your current filters.
            </div>
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="space-y-2.5 md:hidden">
                {filtered.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-start justify-between gap-3 rounded-xl border bg-card p-3.5 transition-colors active:bg-muted/40"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${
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
                      <div className="min-w-0 space-y-1">
                        <div className="font-medium text-sm leading-tight truncate">{tx.title}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            {tx.category}
                          </Badge>
                          <span>{tx.account}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatShortDate(tx.date)}</span>
                        </div>
                        {tx.notes && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{tx.notes}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span
                        className={`font-bold text-sm whitespace-nowrap tabular-nums ${
                          tx.type === "in"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {tx.type === "in" ? "+" : "-"}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => deleteTransaction(tx.id)}
                        aria-label="Delete transaction"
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
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Account</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatShortDate(tx.date)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{tx.title}</div>
                          {tx.notes && (
                            <div className="text-xs text-muted-foreground line-clamp-1">{tx.notes}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{tx.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={tx.type === "in" ? "secondary" : "outline"}
                            className={
                              tx.type === "in"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                                : ""
                            }
                          >
                            {kindLabel(tx.kind)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{tx.account}</TableCell>
                        <TableCell
                          className={`text-right font-semibold whitespace-nowrap tabular-nums ${
                            tx.type === "in"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {tx.type === "in" ? "+" : "-"}
                          {formatCurrency(tx.amount, currency)}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => deleteTransaction(tx.id)}
                            aria-label="Delete transaction"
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import React, { useMemo } from "react";
import {
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFinance } from "@/context/finance-context";
import { formatCurrency, formatShortDate, monthlyEquivalent } from "@/lib/format";
import type { IncomeItem } from "@/types/finance";

const MIX_COLORS = [
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-2)",
];

interface IncomesViewProps {
  onAddIncome: () => void;
  onEditIncome: (income: IncomeItem) => void;
}

export function IncomesView({ onAddIncome, onEditIncome }: IncomesViewProps) {
  const { state, markIncomeReceived, deleteIncome } = useFinance();
  const { currency } = state.settings;

  const stats = useMemo(() => {
    const received = state.incomes
      .filter((i) => i.status === "received")
      .reduce((s, i) => s + i.amount, 0);
    const expected = state.incomes
      .filter((i) => i.status === "expected")
      .reduce((s, i) => s + i.amount, 0);
    const estMonthly = state.incomes.reduce(
      (s, i) => s + monthlyEquivalent(i.amount, i.frequency),
      0
    );

    const byCat = new Map<string, number>();
    for (const inc of state.incomes) {
      byCat.set(inc.category, (byCat.get(inc.category) ?? 0) + inc.amount);
    }
    const total = Array.from(byCat.values()).reduce((s, v) => s + v, 0);
    const mix = Array.from(byCat.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { received, expected, estMonthly, mix };
  }, [state.incomes]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Income Streams</h2>
          <p className="text-sm text-muted-foreground">
            Track salaries, freelance retainers, dividends, and incoming deposits.
          </p>
        </div>
        <Button size="sm" onClick={onAddIncome}>
          <Plus className="size-4" />
          Add Income
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              Received Incomes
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

      {/* Income Mix Visual Composition Bar */}
      {stats.mix.length > 0 && (
        <Card className="card-interactive">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Income Source Composition</CardTitle>
            <CardDescription className="text-xs">
              Share of total tracked income across categories
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted gap-0.5">
              {stats.mix.map((seg, idx) => (
                <div
                  key={seg.category}
                  className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
                  style={{
                    width: `${Math.max(seg.pct, 3)}%`,
                    backgroundColor: MIX_COLORS[idx % MIX_COLORS.length],
                  }}
                  title={`${seg.category}: ${seg.pct}%`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
              {stats.mix.map((seg, idx) => (
                <div key={seg.category} className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: MIX_COLORS[idx % MIX_COLORS.length] }}
                  />
                  <span className="font-medium">{seg.category}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {formatCurrency(seg.amount, currency)} ({seg.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Income Sources ({state.incomes.length})</CardTitle>
          <CardDescription>
            Mark expected income as received to automatically log it into your In/Out cash flow ledger.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {state.incomes.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No incomes added yet. Click &ldquo;Add Income&rdquo; to record your first stream.
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="space-y-3 md:hidden">
                {state.incomes.map((inc) => (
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
                    {state.incomes.map((inc) => (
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
    </div>
  );
}

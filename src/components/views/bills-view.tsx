"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UrgencyBadge } from "@/components/urgency-badge";
import { useFinance } from "@/context/finance-context";
import {
  daysBetweenISO,
  formatCurrency,
  formatShortDate,
  getDueUrgency,
  monthlyEquivalent,
  todayISO,
} from "@/lib/format";
import type { BillItem } from "@/types/finance";

interface BillsViewProps {
  onAddBill: () => void;
  onPayBill: (bill: BillItem) => void;
  onEditBill: (bill: BillItem) => void;
}

export function BillsView({ onAddBill, onPayBill, onEditBill }: BillsViewProps) {
  const { state, deleteBill } = useFinance();
  const { currency, reminderDays } = state.settings;
  const [filter, setFilter] = useState<"all" | "unpaid" | "urgent" | "paid">("all");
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

  const filtered = useMemo(() => {
    return enriched.filter(({ bill, urgency }) => {
      if (filter === "unpaid") return bill.status === "unpaid";
      if (filter === "paid") return bill.status === "paid";
      if (filter === "urgent") {
        return bill.status === "unpaid" && (urgency === "overdue" || urgency === "today" || urgency === "soon");
      }
      return true;
    });
  }, [enriched, filter]);

  const stats = useMemo(() => {
    const unpaid = state.bills.filter((b) => b.status === "unpaid");
    const unpaidTotal = unpaid.reduce((s, b) => s + b.amount, 0);
    const urgentCount = enriched.filter(
      ({ bill, urgency }) =>
        bill.status === "unpaid" && (urgency === "overdue" || urgency === "today" || urgency === "soon")
    ).length;
    const estMonthly = state.bills.reduce(
      (s, b) => s + monthlyEquivalent(b.amount, b.frequency),
      0
    );
    const autoPayCount = state.bills.filter((b) => b.autoPay).length;
    return { unpaidTotal, urgentCount, estMonthly, autoPayCount };
  }, [state.bills, enriched]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Bills & Recurring Payments</h2>
          <p className="text-sm text-muted-foreground">
            Never miss a utility, rent, insurance, or credit card due date.
          </p>
        </div>
        <Button size="sm" onClick={onAddBill}>
          <Plus className="size-4" />
          Add Bill
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Unpaid Total</CardDescription>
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
              {stats.autoPayCount} / {state.bills.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Bill Schedule</CardTitle>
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
    </div>
  );
}

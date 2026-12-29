"use client";

import React, { useMemo } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Pencil,
  Percent,
  Plus,
  Trash2,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
  todayISO,
} from "@/lib/format";
import type { LoanItem } from "@/types/finance";

interface LoansViewProps {
  onAddLoan: () => void;
  onPayLoan: (loan: LoanItem) => void;
  onEditLoan: (loan: LoanItem) => void;
}

const loanChartConfig = {
  paid: {
    label: "Paid Off",
    color: "var(--chart-1)",
  },
  remaining: {
    label: "Remaining Balance",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

export function LoansView({ onAddLoan, onPayLoan, onEditLoan }: LoansViewProps) {
  const { state, deleteLoan } = useFinance();
  const { currency, reminderDays } = state.settings;
  const today = todayISO();

  const stats = useMemo(() => {
    const active = state.loans.filter((l) => l.status === "active");
    const totalPrincipal = state.loans.reduce((s, l) => s + l.principalAmount, 0);
    const totalRemaining = active.reduce((s, l) => s + l.remainingBalance, 0);
    const totalPaidOff = Math.max(0, totalPrincipal - totalRemaining);
    const overallPct = totalPrincipal > 0 ? Math.round((totalPaidOff / totalPrincipal) * 100) : 0;
    const monthlyCommitment = active.reduce((s, l) => s + l.monthlyPayment, 0);
    const weightedApr =
      totalRemaining > 0
        ? active.reduce((s, l) => s + l.interestRate * l.remainingBalance, 0) / totalRemaining
        : 0;
    return {
      totalRemaining,
      overallPct,
      monthlyCommitment,
      weightedApr,
      activeCount: active.length,
    };
  }, [state.loans]);

  const chartData = useMemo(
    () =>
      state.loans.map((l) => ({
        name: l.name.length > 18 ? `${l.name.slice(0, 17)}…` : l.name,
        paid: Math.max(0, l.principalAmount - l.remainingBalance),
        remaining: l.remainingBalance,
      })),
    [state.loans]
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Loans & Debt Tracker</h2>
          <p className="text-sm text-muted-foreground">
            Monitor balances, interest rates, payoff progress, and upcoming installments.
          </p>
        </div>
        <Button size="sm" onClick={onAddLoan}>
          <Plus className="size-4" />
          Add Loan
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Remaining Debt</CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatCurrency(stats.totalRemaining, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Monthly Total</CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {formatCurrency(stats.monthlyCommitment, currency)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Overall Payoff</CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.overallPct}%
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Percent className="size-3.5" />
              Weighted APR
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {stats.weightedApr.toFixed(2)}%
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Stacked Payoff Progress Chart */}
      {chartData.length > 0 && (
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Debt Payoff Overview</CardTitle>
            <CardDescription>Paid principal vs remaining balance per loan</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ChartContainer
              config={loanChartConfig}
              className="h-[200px] sm:h-[220px] w-full aspect-auto"
            >
              <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  tickLine={false}
                  axisLine={false}
                  width={118}
                  className="text-xs"
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex items-center justify-between gap-4 w-full">
                          <span className="text-muted-foreground">
                            {name === "paid" ? "Paid Off" : "Remaining"}
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatCurrency(Number(value), currency)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar dataKey="paid" stackId="a" fill="var(--color-paid)" radius={[4, 0, 0, 4]} maxBarSize={24} />
                <Bar
                  dataKey="remaining"
                  stackId="a"
                  fill="var(--color-remaining)"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      {state.loans.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No loans tracked yet. Click &ldquo;Add Loan&rdquo; to track a mortgage, auto, or personal loan.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {state.loans.map((loan) => {
            const paidAmount = Math.max(0, loan.principalAmount - loan.remainingBalance);
            const pct =
              loan.principalAmount > 0
                ? Math.min(100, Math.round((paidAmount / loan.principalAmount) * 100))
                : 100;
            const daysUntilDue = daysBetweenISO(today, loan.nextDueDate);
            const urgency = getDueUrgency(daysUntilDue, reminderDays);
            const estMonthsLeft =
              loan.status === "active" && loan.monthlyPayment > 0
                ? Math.ceil(loan.remainingBalance / loan.monthlyPayment)
                : 0;

            return (
              <Card key={loan.id} className="card-interactive flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Landmark className="size-4 text-primary shrink-0" />
                        <CardTitle className="text-base truncate">{loan.name}</CardTitle>
                        <Badge variant="outline">{loan.type}</Badge>
                      </div>
                      <CardDescription>
                        {loan.lender} · {loan.interestRate}% APR · {loan.paymentsMade} payments logged
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onEditLoan(loan)}
                        aria-label="Edit loan"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => deleteLoan(loan.id)}
                        aria-label="Delete loan"
                      >
                        <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-3 text-xs">
                    <div>
                      <div className="text-muted-foreground">Remaining</div>
                      <div className="font-bold text-sm tabular-nums mt-0.5">
                        {formatCurrency(loan.remainingBalance, currency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Original</div>
                      <div className="font-medium text-sm tabular-nums mt-0.5">
                        {formatCurrency(loan.principalAmount, currency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Monthly</div>
                      <div className="font-semibold text-sm tabular-nums mt-0.5">
                        {formatCurrency(loan.monthlyPayment, currency)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">
                        Paid off: {formatCurrency(paidAmount, currency)}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {pct}%
                        {estMonthsLeft > 0 && (
                          <span className="text-muted-foreground font-normal ml-1.5">
                            · ~{estMonthsLeft} mo left
                          </span>
                        )}
                      </span>
                    </div>
                    <Progress value={pct} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {loan.status === "paid_off" ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                          <CheckCircle2 className="size-3 mr-1" />
                          Paid Off
                        </Badge>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Calendar className="size-3.5" />
                            {formatShortDate(loan.nextDueDate)}
                          </span>
                          <UrgencyBadge urgency={urgency} daysUntilDue={daysUntilDue} />
                        </>
                      )}
                    </div>

                    {loan.status === "active" && (
                      <Button size="xs" className="h-8 px-3" onClick={() => onPayLoan(loan)}>
                        <CreditCard className="size-3.5" />
                        Log Payment
                      </Button>
                    )}
                  </div>

                  {loan.notes && (
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Clock className="size-3 shrink-0" />
                      <span className="truncate">{loan.notes}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

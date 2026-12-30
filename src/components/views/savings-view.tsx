"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Pencil,
  PiggyBank,
  Plus,
  Tag,
  Target,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useFinance } from "@/context/finance-context";
import { formatCompactCurrency, formatCurrency, formatShortDate, todayISO } from "@/lib/format";
import type { SavingsItem } from "@/types/finance";

const savingsChartConfig = {
  saved: {
    label: "Saved",
    color: "var(--chart-1)",
  },
  remaining: {
    label: "Remaining to Goal",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

function SavingsForm({
  initial,
  onClose,
}: {
  initial?: SavingsItem | null;
  onClose: () => void;
}) {
  const { savingsCategories, addSavings, updateSavings, addSavingsCategory } = useFinance();
  const [category, setCategory] = useState<string>(
    initial?.category ?? savingsCategories[0] ?? "Emergency Fund"
  );
  const [currentBalance, setCurrentBalance] = useState(
    initial ? String(initial.currentBalance) : ""
  );
  const [targetAmount, setTargetAmount] = useState(
    initial && initial.targetAmount > 0 ? String(initial.targetAmount) : ""
  );
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState("");

  const activeCategory = savingsCategories.includes(category)
    ? category
    : (savingsCategories[0] ?? "General");

  const handleAddInlineCategory = () => {
    const cleaned = newCatDraft.trim();
    if (!cleaned) return;
    addSavingsCategory(cleaned);
    setCategory(cleaned);
    setNewCatDraft("");
    setShowNewCatInput(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = currentBalance.trim() === "" ? 0 : Number(currentBalance);
    const target = targetAmount.trim() === "" ? 0 : Number(targetAmount);
    if (Number.isNaN(bal) || bal < 0 || Number.isNaN(target) || target < 0) return;

    if (initial) {
      updateSavings(initial.id, {
        name: activeCategory,
        category: activeCategory,
        currentBalance: bal,
        targetAmount: target,
        targetDate: targetDate || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      addSavings({
        name: activeCategory,
        category: activeCategory,
        currentBalance: bal,
        targetAmount: target,
        targetDate: targetDate || undefined,
        notes: notes.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label>Savings Category *</Label>
          <button
            type="button"
            onClick={() => setShowNewCatInput((v) => !v)}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
          >
            <Plus className="size-3" />
            New Category
          </button>
        </div>
        <Select value={activeCategory} onValueChange={(v) => v && setCategory(v)}>
          <SelectTrigger className="w-full h-10 sm:h-9">
            <SelectValue placeholder="Select savings category" />
          </SelectTrigger>
          <SelectContent>
            {savingsCategories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {showNewCatInput && (
        <div className="flex items-center gap-2 rounded-xl border bg-muted/40 p-2">
          <Input
            className="h-8 text-xs bg-background"
            placeholder="e.g. Pag-IBIG MP2, Kids Tuition, Car Downpayment..."
            value={newCatDraft}
            onChange={(e) => setNewCatDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddInlineCategory();
              }
            }}
          />
          <Button type="button" size="xs" className="h-8 shrink-0" onClick={handleAddInlineCategory}>
            Add
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="sav-bal">Current Saved (₱)</Label>
          <Input
            id="sav-bal"
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={currentBalance}
            onChange={(e) => setCurrentBalance(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sav-target">Target Goal (₱) — Optional</Label>
          <Input
            id="sav-target"
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="No fixed target"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sav-date">Target Date (Optional)</Label>
          <Input
            id="sav-date"
            className="h-10 sm:h-9"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sav-notes">Notes</Label>
          <Input
            id="sav-notes"
            className="h-10 sm:h-9"
            placeholder="Bank, account, or memo..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          {initial ? "Save Changes" : "Add Savings"}
        </Button>
      </div>
    </form>
  );
}

function AdjustBalanceForm({
  item,
  mode,
  onClose,
}: {
  item: SavingsItem;
  mode: "deposit" | "withdraw";
  onClose: () => void;
}) {
  const { adjustSavingsBalance, state } = useFinance();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [logToLedger, setLogToLedger] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!val || val <= 0) return;
    adjustSavingsBalance(item.id, mode, val, date, note.trim() || undefined, logToLedger);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border bg-muted/40 p-3.5 text-xs space-y-1.5">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Current Balance</span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(item.currentBalance, state.settings.currency)}
          </span>
        </div>
        {item.targetAmount > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">Remaining to Goal</span>
            <span className="font-medium tabular-nums">
              {formatCurrency(Math.max(0, item.targetAmount - item.currentBalance), state.settings.currency)}
            </span>
          </div>
        )}
      </div>

      {/* Quick Peso Preset Chips */}
      <div className="flex flex-wrap gap-1.5">
        {[500, 1000, 2500, 5000, 10000].map((preset) => (
          <Button
            key={preset}
            type="button"
            size="xs"
            variant={Number(amount) === preset ? "default" : "outline"}
            onClick={() => setAmount(String(preset))}
          >
            {mode === "deposit" ? "+" : "-"}
            {formatCurrency(preset, state.settings.currency)}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="adj-amount">Amount (₱) *</Label>
          <Input
            id="adj-amount"
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max={mode === "withdraw" ? item.currentBalance : undefined}
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="adj-date">Date</Label>
          <Input
            id="adj-date"
            className="h-10 sm:h-9"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adj-note">Notes</Label>
        <Input
          id="adj-note"
          className="h-10 sm:h-9"
          placeholder="Optional memo..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3.5 py-2.5">
        <div>
          <p className="text-sm font-medium">Also record in In / Out Ledger</p>
          <p className="text-xs text-muted-foreground">
            {mode === "deposit"
              ? "Logs this deposit as a cash-flow outflow"
              : "Logs this withdrawal as a cash-flow inflow"}
          </p>
        </div>
        <Switch checked={logToLedger} onCheckedChange={setLogToLedger} />
      </div>

      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          {mode === "deposit" ? "Confirm Deposit" : "Confirm Withdrawal"}
        </Button>
      </div>
    </form>
  );
}

export function SavingsView() {
  const {
    state,
    savingsCategories,
    deleteSavings,
    addSavingsCategory,
    deleteSavingsCategory,
  } = useFinance();
  const { currency } = state.settings;

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [editingItem, setEditingItem] = useState<SavingsItem | null>(null);
  const [adjustState, setAdjustState] = useState<{
    item: SavingsItem;
    mode: "deposit" | "withdraw";
  } | null>(null);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of state.savings) {
      map.set(s.category, (map.get(s.category) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [state.savings]);

  const filteredSavings = useMemo(() => {
    if (categoryFilter === "all") return state.savings;
    return state.savings.filter((s) => s.category === categoryFilter);
  }, [state.savings, categoryFilter]);

  const stats = useMemo(() => {
    const totalSaved = filteredSavings.reduce((s, x) => s + x.currentBalance, 0);
    const totalTarget = filteredSavings.reduce((s, x) => s + x.targetAmount, 0);
    const goalScopedSaved = filteredSavings
      .filter((x) => x.targetAmount > 0)
      .reduce((s, x) => s + Math.min(x.currentBalance, x.targetAmount), 0);
    const overallPct =
      totalTarget > 0 ? Math.min(100, Math.round((goalScopedSaved / totalTarget) * 100)) : 0;
    const reachedCount = filteredSavings.filter(
      (x) => x.targetAmount > 0 && x.currentBalance >= x.targetAmount
    ).length;

    return {
      totalSaved,
      totalTarget,
      overallPct,
      fundCount: filteredSavings.length,
      reachedCount,
    };
  }, [filteredSavings]);

  const chartData = useMemo(
    () =>
      filteredSavings.map((s) => ({
        name: s.category.length > 18 ? `${s.category.slice(0, 17)}…` : s.category,
        saved: s.currentBalance,
        remaining: s.targetAmount > 0 ? Math.max(0, s.targetAmount - s.currentBalance) : 0,
      })),
    [filteredSavings]
  );

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryInput.trim()) return;
    if (addSavingsCategory(newCategoryInput)) {
      setNewCategoryInput("");
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Savings & Goals</h2>
          <p className="text-sm text-muted-foreground">
            Select savings categories stored in Google Sheets, track goal progress, and deposit or withdraw anytime.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setManageCatsOpen(true)}>
            <Tag className="size-4" />
            Categories ({savingsCategories.length})
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="size-4" />
            Add Savings
          </Button>
        </div>
      </div>

      {/* Category Filter Pills */}
      {categoryCounts.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={categoryFilter === "all" ? "default" : "outline"}
            onClick={() => setCategoryFilter("all")}
          >
            All Categories ({state.savings.length})
          </Button>
          {categoryCounts.map(([cat, count]) => (
            <Button
              key={cat}
              type="button"
              size="xs"
              variant={categoryFilter === cat ? "default" : "outline"}
              onClick={() => setCategoryFilter((cur) => (cur === cat ? "all" : cat))}
            >
              {cat} ({count})
            </Button>
          ))}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <PiggyBank className="size-3.5 text-emerald-600" />
              Total Saved
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatCurrency(stats.totalSaved, currency)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Target className="size-3.5 text-primary" />
              Total Goal Target
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {stats.totalTarget > 0 ? formatCurrency(stats.totalTarget, currency) : "—"}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription>Overall Goal Progress</CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {stats.totalTarget > 0 ? `${stats.overallPct}%` : "Open"}
            </CardTitle>
          </CardHeader>
          {stats.totalTarget > 0 && (
            <CardContent className="pt-0">
              <Progress value={stats.overallPct} className="h-1.5" />
            </CardContent>
          )}
        </Card>

        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="size-3.5 text-muted-foreground" />
              Savings Funds
            </CardDescription>
            <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
              {stats.fundCount}
              {stats.reachedCount > 0 && (
                <span className="ml-1.5 text-xs font-medium text-emerald-600">
                  ({stats.reachedCount} reached)
                </span>
              )}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Savings Progress Bar Chart */}
      {chartData.length > 0 && (
        <Card className="card-interactive">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Savings Progress Overview</CardTitle>
            <CardDescription>Current balance vs remaining amount to goal per category</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ChartContainer
              config={savingsChartConfig}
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
                  width={120}
                  className="text-xs"
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex items-center justify-between gap-4 w-full">
                          <span className="text-muted-foreground">
                            {name === "saved" ? "Saved" : "Remaining"}
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatCurrency(Number(value), currency)}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar dataKey="saved" stackId="a" fill="var(--color-saved)" radius={[4, 0, 0, 4]} maxBarSize={24} />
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

      {/* Savings Goal Cards */}
      {filteredSavings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <PiggyBank className="size-8 mx-auto text-muted-foreground" />
            <div className="text-sm text-muted-foreground">
              No savings tracked yet. Pick a category like Emergency Fund, Pag-IBIG MP2, or Travel to start!
            </div>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="size-4" />
              Add First Savings
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredSavings.map((item) => {
            const hasTarget = item.targetAmount > 0;
            const pct = hasTarget
              ? Math.min(100, Math.round((item.currentBalance / item.targetAmount) * 100))
              : 0;
            const reached = hasTarget && item.currentBalance >= item.targetAmount;
            const remaining = hasTarget ? Math.max(0, item.targetAmount - item.currentBalance) : 0;

            return (
              <Card key={item.id} className="card-interactive flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <PiggyBank className="size-4 text-emerald-600 shrink-0" />
                        <CardTitle className="text-base truncate">{item.category}</CardTitle>
                        {reached && (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                            <CheckCircle2 className="size-3 mr-1" />
                            Goal Reached
                          </Badge>
                        )}
                      </div>
                      {item.notes && (
                        <CardDescription className="line-clamp-1">{item.notes}</CardDescription>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setEditingItem(item)}
                        aria-label="Edit savings"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => deleteSavings(item.id)}
                        aria-label="Delete savings"
                      >
                        <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-3 text-xs">
                    <div>
                      <div className="text-muted-foreground">Current Saved</div>
                      <div className="font-bold text-base text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                        {formatCurrency(item.currentBalance, currency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Target Goal</div>
                      <div className="font-semibold text-base tabular-nums mt-0.5">
                        {hasTarget ? formatCurrency(item.targetAmount, currency) : "Open-ended"}
                      </div>
                    </div>
                  </div>

                  {hasTarget && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground tabular-nums">
                          {reached
                            ? "Target completed!"
                            : `${formatCurrency(remaining, currency)} to go`}
                        </span>
                        <span className="font-semibold tabular-nums">{pct}%</span>
                      </div>
                      <Progress value={pct} />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                    <div className="text-xs text-muted-foreground">
                      {item.targetDate ? (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="size-3.5" />
                          Target: {formatShortDate(item.targetDate)}
                        </span>
                      ) : (
                        <span>Flexible timeline</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="outline"
                        className="h-8 px-2.5"
                        disabled={item.currentBalance <= 0}
                        onClick={() => setAdjustState({ item, mode: "withdraw" })}
                      >
                        <ArrowUpRight className="size-3.5 text-rose-600" />
                        Withdraw
                      </Button>
                      <Button
                        size="xs"
                        className="h-8 px-2.5"
                        onClick={() => setAdjustState({ item, mode: "deposit" })}
                      >
                        <ArrowDownLeft className="size-3.5" />
                        Deposit
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Savings Modal */}
      <ResponsiveModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Savings"
        description="Select a savings category synced to your Google Sheet."
        className="sm:max-w-md"
      >
        <SavingsForm onClose={() => setAddOpen(false)} />
      </ResponsiveModal>

      {/* Edit Savings Modal */}
      <ResponsiveModal
        open={Boolean(editingItem)}
        onOpenChange={(open) => !open && setEditingItem(null)}
        title="Edit Savings"
        description="Update savings category, balance, target goal, or date."
        className="sm:max-w-md"
      >
        {editingItem && (
          <SavingsForm
            key={editingItem.id}
            initial={editingItem}
            onClose={() => setEditingItem(null)}
          />
        )}
      </ResponsiveModal>

      {/* Deposit / Withdraw Modal */}
      <ResponsiveModal
        open={Boolean(adjustState)}
        onOpenChange={(open) => !open && setAdjustState(null)}
        title={
          adjustState
            ? `${adjustState.mode === "deposit" ? "Deposit to" : "Withdraw from"} ${adjustState.item.category}`
            : ""
        }
        description={
          adjustState?.mode === "deposit"
            ? "Add money to grow this savings balance."
            : "Withdraw funds from this savings balance."
        }
        className="sm:max-w-md"
      >
        {adjustState && (
          <AdjustBalanceForm
            key={`${adjustState.item.id}-${adjustState.mode}`}
            item={adjustState.item}
            mode={adjustState.mode}
            onClose={() => setAdjustState(null)}
          />
        )}
      </ResponsiveModal>

      {/* Manage Savings Categories Modal */}
      <ResponsiveModal
        open={manageCatsOpen}
        onOpenChange={setManageCatsOpen}
        title="Manage Savings Categories"
        description="Saved directly in your Google Sheet Categories tab so all users share the same list."
        className="sm:max-w-md"
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCustomCategory} className="flex gap-2">
            <Input
              className="h-10 sm:h-9"
              placeholder="e.g. Pag-IBIG MP2, Emergency Fund, Travel..."
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
            />
            <Button type="submit" className="h-10 sm:h-9 shrink-0">
              <Plus className="size-4" />
              Add
            </Button>
          </form>

          <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto py-1">
            {savingsCategories.map((cat) => (
              <Badge
                key={cat}
                variant="secondary"
                className="gap-1.5 py-1.5 pl-3 pr-1.5 text-xs font-medium"
              >
                <span>{cat}</span>
                {savingsCategories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteSavingsCategory(cat)}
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

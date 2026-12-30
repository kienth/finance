"use client";

import React, { useState } from "react";
import { ArrowDownLeft, CalendarClock, CheckCircle2, Landmark, Plus, Receipt } from "lucide-react";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFinance } from "@/context/finance-context";
import { todayISO, addMonthsISO } from "@/lib/format";
import type { Frequency } from "@/types/finance";

export type QuickAddTab = "income" | "expense" | "bill" | "loan";

type VisualTab = "income" | "outflow" | "loan";

interface QuickAddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: QuickAddTab;
  onTabChange: (tab: QuickAddTab) => void;
}

export function QuickAddDialog({ open, onOpenChange, tab, onTabChange }: QuickAddDialogProps) {
  const {
    incomeCategories,
    billCategories,
    addIncome,
    addIncomeCategory,
    addBill,
    addBillCategory,
    addLoan,
    addTransaction,
  } = useFinance();

  // Map 4 logical presets into 3 visual tabs: Income | Expense / Bill | Loan
  const visualTab: VisualTab =
    tab === "income" ? "income" : tab === "loan" ? "loan" : "outflow";
  const outflowMode: "paid" | "scheduled" = tab === "expense" ? "paid" : "scheduled";

  // Income form state
  const [incCategory, setIncCategory] = useState<string>(incomeCategories[0] ?? "Salary");
  const [incAmount, setIncAmount] = useState("");
  const [incFreq, setIncFreq] = useState<Frequency>("monthly");
  const [incDate, setIncDate] = useState(todayISO());
  const [incNotes, setIncNotes] = useState("");
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState("");

  const handleAddInlineCategory = () => {
    const cleaned = newCatDraft.trim();
    if (!cleaned) return;
    addIncomeCategory(cleaned);
    setIncCategory(cleaned);
    setNewCatDraft("");
    setShowNewCatInput(false);
  };

  // Unified Expense / Bill form state
  const [billCategory, setBillCategory] = useState<string>(billCategories[0] ?? "Electricity");
  const [billAmount, setBillAmount] = useState("");
  const [billDate, setBillDate] = useState(todayISO());
  const [billFreq, setBillFreq] = useState<"once" | "monthly" | "quarterly" | "yearly">("monthly");
  const [billAutoPay, setBillAutoPay] = useState(false);
  const [billNotes, setBillNotes] = useState("");
  const [showNewBillCatInput, setShowNewBillCatInput] = useState(false);
  const [newBillCatDraft, setNewBillCatDraft] = useState("");

  const handleAddInlineBillCategory = () => {
    const cleaned = newBillCatDraft.trim();
    if (!cleaned) return;
    addBillCategory(cleaned);
    setBillCategory(cleaned);
    setNewBillCatDraft("");
    setShowNewBillCatInput(false);
  };

  // Loan form state
  const [loanName, setLoanName] = useState("");
  const [loanPrincipal, setLoanPrincipal] = useState("");
  const [loanRemaining, setLoanRemaining] = useState("");
  const [loanMonthly, setLoanMonthly] = useState("");
  const [loanDueDate, setLoanDueDate] = useState(addMonthsISO(todayISO(), 1));
  const [loanStartDate, setLoanStartDate] = useState(todayISO());
  const [loanNotes, setLoanNotes] = useState("");

  const activeIncCategory = incomeCategories.includes(incCategory)
    ? incCategory
    : (incomeCategories[0] ?? "Other");
  const activeBillCategory = billCategories.includes(billCategory)
    ? billCategory
    : (billCategories[0] ?? "Other");

  const handleIncomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(incAmount);
    const chosenCategory = activeIncCategory;
    if (!amount || amount <= 0) return;
    addIncome({
      name: chosenCategory,
      source: "",
      category: chosenCategory,
      amount,
      frequency: incFreq,
      receivedDate: incDate,
      nextExpectedDate: incFreq !== "once" ? addMonthsISO(incDate, 1) : undefined,
      status: "received",
      account: "Bank",
      notes: incNotes.trim() || undefined,
    });
    setIncAmount("");
    setIncNotes("");
    onOpenChange(false);
  };

  const handleOutflowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenCategory = activeBillCategory;

    if (outflowMode === "paid") {
      const amount = Number(billAmount);
      if (!amount || amount <= 0) return;
      // Paid Now -> logs directly to In/Out Ledger as an expense
      addTransaction({
        type: "out",
        kind: "expense",
        title: chosenCategory,
        category: chosenCategory,
        amount,
        date: billDate,
        account: "Bank",
        notes: billNotes.trim() || undefined,
      });
    } else {
      // Pay Later / Bill -> amount is optional (0 = variable / TBD until paid)
      const parsed = billAmount.trim() === "" ? 0 : Number(billAmount);
      if (Number.isNaN(parsed) || parsed < 0) return;
      addBill({
        name: chosenCategory,
        provider: "",
        category: chosenCategory,
        amount: parsed,
        dueDate: billDate,
        frequency: billFreq,
        autoPay: billAutoPay,
        status: "unpaid",
        account: "Bank",
        notes: billNotes.trim() || undefined,
      });
    }

    setBillAmount("");
    setBillNotes("");
    onOpenChange(false);
  };

  const handleLoanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = Number(loanPrincipal);
    const remaining = loanRemaining ? Number(loanRemaining) : principal;
    const monthly = Number(loanMonthly);
    if (!loanName.trim() || !principal || principal <= 0 || !monthly || monthly <= 0) return;
    addLoan({
      name: loanName.trim(),
      lender: "",
      type: "Other",
      principalAmount: principal,
      remainingBalance: Math.max(0, remaining),
      interestRate: 0,
      monthlyPayment: monthly,
      nextDueDate: loanDueDate,
      startDate: loanStartDate,
      status: remaining <= 0 ? "paid_off" : "active",
      paymentsMade: 0,
      notes: loanNotes.trim() || undefined,
    });
    setLoanName("");
    setLoanPrincipal("");
    setLoanRemaining("");
    setLoanMonthly("");
    setLoanNotes("");
    onOpenChange(false);
  };

  const footerActions = (submitLabel: string) => (
    <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end border-t mt-4">
      <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={() => onOpenChange(false)}>
        Cancel
      </Button>
      <Button type="submit" className="h-10 sm:h-9">
        {submitLabel}
      </Button>
    </div>
  );

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title="Record Financial Entry"
      description="Add an income, paid expense / scheduled bill, or loan obligation."
    >
      <Tabs
        value={visualTab}
        onValueChange={(v) => {
          const next = v as VisualTab;
          if (next === "income") onTabChange("income");
          else if (next === "loan") onTabChange("loan");
          else onTabChange(outflowMode === "paid" ? "expense" : "bill");
        }}
        className="w-full"
      >
        <TabsList className="grid w-full grid-cols-3 h-10 p-1">
          <TabsTrigger value="income" className="gap-1.5 text-xs sm:text-sm">
            <ArrowDownLeft className="size-3.5 text-emerald-600 hidden xs:inline" />
            Income
          </TabsTrigger>
          <TabsTrigger value="outflow" className="gap-1.5 text-xs sm:text-sm">
            <Receipt className="size-3.5 text-rose-600 hidden xs:inline" />
            Expense / Bill
          </TabsTrigger>
          <TabsTrigger value="loan" className="gap-1.5 text-xs sm:text-sm">
            <Landmark className="size-3.5 text-blue-600 hidden xs:inline" />
            Loan
          </TabsTrigger>
        </TabsList>

        {/* INCOME */}
        <TabsContent value="income" className="pt-3 animate-view-enter">
          <form onSubmit={handleIncomeSubmit} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Income Category *</Label>
                  <button
                    type="button"
                    onClick={() => setShowNewCatInput((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Plus className="size-3" />
                    New Category
                  </button>
                </div>
                <Select value={activeIncCategory} onValueChange={(v) => v && setIncCategory(v)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue placeholder="Select income category" />
                  </SelectTrigger>
                  <SelectContent>
                    {incomeCategories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inc-amount">Amount (₱) *</Label>
                <Input
                  id="inc-amount"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={incAmount}
                  onChange={(e) => setIncAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            {showNewCatInput && (
              <div className="flex items-center gap-2 rounded-xl border bg-muted/40 p-2">
                <Input
                  className="h-8 text-xs bg-background"
                  placeholder="e.g. Shopee Store, Husband Salary, Grab..."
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Frequency</Label>
                <Select value={incFreq} onValueChange={(v) => v && setIncFreq(v as Frequency)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="once">One-time</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="biweekly">Bi-weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inc-date">Date</Label>
                <Input
                  id="inc-date"
                  className="h-10 sm:h-9"
                  type="date"
                  value={incDate}
                  onChange={(e) => setIncDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inc-notes">Notes</Label>
              <Input
                id="inc-notes"
                className="h-10 sm:h-9"
                placeholder="Optional notes..."
                value={incNotes}
                onChange={(e) => setIncNotes(e.target.value)}
              />
            </div>

            {footerActions("Save Income")}
          </form>
        </TabsContent>

        {/* UNIFIED EXPENSE / BILL */}
        <TabsContent value="outflow" className="pt-3 animate-view-enter">
          <form onSubmit={handleOutflowSubmit} className="space-y-3">
            {/* Mode Toggle: Paid Now (Expense) vs Pay Later / Recurring Bill */}
            <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => onTabChange("expense")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2.5 text-xs font-medium transition-all ${
                  outflowMode === "paid"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <CheckCircle2
                  className={`size-3.5 ${outflowMode === "paid" ? "text-emerald-600" : ""}`}
                />
                Paid Now (Expense)
              </button>
              <button
                type="button"
                onClick={() => onTabChange("bill")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-2.5 text-xs font-medium transition-all ${
                  outflowMode === "scheduled"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <CalendarClock
                  className={`size-3.5 ${outflowMode === "scheduled" ? "text-amber-600" : ""}`}
                />
                Pay Later (Bill)
              </button>
            </div>

            {/* Shared Category Dropdown + Amount */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Category *</Label>
                  <button
                    type="button"
                    onClick={() => setShowNewBillCatInput((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Plus className="size-3" />
                    New Category
                  </button>
                </div>
                <Select value={activeBillCategory} onValueChange={(v) => v && setBillCategory(v)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {billCategories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bill-amount">
                  {outflowMode === "paid" ? "Amount (₱) *" : "Amount (₱) — Optional"}
                </Label>
                <Input
                  id="bill-amount"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={outflowMode === "paid" ? "0.01" : "0"}
                  placeholder={outflowMode === "paid" ? "0.00" : "Variable / TBD"}
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  required={outflowMode === "paid"}
                />
              </div>
            </div>

            {showNewBillCatInput && (
              <div className="flex items-center gap-2 rounded-xl border bg-muted/40 p-2">
                <Input
                  className="h-8 text-xs bg-background"
                  placeholder="e.g. Meralco, PLDT Fiber, Groceries, Grab..."
                  value={newBillCatDraft}
                  onChange={(e) => setNewBillCatDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddInlineBillCategory();
                    }
                  }}
                />
                <Button
                  type="button"
                  size="xs"
                  className="h-8 shrink-0"
                  onClick={handleAddInlineBillCategory}
                >
                  Add
                </Button>
              </div>
            )}

            {outflowMode === "paid" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bill-date">Date Paid *</Label>
                  <Input
                    id="bill-date"
                    className="h-10 sm:h-9"
                    type="date"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bill-notes">Notes</Label>
                  <Input
                    id="bill-notes"
                    className="h-10 sm:h-9"
                    placeholder="Optional notes..."
                    value={billNotes}
                    onChange={(e) => setBillNotes(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="bill-due">Due Date *</Label>
                    <Input
                      id="bill-due"
                      className="h-10 sm:h-9"
                      type="date"
                      value={billDate}
                      onChange={(e) => setBillDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Recurrence</Label>
                    <Select
                      value={billFreq}
                      onValueChange={(v) =>
                        v && setBillFreq(v as "once" | "monthly" | "quarterly" | "yearly")
                      }
                    >
                      <SelectTrigger className="w-full h-10 sm:h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                        <SelectItem value="once">One-time</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium">Auto-Pay Enabled</p>
                    <p className="text-xs text-muted-foreground">
                      Mark if this bill drafts automatically
                    </p>
                  </div>
                  <Switch checked={billAutoPay} onCheckedChange={setBillAutoPay} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bill-notes">Notes</Label>
                  <Input
                    id="bill-notes"
                    className="h-10 sm:h-9"
                    placeholder="Optional notes..."
                    value={billNotes}
                    onChange={(e) => setBillNotes(e.target.value)}
                  />
                </div>
              </>
            )}

            {footerActions(outflowMode === "paid" ? "Log Expense" : "Save Scheduled Bill")}
          </form>
        </TabsContent>

        {/* LOAN */}
        <TabsContent value="loan" className="pt-3 animate-view-enter">
          <form onSubmit={handleLoanSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="loan-name">Loan Name *</Label>
              <Input
                id="loan-name"
                className="h-10 sm:h-9"
                placeholder="e.g. Car Loan, Housing Loan, Personal Loan"
                value={loanName}
                onChange={(e) => setLoanName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loan-principal">Original Principal (₱) *</Label>
                <Input
                  id="loan-principal"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  placeholder="25000"
                  value={loanPrincipal}
                  onChange={(e) => setLoanPrincipal(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loan-remaining">Remaining Balance (₱)</Label>
                <Input
                  id="loan-remaining"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="Same as principal"
                  value={loanRemaining}
                  onChange={(e) => setLoanRemaining(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loan-monthly">Monthly Payment (₱) *</Label>
                <Input
                  id="loan-monthly"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  placeholder="450"
                  value={loanMonthly}
                  onChange={(e) => setLoanMonthly(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loan-due">Next Due Date *</Label>
                <Input
                  id="loan-due"
                  className="h-10 sm:h-9"
                  type="date"
                  value={loanDueDate}
                  onChange={(e) => setLoanDueDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loan-start">Start Date</Label>
                <Input
                  id="loan-start"
                  className="h-10 sm:h-9"
                  type="date"
                  value={loanStartDate}
                  onChange={(e) => setLoanStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loan-notes">Notes</Label>
                <Input
                  id="loan-notes"
                  className="h-10 sm:h-9"
                  placeholder="Terms or account details..."
                  value={loanNotes}
                  onChange={(e) => setLoanNotes(e.target.value)}
                />
              </div>
            </div>

            {footerActions("Save Loan")}
          </form>
        </TabsContent>
      </Tabs>
    </ResponsiveModal>
  );
}

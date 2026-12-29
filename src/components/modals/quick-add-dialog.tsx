"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Landmark, Plus, Receipt, Sparkles } from "lucide-react";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { todayISO, addMonthsISO, formatCurrency } from "@/lib/format";
import type {
  ExpenseCategory,
  Frequency,
  LoanType,
  PaymentAccount,
} from "@/types/finance";

export type QuickAddTab = "income" | "expense" | "bill" | "loan";

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Food & Dining",
  "Groceries",
  "Transportation",
  "Shopping",
  "Health",
  "Entertainment",
  "Travel",
  "Family & Gifts",
  "Bills & Utilities",
  "Other",
];

const LOAN_TYPES: LoanType[] = [
  "Mortgage",
  "Auto Loan",
  "Personal Loan",
  "Student Loan",
  "Credit Line",
  "Business Loan",
  "Other",
];

const ACCOUNTS: PaymentAccount[] = ["Bank", "Cash", "Credit Card", "E-Wallet", "Savings", "Other"];

interface QuickAddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: QuickAddTab;
  onTabChange: (tab: QuickAddTab) => void;
}

export function QuickAddDialog({ open, onOpenChange, tab, onTabChange }: QuickAddDialogProps) {
  const {
    state,
    incomeCategories,
    billCategories,
    addIncome,
    addIncomeCategory,
    addBill,
    addBillCategory,
    addLoan,
    addTransaction,
  } = useFinance();

  // Income form state
  const [incName, setIncName] = useState("");
  const [incSource, setIncSource] = useState("");
  const [incCategory, setIncCategory] = useState<string>(incomeCategories[0] ?? "Salary");
  const [incAmount, setIncAmount] = useState("");
  const [incFreq, setIncFreq] = useState<Frequency>("monthly");
  const [incDate, setIncDate] = useState(todayISO());
  const [incStatus, setIncStatus] = useState<"received" | "expected">("received");
  const [incAccount, setIncAccount] = useState<PaymentAccount>("Bank");
  const [incNotes, setIncNotes] = useState("");
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatDraft, setNewCatDraft] = useState("");

  // Unique saved income presets so users can 1-tap select an existing income without typing
  const savedIncomePresets = useMemo(() => {
    const seen = new Set<string>();
    const list = [];
    for (const inc of state.incomes) {
      const key = `${inc.category}::${inc.name}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(inc);
      if (list.length >= 6) break;
    }
    return list;
  }, [state.incomes]);

  const handleAddInlineCategory = () => {
    const cleaned = newCatDraft.trim();
    if (!cleaned) return;
    addIncomeCategory(cleaned);
    setIncCategory(cleaned);
    setNewCatDraft("");
    setShowNewCatInput(false);
  };

  // Expense form state
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("Groceries");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(todayISO());
  const [expAccount, setExpAccount] = useState<PaymentAccount>("Credit Card");
  const [expNotes, setExpNotes] = useState("");

  // Bill form state
  const [billName, setBillName] = useState("");
  const [billProvider, setBillProvider] = useState("");
  const [billCategory, setBillCategory] = useState<string>(billCategories[0] ?? "Electricity");
  const [billAmount, setBillAmount] = useState("");
  const [billDueDate, setBillDueDate] = useState(todayISO());
  const [billFreq, setBillFreq] = useState<"once" | "monthly" | "quarterly" | "yearly">("monthly");
  const [billAutoPay, setBillAutoPay] = useState(false);
  const [billAccount, setBillAccount] = useState<PaymentAccount>("Bank");
  const [billNotes, setBillNotes] = useState("");
  const [showNewBillCatInput, setShowNewBillCatInput] = useState(false);
  const [newBillCatDraft, setNewBillCatDraft] = useState("");

  // Unique saved bill presets for 1-tap fill
  const savedBillPresets = useMemo(() => {
    const seen = new Set<string>();
    const list = [];
    for (const bill of state.bills) {
      const key = `${bill.category}::${bill.name}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(bill);
      if (list.length >= 6) break;
    }
    return list;
  }, [state.bills]);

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
  const [loanLender, setLoanLender] = useState("");
  const [loanType, setLoanType] = useState<LoanType>("Personal Loan");
  const [loanPrincipal, setLoanPrincipal] = useState("");
  const [loanRemaining, setLoanRemaining] = useState("");
  const [loanRate, setLoanRate] = useState("5.5");
  const [loanMonthly, setLoanMonthly] = useState("");
  const [loanDueDate, setLoanDueDate] = useState(addMonthsISO(todayISO(), 1));
  const [loanStartDate, setLoanStartDate] = useState(todayISO());
  const [loanNotes, setLoanNotes] = useState("");

  const handleIncomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(incAmount);
    const chosenCategory = incCategory || incomeCategories[0] || "Other";
    if (!amount || amount <= 0) return;
    addIncome({
      name: incName.trim() || chosenCategory,
      source: incSource.trim() || chosenCategory,
      category: chosenCategory,
      amount,
      frequency: incFreq,
      receivedDate: incDate,
      nextExpectedDate: incFreq !== "once" ? addMonthsISO(incDate, 1) : undefined,
      status: incStatus,
      account: incAccount,
      notes: incNotes.trim() || undefined,
    });
    setIncName("");
    setIncSource("");
    setIncAmount("");
    setIncNotes("");
    onOpenChange(false);
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expAmount);
    if (!expTitle.trim() || !amount || amount <= 0) return;
    addTransaction({
      type: "out",
      kind: "expense",
      title: expTitle.trim(),
      category: expCategory,
      amount,
      date: expDate,
      account: expAccount,
      notes: expNotes.trim() || undefined,
    });
    setExpTitle("");
    setExpAmount("");
    setExpNotes("");
    onOpenChange(false);
  };

  const handleBillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(billAmount);
    const chosenCategory = billCategory || billCategories[0] || "Other";
    if (!amount || amount <= 0) return;
    addBill({
      name: billName.trim() || chosenCategory,
      provider: billProvider.trim() || chosenCategory,
      category: chosenCategory,
      amount,
      dueDate: billDueDate,
      frequency: billFreq,
      autoPay: billAutoPay,
      status: "unpaid",
      account: billAccount,
      notes: billNotes.trim() || undefined,
    });
    setBillName("");
    setBillProvider("");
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
      lender: loanLender.trim() || "Lender",
      type: loanType,
      principalAmount: principal,
      remainingBalance: Math.max(0, remaining),
      interestRate: Number(loanRate) || 0,
      monthlyPayment: monthly,
      nextDueDate: loanDueDate,
      startDate: loanStartDate,
      status: remaining <= 0 ? "paid_off" : "active",
      paymentsMade: 0,
      notes: loanNotes.trim() || undefined,
    });
    setLoanName("");
    setLoanLender("");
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
      description="Add an income stream, daily outflow, recurring bill, or loan obligation."
    >
      <Tabs value={tab} onValueChange={(v) => onTabChange(v as QuickAddTab)} className="w-full">
        <TabsList className="grid w-full grid-cols-4 h-10 p-1">
          <TabsTrigger value="income" className="gap-1 text-xs sm:text-sm">
            <ArrowDownLeft className="size-3.5 text-emerald-600 hidden xs:inline" />
            Income
          </TabsTrigger>
          <TabsTrigger value="expense" className="gap-1 text-xs sm:text-sm">
            <ArrowUpRight className="size-3.5 text-rose-600 hidden xs:inline" />
            Expense
          </TabsTrigger>
          <TabsTrigger value="bill" className="gap-1 text-xs sm:text-sm">
            <Receipt className="size-3.5 text-amber-600 hidden xs:inline" />
            Bill
          </TabsTrigger>
          <TabsTrigger value="loan" className="gap-1 text-xs sm:text-sm">
            <Landmark className="size-3.5 text-blue-600 hidden xs:inline" />
            Loan
          </TabsTrigger>
        </TabsList>

        {/* INCOME */}
        <TabsContent value="income" className="pt-3 animate-view-enter">
          <form onSubmit={handleIncomeSubmit} className="space-y-3">
            {/* 1-Tap Quick Fill from Existing Incomes */}
            {savedIncomePresets.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <Sparkles className="size-3 text-primary" />
                  Quick Select Saved Income (1-tap fill)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedIncomePresets.map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      size="xs"
                      variant={
                        incCategory === preset.category && incName === preset.name
                          ? "default"
                          : "outline"
                      }
                      className="h-7 text-xs"
                      onClick={() => {
                        setIncCategory(preset.category);
                        setIncName(preset.name);
                        setIncSource(preset.source);
                        setIncAmount(String(preset.amount));
                        setIncFreq(preset.frequency);
                        setIncAccount(preset.account);
                      }}
                    >
                      {preset.name} ({formatCurrency(preset.amount)})
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Primary Category Dropdown + Amount */}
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
                <Select value={incCategory} onValueChange={(v) => v && setIncCategory(v)}>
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
                <Label htmlFor="inc-name">Label (Optional — defaults to category)</Label>
                <Input
                  id="inc-name"
                  className="h-10 sm:h-9"
                  placeholder={`Defaults to "${incCategory}"`}
                  value={incName}
                  onChange={(e) => setIncName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inc-source">Source / Payer (Optional)</Label>
                <Input
                  id="inc-source"
                  className="h-10 sm:h-9"
                  placeholder="e.g. Employer, Client"
                  value={incSource}
                  onChange={(e) => setIncSource(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                <Label>Status</Label>
                <Select
                  value={incStatus}
                  onValueChange={(v) => v && setIncStatus(v as "received" | "expected")}
                >
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="received">Received</SelectItem>
                    <SelectItem value="expected">Expected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Deposit Account</Label>
                <Select value={incAccount} onValueChange={(v) => v && setIncAccount(v as PaymentAccount)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNTS.map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inc-notes">Notes</Label>
                <Input
                  id="inc-notes"
                  className="h-10 sm:h-9"
                  placeholder="Optional memo..."
                  value={incNotes}
                  onChange={(e) => setIncNotes(e.target.value)}
                />
              </div>
            </div>

            {footerActions("Save Income")}
          </form>
        </TabsContent>

        {/* EXPENSE */}
        <TabsContent value="expense" className="pt-3 animate-view-enter">
          <form onSubmit={handleExpenseSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="exp-title">Description *</Label>
              <Input
                id="exp-title"
                className="h-10 sm:h-9"
                placeholder="e.g. Grocery run, Fuel, Coffee"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="exp-amount">Amount *</Label>
                <Input
                  id="exp-amount"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={expCategory}
                  onValueChange={(v) => v && setExpCategory(v as ExpenseCategory)}
                >
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Date</Label>
                <Input
                  id="exp-date"
                  className="h-10 sm:h-9"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Paid From</Label>
                <Select value={expAccount} onValueChange={(v) => v && setExpAccount(v as PaymentAccount)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNTS.map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-notes">Notes</Label>
              <Textarea
                id="exp-notes"
                rows={2}
                placeholder="Optional receipt details..."
                value={expNotes}
                onChange={(e) => setExpNotes(e.target.value)}
              />
            </div>

            {footerActions("Log Outflow")}
          </form>
        </TabsContent>

        {/* BILL */}
        <TabsContent value="bill" className="pt-3 animate-view-enter">
          <form onSubmit={handleBillSubmit} className="space-y-3">
            {/* 1-Tap Quick Fill from Saved Bills */}
            {savedBillPresets.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <Sparkles className="size-3 text-primary" />
                  Quick Select Saved Bill (1-tap fill)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedBillPresets.map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      size="xs"
                      variant={
                        billCategory === preset.category && billName === preset.name
                          ? "default"
                          : "outline"
                      }
                      className="h-7 text-xs"
                      onClick={() => {
                        setBillCategory(preset.category);
                        setBillName(preset.name);
                        setBillProvider(preset.provider);
                        setBillAmount(String(preset.amount));
                        setBillFreq(preset.frequency);
                        setBillAutoPay(preset.autoPay);
                        setBillAccount(preset.account);
                      }}
                    >
                      {preset.name} ({formatCurrency(preset.amount)})
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Primary Bill Category Dropdown + Amount */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Bill Category *</Label>
                  <button
                    type="button"
                    onClick={() => setShowNewBillCatInput((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Plus className="size-3" />
                    New Category
                  </button>
                </div>
                <Select value={billCategory} onValueChange={(v) => v && setBillCategory(v)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue placeholder="Select bill category" />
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
                <Label htmlFor="bill-amount">Amount Due (₱) *</Label>
                <Input
                  id="bill-amount"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            {showNewBillCatInput && (
              <div className="flex items-center gap-2 rounded-xl border bg-muted/40 p-2">
                <Input
                  className="h-8 text-xs bg-background"
                  placeholder="e.g. Meralco, PLDT Fiber, Maynilad, Rent..."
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bill-name">Label (Optional — defaults to category)</Label>
                <Input
                  id="bill-name"
                  className="h-10 sm:h-9"
                  placeholder={`Defaults to "${billCategory}"`}
                  value={billName}
                  onChange={(e) => setBillName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bill-provider">Provider / Biller (Optional)</Label>
                <Input
                  id="bill-provider"
                  className="h-10 sm:h-9"
                  placeholder="e.g. Meralco, PLDT, BPI"
                  value={billProvider}
                  onChange={(e) => setBillProvider(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="bill-due">Due Date *</Label>
                <Input
                  id="bill-due"
                  className="h-10 sm:h-9"
                  type="date"
                  value={billDueDate}
                  onChange={(e) => setBillDueDate(e.target.value)}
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
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label>Account</Label>
                <Select value={billAccount} onValueChange={(v) => v && setBillAccount(v as PaymentAccount)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNTS.map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3.5 py-2.5">
              <div>
                <p className="text-sm font-medium">Auto-Pay Enabled</p>
                <p className="text-xs text-muted-foreground">Mark if this bill drafts automatically</p>
              </div>
              <Switch checked={billAutoPay} onCheckedChange={setBillAutoPay} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bill-notes">Account # / Notes</Label>
              <Input
                id="bill-notes"
                className="h-10 sm:h-9"
                placeholder="Optional reference number..."
                value={billNotes}
                onChange={(e) => setBillNotes(e.target.value)}
              />
            </div>

            {footerActions("Save Bill")}
          </form>
        </TabsContent>

        {/* LOAN */}
        <TabsContent value="loan" className="pt-3 animate-view-enter">
          <form onSubmit={handleLoanSubmit} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loan-name">Loan Name *</Label>
                <Input
                  id="loan-name"
                  className="h-10 sm:h-9"
                  placeholder="e.g. Auto Loan, Home Mortgage"
                  value={loanName}
                  onChange={(e) => setLoanName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loan-lender">Lender / Bank</Label>
                <Input
                  id="loan-lender"
                  className="h-10 sm:h-9"
                  placeholder="e.g. Chase, BPI, SoFi"
                  value={loanLender}
                  onChange={(e) => setLoanLender(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="loan-principal">Original Principal *</Label>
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
                <Label htmlFor="loan-remaining">Remaining Balance</Label>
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
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label htmlFor="loan-rate">APR (%)</Label>
                <Input
                  id="loan-rate"
                  className="h-10 sm:h-9 tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="5.5"
                  value={loanRate}
                  onChange={(e) => setLoanRate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="loan-monthly">Monthly Payment *</Label>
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
                <Label>Loan Type</Label>
                <Select value={loanType} onValueChange={(v) => v && setLoanType(v as LoanType)}>
                  <SelectTrigger className="w-full h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LOAN_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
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

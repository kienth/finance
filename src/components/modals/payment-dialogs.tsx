"use client";

import React, { useState } from "react";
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
import { useFinance } from "@/context/finance-context";
import { formatCurrency, todayISO } from "@/lib/format";
import type { BillItem, IncomeItem, LoanItem } from "@/types/finance";

interface PayBillDialogProps {
  bill: BillItem | null;
  onClose: () => void;
}

function PayBillForm({ bill, onClose }: { bill: BillItem; onClose: () => void }) {
  const { payBill, state } = useFinance();
  const [amount, setAmount] = useState(String(bill.amount));
  const [date, setDate] = useState(todayISO());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!val || val <= 0) return;
    payBill(bill.id, val, date);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border bg-muted/40 p-3.5 text-xs space-y-1.5">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Biller</span>
          <span className="font-medium">{bill.provider}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Scheduled Amount</span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(bill.amount, state.settings.currency)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pay-bill-amount">Amount Paid</Label>
          <Input
            id="pay-bill-amount"
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pay-bill-date">Payment Date</Label>
          <Input
            id="pay-bill-date"
            className="h-10 sm:h-9"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          Confirm & Log Outflow
        </Button>
      </div>
    </form>
  );
}

export function PayBillDialog({ bill, onClose }: PayBillDialogProps) {
  return (
    <ResponsiveModal
      open={Boolean(bill)}
      onOpenChange={(open) => !open && onClose()}
      title="Record Bill Payment"
      description={
        bill
          ? `Log payment for ${bill.name}. ${
              bill.frequency !== "once"
                ? "The next due date will advance automatically."
                : "This one-time bill will be marked paid."
            }`
          : undefined
      }
      className="sm:max-w-md"
    >
      {bill && <PayBillForm key={bill.id} bill={bill} onClose={onClose} />}
    </ResponsiveModal>
  );
}

interface PayLoanDialogProps {
  loan: LoanItem | null;
  onClose: () => void;
}

function PayLoanForm({ loan, onClose }: { loan: LoanItem; onClose: () => void }) {
  const { logLoanPayment, state } = useFinance();
  const standardAmt = Math.min(loan.monthlyPayment, loan.remainingBalance);
  const extraAmt = Math.min(Number((loan.monthlyPayment * 1.25).toFixed(2)), loan.remainingBalance);
  const [amount, setAmount] = useState(String(standardAmt));
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!val || val <= 0) return;
    logLoanPayment(loan.id, val, date, note.trim() || undefined);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border bg-muted/40 p-3.5 text-xs space-y-1.5">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Remaining Balance</span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(loan.remainingBalance, state.settings.currency)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Standard Monthly</span>
          <span className="font-medium tabular-nums">
            {formatCurrency(loan.monthlyPayment, state.settings.currency)}
          </span>
        </div>
      </div>

      {/* Quick preset chips */}
      <div className="flex flex-wrap gap-1.5">
        <Button
          type="button"
          size="xs"
          variant={Number(amount) === standardAmt ? "default" : "outline"}
          onClick={() => setAmount(String(standardAmt))}
        >
          Standard ({formatCurrency(standardAmt, state.settings.currency)})
        </Button>
        {extraAmt > standardAmt && (
          <Button
            type="button"
            size="xs"
            variant={Number(amount) === extraAmt ? "default" : "outline"}
            onClick={() => setAmount(String(extraAmt))}
          >
            +25% Extra
          </Button>
        )}
        <Button
          type="button"
          size="xs"
          variant={Number(amount) === loan.remainingBalance ? "default" : "outline"}
          onClick={() => setAmount(String(loan.remainingBalance))}
        >
          Pay Off Full
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pay-loan-amount">Payment Amount</Label>
          <Input
            id="pay-loan-amount"
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max={loan.remainingBalance}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pay-loan-date">Payment Date</Label>
          <Input
            id="pay-loan-date"
            className="h-10 sm:h-9"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pay-loan-note">Reference / Note</Label>
        <Input
          id="pay-loan-note"
          className="h-10 sm:h-9"
          placeholder="Optional confirmation #..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          Log Payment
        </Button>
      </div>
    </form>
  );
}

export function PayLoanDialog({ loan, onClose }: PayLoanDialogProps) {
  return (
    <ResponsiveModal
      open={Boolean(loan)}
      onOpenChange={(open) => !open && onClose()}
      title="Log Loan Payment"
      description={
        loan
          ? `Apply a payment toward ${loan.name} (${loan.lender}). Extra payments reduce your remaining principal faster.`
          : undefined
      }
      className="sm:max-w-md"
    >
      {loan && <PayLoanForm key={loan.id} loan={loan} onClose={onClose} />}
    </ResponsiveModal>
  );
}

/* ---------- Edit Modals (Bills, Loans, Incomes) ---------- */

function EditBillForm({ bill, onClose }: { bill: BillItem; onClose: () => void }) {
  const { updateBill, billCategories } = useFinance();
  const [category, setCategory] = useState(bill.category);
  const [name, setName] = useState(bill.name);
  const [provider, setProvider] = useState(bill.provider);
  const [amount, setAmount] = useState(String(bill.amount));
  const [dueDate, setDueDate] = useState(bill.dueDate);
  const [autoPay, setAutoPay] = useState(bill.autoPay);
  const [notes, setNotes] = useState(bill.notes ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!val || val <= 0) return;
    updateBill(bill.id, {
      category,
      name: name.trim() || category,
      provider: provider.trim() || category,
      amount: val,
      dueDate,
      autoPay,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="space-y-1.5">
        <Label>Bill Category</Label>
        <Select value={category} onValueChange={(v) => v && setCategory(v)}>
          <SelectTrigger className="w-full h-10 sm:h-9">
            <SelectValue />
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Label</Label>
          <Input className="h-10 sm:h-9" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Provider</Label>
          <Input className="h-10 sm:h-9" value={provider} onChange={(e) => setProvider(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Amount (₱)</Label>
          <Input
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Due Date</Label>
          <Input className="h-10 sm:h-9" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
        </div>
      </div>
      <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3.5 py-2.5">
        <div>
          <p className="text-sm font-medium">Auto-Pay</p>
          <p className="text-xs text-muted-foreground">Drafts automatically on due date</p>
        </div>
        <Switch checked={autoPay} onCheckedChange={setAutoPay} />
      </div>
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Input className="h-10 sm:h-9" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditBillDialog({ bill, onClose }: { bill: BillItem | null; onClose: () => void }) {
  return (
    <ResponsiveModal
      open={Boolean(bill)}
      onOpenChange={(open) => !open && onClose()}
      title="Edit Bill"
      description="Update bill amount, due date, or auto-pay settings."
      className="sm:max-w-md"
    >
      {bill && <EditBillForm key={bill.id} bill={bill} onClose={onClose} />}
    </ResponsiveModal>
  );
}

function EditLoanForm({ loan, onClose }: { loan: LoanItem; onClose: () => void }) {
  const { updateLoan } = useFinance();
  const [name, setName] = useState(loan.name);
  const [lender, setLender] = useState(loan.lender);
  const [remainingBalance, setRemainingBalance] = useState(String(loan.remainingBalance));
  const [monthlyPayment, setMonthlyPayment] = useState(String(loan.monthlyPayment));
  const [interestRate, setInterestRate] = useState(String(loan.interestRate));
  const [nextDueDate, setNextDueDate] = useState(loan.nextDueDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rem = Number(remainingBalance);
    const mon = Number(monthlyPayment);
    if (!name.trim() || Number.isNaN(rem) || rem < 0 || !mon || mon <= 0) return;
    updateLoan(loan.id, {
      name: name.trim(),
      lender: lender.trim() || "Lender",
      remainingBalance: rem,
      monthlyPayment: mon,
      interestRate: Number(interestRate) || 0,
      nextDueDate,
      status: rem <= 0 ? "paid_off" : "active",
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Loan Name</Label>
          <Input className="h-10 sm:h-9" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label>Lender</Label>
          <Input className="h-10 sm:h-9" value={lender} onChange={(e) => setLender(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Remaining Balance</Label>
          <Input
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={remainingBalance}
            onChange={(e) => setRemainingBalance(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Monthly Payment</Label>
          <Input
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="1"
            value={monthlyPayment}
            onChange={(e) => setMonthlyPayment(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>APR (%)</Label>
          <Input
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={interestRate}
            onChange={(e) => setInterestRate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Next Due Date</Label>
          <Input
            className="h-10 sm:h-9"
            type="date"
            value={nextDueDate}
            onChange={(e) => setNextDueDate(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditLoanDialog({ loan, onClose }: { loan: LoanItem | null; onClose: () => void }) {
  return (
    <ResponsiveModal
      open={Boolean(loan)}
      onOpenChange={(open) => !open && onClose()}
      title="Edit Loan Details"
      description="Adjust remaining balance, APR, monthly installment, or due date."
      className="sm:max-w-md"
    >
      {loan && <EditLoanForm key={loan.id} loan={loan} onClose={onClose} />}
    </ResponsiveModal>
  );
}

function EditIncomeForm({ income, onClose }: { income: IncomeItem; onClose: () => void }) {
  const { updateIncome, incomeCategories } = useFinance();
  const [category, setCategory] = useState(income.category);
  const [name, setName] = useState(income.name);
  const [source, setSource] = useState(income.source);
  const [amount, setAmount] = useState(String(income.amount));
  const [receivedDate, setReceivedDate] = useState(income.receivedDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!val || val <= 0) return;
    updateIncome(income.id, {
      category,
      name: name.trim() || category,
      source: source.trim() || category,
      amount: val,
      receivedDate,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="space-y-1.5">
        <Label>Income Category</Label>
        <Select value={category} onValueChange={(v) => v && setCategory(v)}>
          <SelectTrigger className="w-full h-10 sm:h-9">
            <SelectValue />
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Label</Label>
          <Input className="h-10 sm:h-9" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Source</Label>
          <Input className="h-10 sm:h-9" value={source} onChange={(e) => setSource(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Amount (₱)</Label>
          <Input
            className="h-10 sm:h-9 tabular-nums"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Date</Label>
          <Input
            className="h-10 sm:h-9"
            type="date"
            value={receivedDate}
            onChange={(e) => setReceivedDate(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 pt-3 border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 sm:h-9">
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditIncomeDialog({
  income,
  onClose,
}: {
  income: IncomeItem | null;
  onClose: () => void;
}) {
  return (
    <ResponsiveModal
      open={Boolean(income)}
      onOpenChange={(open) => !open && onClose()}
      title="Edit Income Stream"
      description="Update source, amount, or expected/received date."
      className="sm:max-w-md"
    >
      {income && <EditIncomeForm key={income.id} income={income} onClose={onClose} />}
    </ResponsiveModal>
  );
}

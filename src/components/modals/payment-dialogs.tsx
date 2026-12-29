"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFinance } from "@/context/finance-context";
import { formatCurrency, todayISO } from "@/lib/format";
import type { BillItem, LoanItem } from "@/types/finance";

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
      <div className="rounded-lg bg-muted/60 p-3 text-xs flex justify-between">
        <span className="text-muted-foreground">Scheduled Amount</span>
        <span className="font-semibold">
          {formatCurrency(bill.amount, state.settings.currency)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pay-bill-amount">Amount Paid</Label>
          <Input
            id="pay-bill-amount"
            type="number"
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
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Confirm & Log Outflow</Button>
      </DialogFooter>
    </form>
  );
}

export function PayBillDialog({ bill, onClose }: PayBillDialogProps) {
  return (
    <Dialog open={Boolean(bill)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Bill Payment</DialogTitle>
          <DialogDescription>
            {bill
              ? `Log payment for ${bill.name} (${bill.provider}). ${
                  bill.frequency !== "once"
                    ? "The next due date will advance automatically."
                    : "This one-time bill will be marked paid."
                }`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {bill && <PayBillForm key={bill.id} bill={bill} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

interface PayLoanDialogProps {
  loan: LoanItem | null;
  onClose: () => void;
}

function PayLoanForm({ loan, onClose }: { loan: LoanItem; onClose: () => void }) {
  const { logLoanPayment, state } = useFinance();
  const [amount, setAmount] = useState(
    String(Math.min(loan.monthlyPayment, loan.remainingBalance))
  );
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
      <div className="rounded-lg bg-muted/60 p-3 text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Remaining Balance</span>
          <span className="font-semibold">
            {formatCurrency(loan.remainingBalance, state.settings.currency)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Standard Monthly Payment</span>
          <span className="font-medium">
            {formatCurrency(loan.monthlyPayment, state.settings.currency)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pay-loan-amount">Payment Amount</Label>
          <Input
            id="pay-loan-amount"
            type="number"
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
          placeholder="Optional confirmation #..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Log Payment</Button>
      </DialogFooter>
    </form>
  );
}

export function PayLoanDialog({ loan, onClose }: PayLoanDialogProps) {
  return (
    <Dialog open={Boolean(loan)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log Loan Payment</DialogTitle>
          <DialogDescription>
            {loan
              ? `Apply a payment toward ${loan.name} (${loan.lender}). Extra payments reduce your remaining balance faster.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {loan && <PayLoanForm key={loan.id} loan={loan} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

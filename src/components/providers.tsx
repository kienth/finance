"use client";

import React from "react";
import { ThemeProvider } from "next-themes";
import { FinanceProvider } from "@/context/finance-context";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <FinanceProvider>
        {children}
        <Toaster richColors position="bottom-right" />
      </FinanceProvider>
    </ThemeProvider>
  );
}

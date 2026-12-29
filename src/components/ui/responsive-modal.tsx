"use client";

import React from "react";
import { cn } from "cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";

interface ResponsiveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Renders a centered Dialog on tablet/desktop (>= 640px) and a thumb-friendly
 * bottom Sheet with drag indicator on mobile (< 640px).
 */
export function ResponsiveModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: ResponsiveModalProps) {
  const isDesktop = useMediaQuery("(min-width: 640px)");

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl p-6 shadow-xl",
            className
          )}
        >
          <DialogHeader className="pb-1">
            <DialogTitle className="text-lg font-semibold tracking-tight">{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          "max-h-[90dvh] rounded-t-2xl px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] gap-3 overflow-y-auto",
          className
        )}
      >
        <div className="mx-auto mb-1 h-1.5 w-12 shrink-0 rounded-full bg-muted-foreground/25" />
        <SheetHeader className="p-0 pr-8 text-left">
          <SheetTitle className="text-base font-semibold tracking-tight">{title}</SheetTitle>
          {description && <SheetDescription className="text-xs">{description}</SheetDescription>}
        </SheetHeader>
        <div className="pt-1">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { formatRelativeDue } from "@/lib/format";
import type { DueUrgency } from "@/types/finance";

export function UrgencyBadge({
  urgency,
  daysUntilDue,
}: {
  urgency: DueUrgency;
  daysUntilDue: number;
}) {
  const label = formatRelativeDue(daysUntilDue);

  if (urgency === "overdue") {
    return (
      <Badge variant="destructive" className="font-medium">
        {label}
      </Badge>
    );
  }
  if (urgency === "today") {
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 font-medium">
        {label}
      </Badge>
    );
  }
  if (urgency === "soon") {
    return (
      <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30 font-medium">
        {label}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="font-medium">
      {label}
    </Badge>
  );
}

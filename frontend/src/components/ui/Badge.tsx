import React from "react";
import { cn } from "@/utils/cn";

type BadgeVariant = "default" | "blue" | "violet" | "emerald" | "amber" | "slate" | "red";

const styles: Record<BadgeVariant, string> = {
  default: "bg-slate-100/90 text-slate-700 border-slate-200/80",
  blue: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
  violet: "bg-violet-50 text-violet-700 border-violet-200/70",
  emerald: "bg-teal-50 text-teal-700 border-teal-200/70",
  amber: "bg-amber-50 text-amber-700 border-amber-200/70",
  slate: "bg-slate-100/80 text-slate-600 border-slate-200/80",
  red: "bg-rose-50 text-rose-700 border-rose-200/70",
};

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

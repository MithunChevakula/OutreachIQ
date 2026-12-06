import { cn } from "@/utils/cn";

export function Progress({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-slate-100",
        className
      )}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 transition-all duration-500"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

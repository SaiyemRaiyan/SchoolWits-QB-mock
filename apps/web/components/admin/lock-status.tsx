import { Eye, EyeOff, Lock } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Hidden / Partly shown / Shown, for `shown` of `total` worked solutions or
 * videos. Nothing to lock reads as a dash.
 */
export function LockStatus({ shown, total, className }: { shown: number; total: number; className?: string }) {
  if (total === 0) return <span className={cn("text-ink-muted", className)}>—</span>;
  const state = shown === 0 ? "hidden" : shown === total ? "shown" : "partly";
  const Icon = state === "hidden" ? Lock : state === "shown" ? Eye : EyeOff;
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap",
        state === "hidden" && "bg-chip text-ink-muted",
        state === "partly" && "bg-marker/25 text-ink",
        state === "shown" && "bg-ok/15 text-ok",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {state === "hidden" ? "Hidden" : state === "shown" ? "Shown" : "Partly shown"}
      <span className="font-code font-normal opacity-80">
        {shown}/{total}
      </span>
    </span>
  );
}

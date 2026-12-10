import { AlertTriangle, ShieldAlert } from "lucide-react";

import type { ParseWarning } from "@/lib/api";
import { cn } from "@/lib/utils";

// Same codes as packages/parser/src/latex/guard.ts.
const SERIOUS = ["unsupported-layout", "garbled-text"];

/** Warnings are shown, never suppressed: a marks mismatch is far cheaper to
    fix before saving than after. Nothing here stops a save; a file whose text
    or maths is probably wrong just looks different from one to glance over. */
export function WarningsList({ warnings }: { warnings: ParseWarning[] }) {
  if (!warnings.length) return null;
  const serious = warnings.some((w) => SERIOUS.includes(w.code));
  const Icon = serious ? ShieldAlert : AlertTriangle;

  return (
    <section
      role={serious ? "alert" : "status"}
      className={cn(
        "grid gap-3 rounded-[16px] p-5 text-ink",
        serious ? "bg-bad/10" : "bg-marker/15",
      )}
    >
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Icon className={cn("size-5", serious ? "text-bad" : "text-ink")} />
        {serious
          ? "Check before saving: some of this will be wrong"
          : `${warnings.length} thing${warnings.length === 1 ? "" : "s"} to check`}
      </h2>
      <ul className="grid max-h-80 gap-3 overflow-y-auto pr-1 text-[15px] [scrollbar-color:var(--edge)_transparent] [scrollbar-width:thin]">
        {warnings.map((w, i) => (
          <li key={i} className="flex gap-2.5">
            <code className="h-fit shrink-0 rounded-md bg-page px-1.5 py-0.5 font-code text-[12px]">
              {w.code}
            </code>
            <span>{w.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

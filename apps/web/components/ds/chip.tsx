import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * A filter or choice chip. Selected chips take the marker (yellow): yellow
 * is for filters and active markers only (DESIGN.md, rule 3). 40px tall,
 * inside a 48px row, so the tap target stays 48px.
 */
export function Chip({
  selected = false,
  className,
  ...rest
}: { selected?: boolean } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border px-4 font-ui text-[15px] font-medium text-ink transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        "disabled:cursor-default disabled:opacity-40",
        selected ? "border-transparent bg-marker" : "border-edge bg-page hover:bg-chip",
        className,
      )}
      {...rest}
    />
  );
}

/** A paper or subject code: always mono, never translated or restyled. */
export function Code({ className, ...rest }: ComponentProps<"span">) {
  return <span className={cn("font-code text-[0.85em] font-medium tracking-tight", className)} {...rest} />;
}

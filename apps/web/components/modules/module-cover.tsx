import type { Module } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Prices are in BDT only (DESIGN.md). */
export function priceLabel(m: Pick<Module, "premium" | "price">): string {
  return m.premium && m.price > 0 ? `৳${m.price.toLocaleString()}` : "Free";
}

/** Ruled answer-booklet lines: neutral hairlines every 24px, never a colour. */
const RULED = {
  backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 23px, var(--line) 23px 24px)",
  backgroundPosition: "0 12px",
};

/**
 * A module's cover, drawn as an answer booklet from its own data: subject,
 * price, and the title with a marker stroke under it, never an image
 * (DESIGN.md). Every cover is the same paper, so the title is what tells
 * them apart.
 */
export function ModuleCover({ module: m, size = "card", className }: { module: Module; size?: "card" | "thumb"; className?: string }) {
  const thumb = size === "thumb";
  if (thumb) {
    return (
      <div
        aria-hidden="true"
        className={cn("relative flex size-20 shrink-0 items-end overflow-hidden rounded-[12px] border border-line bg-page p-2", className)}
        style={RULED}
      >
        <span className="absolute inset-y-0 left-4 w-px bg-marker" />
        <span className="relative font-code text-[13px] font-semibold text-brand">{m.subject.slice(0, 4) || "Mix"}</span>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "relative flex aspect-[16/10] flex-col justify-between overflow-hidden rounded-2xl border border-line bg-page p-5 pl-10",
        "shadow-[0_8px_24px_-16px_color-mix(in_srgb,var(--ink)_35%,transparent)] transition-transform duration-200 ease-out group-hover:-translate-y-1",
        className,
      )}
      style={RULED}
    >
      {/* The booklet's margin rule, in marker yellow. */}
      <span aria-hidden="true" className="absolute inset-y-0 left-6 w-px bg-marker" />
      <div className="relative flex items-center justify-between gap-3 text-[13px]">
        <span className="truncate font-semibold text-ink-muted">{m.subject || "Mixed subjects"}</span>
        <span className="shrink-0 font-code font-semibold text-ink">{priceLabel(m)}</span>
      </div>
      <p className="relative line-clamp-3 font-display text-2xl leading-snug font-semibold text-ink">
        <span className="box-decoration-clone bg-[linear-gradient(transparent_62%,color-mix(in_srgb,var(--marker)_70%,transparent)_62%)] px-0.5">
          {m.title}
        </span>
      </p>
    </div>
  );
}

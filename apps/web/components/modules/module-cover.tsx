import type { Module } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Prices are in BDT only (DESIGN.md). */
export function priceLabel(m: Pick<Module, "premium" | "price">): string {
  return m.premium && m.price > 0 ? `৳${m.price.toLocaleString()}` : "Free";
}

/**
 * A module's cover, generated from its own data (title, subject, a tint
 * from its id), never an image (DESIGN.md). The tint is data, not a brand
 * colour, so it is computed here rather than taken from a token.
 */
export function ModuleCover({ module: m, size = "card", className }: { module: Module; size?: "card" | "thumb"; className?: string }) {
  const hue = (m.id * 47) % 360;
  const thumb = size === "thumb";
  return (
    <div
      className={cn(
        "relative flex flex-col justify-between overflow-hidden",
        thumb ? "size-20 shrink-0 rounded-[12px] p-2" : "aspect-[16/10] rounded-2xl p-5 transition-transform duration-300 group-hover:-translate-y-1",
        className,
      )}
      style={{ background: `linear-gradient(140deg, hsl(${hue} 70% 62%), hsl(${(hue + 40) % 360} 75% 45%))` }}
    >
      {!thumb && (
        <>
          <span className="self-start rounded-full bg-white/90 px-3 py-1 text-[13px] font-bold text-ink">{priceLabel(m)}</span>
          <p className="line-clamp-3 text-2xl leading-tight font-extrabold tracking-tight text-white">{m.title}</p>
        </>
      )}
      <span
        aria-hidden="true"
        className={cn(
          "absolute font-code leading-none font-semibold text-white/25",
          thumb ? "right-1 bottom-0 text-[40px]" : "-right-4 -bottom-8 text-[120px] text-white/15",
        )}
      >
        {m.subject.slice(0, 2)}
      </span>
    </div>
  );
}

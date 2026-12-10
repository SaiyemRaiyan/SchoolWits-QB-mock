import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The "chunky pressable" button (docs/design/DESIGN.md, rule 8): filled,
 * with a darker bottom edge that compresses when pressed. The edge is a
 * hard 4px box-shadow, not a drop shadow; pressing moves the button down
 * onto it.
 *
 *   primary    the one main action on a screen
 *   secondary  a second action beside it
 *   quiet      text-only, for actions that should not compete
 */
type Variant = "primary" | "secondary" | "quiet";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[12px] font-ui font-semibold whitespace-nowrap select-none " +
  "transition-[transform,box-shadow] duration-75 ease-out " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand " +
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white shadow-[0_4px_0_var(--brand-edge)] active:translate-y-1 active:shadow-[0_0_0_var(--brand-edge)]",
  secondary:
    "bg-chip text-brand shadow-[0_4px_0_var(--chip-edge)] active:translate-y-1 active:shadow-[0_0_0_var(--chip-edge)]",
  quiet: "bg-transparent text-brand hover:bg-brand-tint active:bg-chip",
};

// 48px is the smallest tap target the design allows.
const sizes: Record<Size, string> = {
  md: "h-12 px-5 text-base",
  lg: "h-14 px-7 text-lg",
};

export function pressButtonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  // The edge sits under the button, so the button keeps room for it.
  return cn(base, variants[variant], sizes[size], variant !== "quiet" && "mb-1", className);
}

type Common = { variant?: Variant; size?: Size; className?: string; children: ReactNode };

export function PressButton({
  variant,
  size,
  className,
  ...rest
}: Common & Omit<ComponentProps<"button">, "className">) {
  return <button type="button" className={pressButtonClass(variant, size, className)} {...rest} />;
}

/** The same button as a link: for navigation, so it is a real <a>. */
export function PressLink({
  variant,
  size,
  className,
  ...rest
}: Common & Omit<ComponentProps<typeof Link>, "className">) {
  return <Link className={pressButtonClass(variant, size, className)} {...rest} />;
}

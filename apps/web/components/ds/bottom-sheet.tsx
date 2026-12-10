"use client";

import type { ReactNode } from "react";

import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * shadcn's Sheet from the bottom, in the design system's tokens. Used for
 * the question grid and phone-sized pickers (DESIGN.md: "Mobile uses a
 * bottom sheet"). On a wide screen it narrows to a centred panel.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          "mx-auto max-h-[85vh] w-full gap-0 rounded-t-[20px] border-line bg-page font-ui text-ink shadow-none md:max-w-[560px]",
          className,
        )}
      >
        <SheetHeader className="border-b border-line px-5 py-4">
          <SheetTitle className="font-ui text-lg font-semibold text-ink">{title}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <SheetFooter className="border-t border-line px-5 pt-3 pb-4">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

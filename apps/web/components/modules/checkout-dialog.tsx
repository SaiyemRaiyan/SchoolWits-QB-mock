"use client";

import { PressButton } from "@/components/ds/press-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Module } from "@/lib/api";

import { priceLabel } from "./module-cover";

type CheckoutDialogProps = {
  module: Module | null;
  onClose: () => void;
  onConfirm: () => void;
};

/** A mock checkout: the purchase flag lives in this browser only. shadcn's
    Dialog in the design system's tokens. */
export function CheckoutDialog({ module, onClose, onConfirm }: CheckoutDialogProps) {
  return (
    <Dialog open={Boolean(module)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="rounded-[20px] border-line bg-page font-ui text-ink shadow-none sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-ui text-xl font-semibold text-ink">Unlock “{module?.title}”</DialogTitle>
          <DialogDescription className="text-[15px] text-ink-muted">
            One-time purchase. Unlocks all {module?.questionUids.length} questions with mark schemes and worked
            solutions, on this device.
          </DialogDescription>
        </DialogHeader>

        <p className="text-[32px] font-semibold text-ink">{module && priceLabel(module)}</p>
        <p className="rounded-[12px] bg-brand-tint p-3 text-sm text-ink-muted">
          Demo checkout: no real payment is taken. Connect a payment provider before selling.
        </p>

        <DialogFooter className="gap-3 border-0 bg-transparent">
          <PressButton variant="secondary" onClick={onClose}>
            Cancel
          </PressButton>
          <PressButton onClick={onConfirm}>Confirm demo purchase</PressButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

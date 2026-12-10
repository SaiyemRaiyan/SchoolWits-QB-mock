"use client";

import { useCallback, useEffect, useState } from "react";

import { AdminHeader } from "@/components/admin/admin-shell";
import { ModuleBuilder } from "@/components/modules/module-builder";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteModule, getAllModules, type Module } from "@/lib/api";

/** Admin only; AdminShell gates it. */
export function BuilderClient() {
  const [modules, setModules] = useState<Module[] | null>(null);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);

  const refresh = useCallback(() => {
    getAllModules().then(setModules, (err) => {
      console.error("Modules: could not load:", err);
      setModules([]);
    });
  }, []);
  useEffect(refresh, [refresh]);

  return (
    <div className="max-w-6xl text-ink">
      <AdminHeader
        title="Modules"
        description="Build a question pack from the bank, set its price, and edit a question's copy for that pack only."
      />
      <ModuleBuilder modules={modules ?? []} onSaved={refresh} onDelete={setPendingDelete} />

      <AlertDialog open={pendingDelete !== null} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this module?</AlertDialogTitle>
            <AlertDialogDescription>
              The underlying questions stay in the bank. Any values edited for this module are lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (pendingDelete !== null) await deleteModule(pendingDelete);
                setPendingDelete(null);
                refresh();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

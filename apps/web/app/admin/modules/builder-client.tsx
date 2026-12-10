"use client";

import { useCallback, useEffect, useState } from "react";

import { AdminGate } from "@/components/modules/admin-gate";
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
import { useAuth } from "@/hooks/use-auth";
import { deleteModule, getAllModules, type Module } from "@/lib/api";

/** Admin only, and still on the old theme until the admin pages are restyled. */
export function BuilderClient() {
  const { admin } = useAuth();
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
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 text-ink md:px-8 md:py-10">
      <h1 className="mb-6 text-[32px] leading-tight font-bold text-ink">Module builder</h1>
      {admin ? (
        <ModuleBuilder modules={modules ?? []} onSaved={refresh} onDelete={setPendingDelete} />
      ) : (
        <AdminGate />
      )}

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
    </main>
  );
}

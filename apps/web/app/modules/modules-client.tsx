"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { QueryLink } from "@/components/browse/query-link";
import { Chip } from "@/components/ds/chip";
import { SiteFooter } from "@/components/ds/site-footer";
import { AppBar } from "@/components/ds/app-bar";
import { CheckoutDialog } from "@/components/modules/checkout-dialog";
import { ModuleCover, priceLabel } from "@/components/modules/module-cover";
import { ModuleDetail } from "@/components/modules/module-detail";
import { useAuth } from "@/hooks/use-auth";
import { useUrlState } from "@/hooks/use-url-state";
import { getAllModules, isPurchased, markPurchased, type Module } from "@/lib/api";

type Filter = "all" | "free" | "owned";

/**
 * The modules storefront, and one module at /modules?module=ID (a link you
 * can share). The builder is admin-only at /admin/modules.
 */
export function ModulesClient() {
  const [params, setParams] = useUrlState();
  const { admin } = useAuth();
  const [modules, setModules] = useState<Module[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [checkout, setCheckout] = useState<Module | null>(null);
  // Purchases live in localStorage; a bump re-reads them.
  const [purchaseTick, setPurchaseTick] = useState(0);

  useEffect(() => {
    getAllModules().then(setModules, (err) => {
      console.error("Modules: could not load:", err);
      setFailed(true);
    });
  }, []);

  const query = params.get("q") ?? "";
  const filter = (params.get("filter") as Filter | null) ?? "all";
  const subject = params.get("subject") ?? "";
  const openId = Number(params.get("module")) || null;

  const owns = useMemo(() => {
    void purchaseTick;
    return (m: Module) => !m.premium || m.price <= 0 || isPurchased(m.id);
  }, [purchaseTick]);

  const all = modules ?? [];
  const subjects = [...new Set(all.map((m) => m.subject).filter(Boolean))].sort();
  const anyOwned = all.some((m) => m.premium && isPurchased(m.id));
  const term = query.trim().toLowerCase();
  const shown = all.filter((m) => {
    if (term && !`${m.title} ${m.subject} ${m.topicLabel}`.toLowerCase().includes(term)) return false;
    if (subject && m.subject !== subject) return false;
    if (filter === "free") return !m.premium || m.price <= 0;
    if (filter === "owned") return m.premium && isPurchased(m.id);
    return true;
  });
  const opened = openId ? all.find((m) => m.id === openId) : undefined;

  return (
    <>
      <AppBar />
      <main className="mx-auto min-h-[calc(100svh-4rem)] w-full max-w-6xl flex-1 px-4 pt-6 pb-16 md:px-6 md:pt-10">
        {failed ? (
          <p className="py-16 text-center text-[17px] text-ink-muted">Could not load modules. Please refresh the page.</p>
        ) : modules === null ? (
          <div className="grid gap-4" aria-busy="true">
            <div className="h-10 w-48 animate-pulse rounded-lg bg-chip" />
            <div className="h-64 animate-pulse rounded-[16px] bg-chip" />
            <span className="sr-only">Loading modules.</span>
          </div>
        ) : openId ? (
          opened ? (
            <ModuleDetail module={opened} owned={owns(opened)} onUnlock={() => setCheckout(opened)} />
          ) : (
            <div className="py-16 text-center">
              <p className="text-[17px] text-ink-muted">That module does not exist any more.</p>
              <QueryLink href="/modules" className="mt-4 inline-flex h-12 items-center text-[15px] font-semibold text-brand">
                ← All modules
              </QueryLink>
            </div>
          )
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-0 flex-1">
                <h1 className="text-[32px] leading-tight font-semibold text-ink">Modules</h1>
                <p className="mt-1 max-w-2xl text-[17px] text-ink-muted">
                  Questions on one topic, gathered from many papers into a single set to practise, with mark schemes.
                  Worked solutions are coming soon.
                </p>
              </div>
              {admin && (
                <Link href="/admin/modules" className="flex h-12 items-center rounded-lg px-3 text-[15px] font-semibold text-brand hover:bg-brand-tint">
                  Build modules
                </Link>
              )}
            </div>

            <div className="mt-6 flex h-14 items-center gap-3 rounded-[12px] border-2 border-edge px-4 focus-within:border-brand">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-muted" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4" />
              </svg>
              <input
                type="search"
                aria-label="Search modules"
                placeholder="Topic or subject"
                value={query}
                onChange={(e) => setParams({ q: e.target.value })}
                className="h-full min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-muted"
              />
            </div>

            <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Filter modules">
              <Chip selected={filter === "all" && !subject} onClick={() => setParams({ filter: null, subject: null })} className="shrink-0">
                All
              </Chip>
              <Chip selected={filter === "free"} onClick={() => setParams({ filter: filter === "free" ? null : "free" })} className="shrink-0">
                Free
              </Chip>
              {anyOwned && (
                <Chip selected={filter === "owned"} onClick={() => setParams({ filter: filter === "owned" ? null : "owned" })} className="shrink-0">
                  Owned
                </Chip>
              )}
              {subjects.length > 1 &&
                subjects.map((s) => (
                  <Chip key={s} selected={subject === s} onClick={() => setParams({ subject: subject === s ? null : s })} className="shrink-0">
                    {s}
                  </Chip>
                ))}
            </div>

            <p className="mt-6 text-[15px] text-ink-muted" aria-live="polite">
              {shown.length} module{shown.length === 1 ? "" : "s"}
            </p>

            {shown.length ? (
              <ul className="mt-3 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((m) => (
                  <li key={m.id}>
                    <ModuleTile module={m} owned={owns(m)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-12 text-center text-[15px] text-ink-muted">
                {all.length ? "No modules match. Try another topic or clear the filters." : "No modules yet."}
              </p>
            )}
          </>
        )}
      </main>
      <SiteFooter />

      <CheckoutDialog
        module={checkout}
        onClose={() => setCheckout(null)}
        onConfirm={() => {
          if (checkout) markPurchased(checkout.id);
          setCheckout(null);
          setPurchaseTick((n) => n + 1);
        }}
      />
    </>
  );
}

/** A row with a small cover on a phone, an unboxed card with a big cover above. */
function ModuleTile({ module: m, owned }: { module: Module; owned: boolean }) {
  const count = m.questionUids.length;
  return (
    <QueryLink
      href={`/modules?module=${m.id}`}
      className="group flex gap-4 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:block"
    >
      <ModuleCover module={m} size="thumb" className="sm:hidden" />
      <ModuleCover module={m} className="hidden sm:flex" />
      <span className="block min-w-0 flex-1 sm:mt-3">
        <span className="block text-[17px] leading-snug font-semibold text-ink group-hover:text-brand">{m.title}</span>
        <span className="mt-0.5 block text-[15px] text-ink-muted">
          {m.subject || "All subjects"} · {count} question{count === 1 ? "" : "s"}
        </span>
        <span className="mt-1 block text-[15px] font-semibold text-ink sm:hidden">{owned && m.premium ? "Owned" : priceLabel(m)}</span>
        {owned && m.premium && <span className="mt-1 hidden text-[15px] font-semibold text-ok sm:block">Owned</span>}
      </span>
    </QueryLink>
  );
}

"use client";

import { BookOpen, LayoutDashboard, Layers, Lock, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { AppBar } from "@/components/ds/app-bar";
import { AdminGate } from "@/components/modules/admin-gate";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

export const ADMIN_SECTIONS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/uploads", label: "Uploads", icon: Upload },
  { href: "/admin/modules", label: "Modules", icon: Layers },
  { href: "/admin/subjects", label: "Subjects", icon: BookOpen },
  { href: "/admin/locked", label: "Locked content", icon: Lock },
] as const;

/**
 * Every admin page: the app bar, the section nav (a side column on desktop,
 * a row of tabs on mobile) and the sign-in gate. The gate is presentation
 * only; every /api/admin route checks again.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const { admin, loading } = useAuth();
  const current = (href: string) => (href === "/admin" ? pathname === "/admin" || pathname === "/admin/" : pathname.startsWith(href));

  return (
    <div className="flex min-h-dvh flex-col bg-page font-ui text-ink">
      <AppBar />
      <div className="flex flex-1 flex-col lg:flex-row">
        <nav
          aria-label="Admin"
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-4 py-2 lg:sticky lg:top-[72px] lg:h-[calc(100dvh-72px)] lg:w-[240px] lg:flex-col lg:border-r lg:border-b-0 lg:px-3 lg:py-6"
        >
          <p className="hidden px-3 pb-2 text-[13px] font-semibold text-ink-muted lg:block">Admin</p>
          {ADMIN_SECTIONS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={current(href) ? "page" : undefined}
              className={cn(
                "flex h-11 shrink-0 items-center gap-3 rounded-[10px] px-3 text-[15px] font-semibold whitespace-nowrap transition-colors",
                current(href) ? "bg-brand text-page" : "text-ink-muted hover:bg-brand-tint hover:text-ink",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <main className="w-full min-w-0 flex-1 px-4 pt-6 pb-16 md:px-8 md:pt-8">
          {loading ? (
            <p className="text-ink-muted">Checking your account…</p>
          ) : admin ? (
            children
          ) : (
            <AdminGate />
          )}
        </main>
      </div>
    </div>
  );
}

/** The title block every admin page opens with. */
export function AdminHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[32px] leading-tight font-semibold text-ink">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-[17px] text-ink-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

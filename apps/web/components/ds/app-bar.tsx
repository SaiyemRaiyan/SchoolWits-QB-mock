"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

import { AccountMenu } from "./account-menu";

const LINKS = [
  { href: "/browse", label: "Papers", adminOnly: false },
  { href: "/modules", label: "Modules", adminOnly: false },
  { href: "/admin", label: "Admin", adminOnly: true },
];

/**
 * The top bar of the app pages (DesktopBrowse board): logo, the page's
 * search in the middle, Papers and Modules. 72px on desktop. The landing
 * page keeps SiteNav with its call to action; inside the app there is
 * nothing to sell, so no button. Admin shows for admins; Sign in is
 * quiet, since students never need an account.
 */
export function AppBar({ search }: { search?: ReactNode }) {
  const pathname = usePathname();
  const { user, admin } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page font-ui">
      <div className="flex h-16 items-center gap-4 px-4 md:h-[72px] md:px-6">
        <Link href="/" aria-label="School Wits home" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <Image src="/img/logo.jpg" alt="" width={32} height={32} className="size-8 rounded-lg object-cover" priority />
          <span className="hidden text-[17px] font-display font-semibold tracking-tight text-ink sm:inline">School Wits</span>
        </Link>
        <div className="hidden min-w-0 flex-1 md:block md:max-w-md">{search}</div>
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          {LINKS.filter((l) => !l.adminOnly || admin).map((l) => {
            const active = pathname?.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center rounded-lg px-3 text-[15px] font-semibold transition-colors",
                  active ? "text-brand" : "text-ink-muted hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            );
          })}
          <AccountMenu user={user} admin={admin} />
        </nav>
      </div>
    </header>
  );
}

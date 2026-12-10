"use client";

import { LogOut } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AuthUser } from "@/hooks/use-auth";
import { signInWithGoogle, signOut } from "@/lib/api";

/**
 * Sign in, or the signed-in account with Sign out. Students never need an
 * account; this is mainly for admins, so it stays quiet: a text button, or
 * the avatar once signed in. shadcn's DropdownMenu in the design tokens.
 */
export function AccountMenu({ user, admin }: { user: AuthUser | null; admin: boolean }) {
  if (!user) {
    return (
      <button
        type="button"
        onClick={() => void signInWithGoogle()}
        className="flex h-12 items-center rounded-lg px-3 text-[15px] font-semibold text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
      >
        Sign in
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        className="flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-brand"
      >
        <Avatar className="size-9">
          <AvatarImage src={user.avatarUrl} alt="" />
          <AvatarFallback className="bg-chip text-xs font-semibold text-brand">{initials(user.name || user.email)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 font-ui">
        {/* DropdownMenuLabel renders Base UI's GroupLabel, which must sit in a Group. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="grid gap-0.5 px-2 py-1.5">
            <span className="truncate text-[15px] font-semibold text-ink">{user.name}</span>
            <span className="truncate text-sm font-normal text-ink-muted">{user.email}</span>
            <span className="mt-1 w-fit rounded-full bg-chip px-2 py-0.5 text-xs font-semibold text-brand">
              {admin ? "Admin" : "Student"}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={async () => {
            await signOut();
            // Admin status is read at load, so a reload is simpler than
            // re-deriving every gated panel on the page.
            window.location.reload();
          }}
        >
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Two letters from a name, or one from an email. */
function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0]?.[0] ?? "?").toUpperCase();
}

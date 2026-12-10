"use client";

import type { ComponentProps } from "react";

import { pushQuery } from "@/hooks/use-url-state";

/**
 * A link to another view of the page it is on (/browse -> /browse?code=...).
 * A real <a>, so it opens in a new tab and reads as a link, but a plain click
 * stays on the page and only changes the query string.
 */
export function QueryLink({ href, onClick, ...rest }: ComponentProps<"a"> & { href: string }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        pushQuery(href);
      }}
      {...rest}
    />
  );
}

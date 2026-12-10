/** The nav as data, so a new page is one entry rather than an edit in every file. */
export const NAV_ITEMS = [
  { href: "/", label: "Home", adminOnly: false },
  { href: "/browse", label: "Browse", adminOnly: false },
  { href: "/modules", label: "Modules", adminOnly: false },
  { href: "/upload", label: "Upload", adminOnly: true },
] as const;

/** Routes whose old dark header carries a search box. Browse moved to the design system and has its own. */
export const SEARCH_ROUTES: string[] = [];

export const SITE = {
  name: "School Wits",
  tagline: "Question Bank",
  logo: "/img/logo.jpg",
} as const;

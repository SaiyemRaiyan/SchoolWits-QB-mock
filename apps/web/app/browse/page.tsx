import { BrowseClient } from "./browse-client";

import type { Metadata } from "next";

const description =
  "Browse Cambridge O Level and IGCSE past papers by subject code, then filter by paper, variant, year and session. " +
  "Search every question as text.";

export const metadata: Metadata = {
  title: "Browse past papers by subject",
  description,
  alternates: { canonical: "/browse" },
  openGraph: { title: "Browse past papers by subject · School Wits", description, url: "/browse" },
};

export default function BrowsePage() {
  return <BrowseClient />;
}

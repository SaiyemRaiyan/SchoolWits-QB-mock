/* =====================================================================
   The site's public identity, for metadata, the share image, robots.txt,
   sitemap.xml and structured data. Not a secret.
   ===================================================================== */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://schoolwits.com").replace(/\/+$/, "");

export const SITE_NAME = "School Wits";

export const SITE_TITLE = "School Wits · Cambridge past papers and mark schemes";

export const SITE_DESCRIPTION =
  "Cambridge O Level and IGCSE past papers as clean, searchable text, with every mark scheme one tap away. " +
  "Find questions by subject code, paper, year, session and topic. Free, no account needed.";

export const SITE_KEYWORDS = [
  "Cambridge past papers",
  "O Level past papers",
  "IGCSE past papers",
  "mark schemes",
  "topical past papers",
  "Physics 5054",
  "Chemistry 5070",
  "Biology 5090",
  "Additional Mathematics 4037",
  "Mathematics D 4024",
  "Bangladesh",
];

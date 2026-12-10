import { PaperClient } from "./paper-client";

import type { Metadata } from "next";

const description = "A Cambridge past paper, question by question, with its mark scheme beside it.";

/* One page serves every paper (?key=), so the paper's own name is set in
   the browser once it loads (paper-client.tsx). */
export const metadata: Metadata = {
  title: "Past paper",
  description,
  openGraph: { title: "Past paper · School Wits", description },
};

export default function PaperPage() {
  return <PaperClient />;
}

import { ModulesClient } from "./modules-client";

import "@/styles/question-content.css";
import "katex/dist/katex.min.css";

import type { Metadata } from "next";

const description =
  "Topic packs built from Cambridge past papers: questions on one topic gathered from many papers into a single set to practise, with mark schemes.";

export const metadata: Metadata = {
  title: "Modules: topic packs from past papers",
  description,
  alternates: { canonical: "/modules" },
  openGraph: { title: "Modules: topic packs from past papers · School Wits", description, url: "/modules" },
};

export default function ModulesPage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-page font-ui text-ink">
      <ModulesClient />
    </div>
  );
}

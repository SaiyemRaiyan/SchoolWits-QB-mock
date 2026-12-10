import { BuilderClient } from "./builder-client";

import "@/styles/question-content.css";
import "katex/dist/katex.min.css";

export const metadata = { title: "Module builder · School Wits Question Bank", robots: { index: false } };

export default function ModuleBuilderPage() {
  return <BuilderClient />;
}

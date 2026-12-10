import "@/styles/question-content.css";
import "katex/dist/katex.min.css";

/** Browse and the paper viewer: the light design system, no dark shell. */
export default function BrowseLayout({ children }: LayoutProps<"/browse">) {
  return <div className="flex min-h-screen flex-1 flex-col bg-page font-ui text-ink">{children}</div>;
}

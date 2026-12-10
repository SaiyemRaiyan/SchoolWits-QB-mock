import { AdminShell } from "@/components/admin/admin-shell";

import "@/styles/question-content.css";
import "katex/dist/katex.min.css";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}

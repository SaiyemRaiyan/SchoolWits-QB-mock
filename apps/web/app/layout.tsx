import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import "./globals.css";

/* The design system's two families (docs/design/DESIGN.md): Inter for
   everything, JetBrains Mono for paper codes and [marks]. Loaded through
   next/font so they are self-hosted at build time: no third-party request
   on page load. styles/tokens.css reads the CSS variables. */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "School Wits · Cambridge Question Bank",
  description:
    "Cambridge O Level and IGCSE past papers, mark schemes and worked solutions, searchable by subject and topic.",
  icons: { icon: "/img/logo.jpg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

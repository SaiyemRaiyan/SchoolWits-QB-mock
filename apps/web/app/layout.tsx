import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";

import "./globals.css";

/* The design system's families (docs/design/DESIGN.md): Fraunces for
   headings and the wordmark (Softness 100, for its rounded 1970s look), IBM
   Plex Sans for everything else, JetBrains Mono for paper codes and [marks].
   All free (SIL Open Font Licence). Loaded through next/font so they are
   self-hosted at build time: no third-party request on page load.
   styles/tokens.css reads the CSS variables. */
const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
  variable: "--font-fraunces",
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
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
      className={`${fraunces.variable} ${plexSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

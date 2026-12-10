import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

/* The source of app/opengraph-image.png, the picture a shared link shows
   (Open Graph and X): the headline in Fraunces on the page white, beside one
   exam sheet with its mark. Colours are the design tokens' values
   (styles/tokens.css); an image cannot read CSS variables.

   It ships as a PNG rather than as this route because the static export
   would write the route as a file with no extension. To change it: copy
   this file to app/opengraph-image.tsx, run `npm run dev`, open
   /opengraph-image, save the result over app/opengraph-image.png, and
   delete the copy. */

export const dynamic = "force-static";
export const alt = "School Wits: every Cambridge past paper and mark scheme, as text you can search";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#1B1530";
const MUTED = "#5F5878";
const BRAND = "#5B34D6";
const MARKER = "#FFC933";
const LINE = "#E3DEF2";
const TINT = "#F3F0FC";

const HEADLINE = ["Every past paper.", "Every mark scheme."];
const SUB = "Cambridge O Level and IGCSE questions as text you can search, with the mark scheme one tap away.";
const SHEET = ["Physics · Question", "5054/22/M/J/25", "A car starts from rest and accelerates", "uniformly to 24 m/s in 8.0 s.", "(a)", "Calculate the acceleration of the car.", "[2]", "3"];

/** One font, cut to the letters used, from Google Fonts. Null if offline: the image still builds. */
async function font(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`).then((r) => r.text());
    const url = /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/.exec(css)?.[1];
    return url ? await fetch(url).then((r) => r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export default async function OpengraphImage() {
  const display = HEADLINE.join("") + "School Wits";
  const body = SUB + SHEET.join("");
  const [fraunces, plex, plexBold, mono, logo] = await Promise.all([
    font("Fraunces:opsz,wght,SOFT@72,600,100", display),
    font("IBM+Plex+Sans:wght@400", body),
    font("IBM+Plex+Sans:wght@600", body),
    font("JetBrains+Mono:wght@500", SHEET.join("")),
    readFile(join(process.cwd(), "public/img/logo.jpg")).then((b) => `data:image/jpeg;base64,${b.toString("base64")}`),
  ]);

  const fonts = [
    fraunces && { name: "Fraunces", data: fraunces, weight: 600 as const, style: "normal" as const },
    plex && { name: "Plex", data: plex, weight: 400 as const, style: "normal" as const },
    plexBold && { name: "Plex", data: plexBold, weight: 600 as const, style: "normal" as const },
    mono && { name: "Mono", data: mono, weight: 500 as const, style: "normal" as const },
  ].filter((f): f is NonNullable<typeof f> => Boolean(f));

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FFFFFF", fontFamily: "Plex", color: INK }}>
        {/* Left: who and what */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640, padding: "64px 0 64px 72px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img> only */}
            <img src={logo} width={56} height={56} style={{ borderRadius: 14 }} alt="" />
            <span style={{ fontFamily: "Fraunces", fontSize: 34, fontWeight: 600 }}>School Wits</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {HEADLINE.map((line, i) => (
              <span
                key={line}
                style={{
                  fontFamily: "Fraunces",
                  fontSize: 64,
                  fontWeight: 600,
                  lineHeight: 1.05,
                  letterSpacing: "-0.02em",
                  color: i === 1 ? BRAND : INK,
                }}
              >
                {line}
              </span>
            ))}
            <span style={{ marginTop: 28, fontSize: 28, lineHeight: 1.4, color: MUTED, maxWidth: 520 }}>{SUB}</span>
          </div>
          <span style={{ fontSize: 22, color: MUTED }}>schoolwits.com</span>
        </div>

        {/* Right: one exam sheet, the product itself */}
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", background: TINT }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 440,
              padding: 32,
              background: "#FFFFFF",
              border: `2px solid ${LINE}`,
              borderRadius: 20,
              transform: "rotate(-3deg)",
              boxShadow: "0 30px 50px -30px rgba(27,21,48,0.45)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `2px solid ${LINE}`, fontSize: 18 }}>
              <span style={{ fontWeight: 600 }}>{SHEET[0]}</span>
              <span style={{ fontFamily: "Mono", color: MUTED }}>{SHEET[1]}</span>
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 22 }}>
              <span style={{ fontFamily: "Mono", fontSize: 26, color: BRAND, marginRight: 16 }}>{SHEET[7]}</span>
              <div style={{ display: "flex", flexDirection: "column", fontSize: 22, lineHeight: 1.45 }}>
                <span>{SHEET[2]}</span>
                <span>{SHEET[3]}</span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 18, fontSize: 22 }}>
              <span style={{ fontWeight: 600, marginRight: 10 }}>{SHEET[4]}</span>
              <span style={{ flex: 1 }}>{SHEET[5]}</span>
              <span style={{ fontFamily: "Mono", padding: "2px 10px", borderRadius: 999, background: MARKER, fontSize: 18 }}>{SHEET[6]}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 26 }}>
              <div style={{ height: 2, background: LINE }} />
              <div style={{ height: 2, background: LINE }} />
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}

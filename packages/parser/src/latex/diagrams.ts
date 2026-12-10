/**
 * TikZ diagrams drawn on the server.
 *
 * The API compiles each diagram in an upload to an SVG file (Tectonic, then
 * pdftocairo) and adds it to the image map under `diagramFile(source)`. Before
 * anything else reads the .tex, `drawDiagrams` swaps every diagram that has a
 * file for a marker carrying its URL, and inlineToHtml turns the marker into
 * an <img>. A diagram with no file stays an environment, which markDiagrams
 * shows as the "not drawn yet" box, as before.
 *
 * No dependencies: the name is a hash of the diagram's own source, computed
 * the same way here and in the API, so the two never need to agree on order.
 */
import type { ImageMap } from './types.js';

/** Only tikzpicture: what the papers use and what the server compiles. */
const TIKZ = /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g;

const DRAWN = /⟦sw-drawn:([0-9a-f]+)⟧/g;

/** cyrb53: a fast 53-bit string hash, as 14 hex digits. */
function hash(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** The image-map name of a diagram's SVG. */
export function diagramFile(source: string): string {
  return `diagram-${hash(source)}.svg`;
}

/**
 * The diagrams of a .tex file worth compiling: the body's, once each. A
 * picture with a `#1` is a macro's template (the topic chips), not a diagram.
 */
export function findDiagrams(tex: string): { file: string; source: string }[] {
  const at = tex.indexOf('\\begin{document}');
  const body = at === -1 ? tex : tex.slice(at);
  const found = new Map<string, string>();
  for (const m of body.match(TIKZ) ?? []) {
    if (/#\d/.test(m)) continue;
    found.set(diagramFile(m), m);
  }
  return [...found].map(([file, source]) => ({ file, source }));
}

function toHex(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) out += s.charCodeAt(i).toString(16).padStart(4, '0');
  return out;
}

function fromHex(hex: string): string {
  let out = '';
  for (let i = 0; i + 4 <= hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
  return out;
}

/** Every diagram with a file in `images` becomes a marker with its URL. */
export function drawDiagrams(tex: string, images: ImageMap = {}): string {
  if (!Object.keys(images).some((k) => k.startsWith('diagram-'))) return tex;
  return tex.replace(TIKZ, (m) => {
    const url = images[diagramFile(m)];
    return url ? ` ⟦sw-drawn:${toHex(url)}⟧ ` : m;
  });
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The markers drawDiagrams left, as images. A data attribute, not a class. */
export function drawnToHtml(html: string): string {
  return html.replace(DRAWN, (_, hex: string) => `<img data-diagram src="${escapeAttr(fromHex(hex))}" alt="Diagram">`);
}

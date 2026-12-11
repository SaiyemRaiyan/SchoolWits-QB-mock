/**
 * The HTML an edited field may hold: the inline tags the parser itself
 * emits, and nothing that can run.
 *
 * Edited text is stored and later put on every student's page with
 * innerHTML, so it is cleaned here, on the server, before it is saved. A
 * tag on the list is rebuilt from its allowed attributes only; any other
 * `<` becomes `&lt;`, so a broken or foreign tag shows as text instead of
 * swallowing the markup the renderer puts after it.
 */

const TAGS: Record<string, readonly string[]> = {
  b: [], strong: [], i: [], em: [], u: [], sub: [], sup: [], br: [], code: [], p: [],
  ul: [], ol: [], li: [], table: [], tr: [], td: [],
  span: ['class', 'data-error'],
  img: ['src', 'alt', 'data-diagram'],
};
const VOID = new Set(['br', 'img']);

// One tag starting at the current `<`, with no `<` or `>` inside it.
const TAG = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)\s*(\/?)>/;
const ATTR = /([a-zA-Z][a-zA-Z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const escapeAttr = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function rebuild(name: string, closing: boolean, rawAttrs: string): string {
  if (closing) return VOID.has(name) ? '' : `</${name}>`;
  const allowed = TAGS[name]!;
  let out = `<${name}`;
  for (const m of rawAttrs.matchAll(ATTR)) {
    const attr = m[1]!.toLowerCase();
    if (!allowed.includes(attr)) continue;
    const value = m[2] ?? m[3] ?? m[4];
    if (value === undefined) {
      out += ` ${attr}`;
      continue;
    }
    // An image comes from our own https file store, never javascript: or data:.
    if (attr === 'src' && !/^https:\/\//i.test(value.trim())) continue;
    out += ` ${attr}="${escapeAttr(value)}"`;
  }
  return `${out}>`;
}

export function cleanHtml(html: string): string {
  let out = '';
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, lt);
    const m = TAG.exec(html.slice(lt));
    const name = m?.[2]?.toLowerCase();
    if (m && name && name in TAGS) {
      out += rebuild(name, m[1] === '/', m[3] ?? '');
      i = lt + m[0].length;
    } else {
      out += '&lt;';
      i = lt + 1;
    }
  }
  return out;
}

// Convierte texto a trazos SVG (paths) para que el README no dependa de fuentes instaladas.
import opentype from 'opentype.js';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@fontsource');

export function loadFamily(pkg, weight = 400, style = 'normal') {
  const dir = join(ROOT, pkg, 'files');
  const suffix = `-${weight}-${style}.woff`;
  const files = readdirSync(dir).filter((f) => f.endsWith(suffix));
  if (!files.length) throw new Error(`No hay archivos ${suffix} en ${pkg}`);
  // latin primero, así los caracteres comunes salen siempre del mismo archivo
  files.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const fonts = files.map((f) => {
    const buf = readFileSync(join(dir, f));
    return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  });
  return { pkg, fonts, cache: new Map() };
}
const rank = (f) => (f.includes('-latin-ext-') ? 1 : f.includes('-latin-') ? 0 : 2);

function pick(family, ch) {
  if (family.cache.has(ch)) return family.cache.get(ch);
  let hit = null;
  for (const font of family.fonts) {
    const g = font.charToGlyph(ch);
    if (g && g.index !== 0) { hit = { font, glyph: g }; break; }
  }
  family.cache.set(ch, hit);
  return hit;
}

export function has(family, ch) { return !!pick(family, ch); }

// Serializador propio (el de opentype.js 2.0 mete NaN al redondear) y compacto:
// coordenadas relativas con un decimal, que pesan casi la mitad que las absolutas.
const r1 = (v) => Math.round(v * 10) / 10;
const num = (v) => { let t = String(r1(v)); if (t === '-0') t = '0'; if (t.startsWith('0.')) t = t.slice(1); else if (t.startsWith('-0.')) t = '-' + t.slice(2); return t; };
const args = (list) => list.map(num).reduce((acc, t) => acc + (acc && !t.startsWith('-') ? ' ' : '') + t, '');
function toD(path) {
  let d = '', cx = 0, cy = 0, sx = 0, sy = 0;
  for (const c of path.commands) {
    if (c.type === 'Z') { d += 'z'; cx = sx; cy = sy; continue; }
    const X = r1(c.x), Y = r1(c.y);
    if (c.type === 'M') { d += `M${args([X, Y])}`; sx = X; sy = Y; }
    else if (c.type === 'L') {
      if (Y === cy) d += `h${num(X - cx)}`; else if (X === cx) d += `v${num(Y - cy)}`; else d += `l${args([X - cx, Y - cy])}`;
    }
    else if (c.type === 'Q') d += `q${args([r1(c.x1) - cx, r1(c.y1) - cy, X - cx, Y - cy])}`;
    else if (c.type === 'C') d += `c${args([r1(c.x1) - cx, r1(c.y1) - cy, r1(c.x2) - cx, r1(c.y2) - cy, X - cx, Y - cy])}`;
    cx = X; cy = Y;
  }
  return d;
}

/** Devuelve { d, width } con el texto convertido a un único path. */
export function textPath(str, family, { size = 16, x = 0, y = 0, anchor = 'start', tracking = 0, fallback = [] } = {}) {
  const fams = [family, ...fallback];
  const run = [];
  let pen = 0, prev = null;
  for (const ch of str) {
    let hit = null;
    for (const f of fams) { hit = pick(f, ch); if (hit) break; }
    if (!hit) { if (ch !== ' ') console.warn(`Sin glifo para "${ch}" en ${family.pkg}`); pen += size * 0.3; prev = null; continue; }
    const scale = size / hit.font.unitsPerEm;
    if (prev && prev.font === hit.font) pen += hit.font.getKerningValue(prev.glyph, hit.glyph) * scale;
    run.push({ ...hit, at: pen });
    pen += hit.glyph.advanceWidth * scale + tracking;
    prev = hit;
  }
  const width = pen - (run.length ? tracking : 0);
  const ox = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  const d = run.map((r) => toD(r.glyph.getPath(ox + r.at, y, size))).join('');
  return { d, width };
}

/** Un solo carácter centrado en (cx, cy) según su caja real: para onomatopeyas y piezas de ajedrez. */
export function glyphAt(ch, family, { size = 40, cx = 0, cy = 0 } = {}) {
  const hit = pick(family, ch);
  if (!hit) throw new Error(`Sin glifo para "${ch}" en ${family.pkg}`);
  const b = hit.glyph.getPath(0, 0, size).getBoundingBox();
  const dx = cx - (b.x1 + b.x2) / 2, dy = cy - (b.y1 + b.y2) / 2;
  return { d: toD(hit.glyph.getPath(dx, dy, size)), w: b.x2 - b.x1, h: b.y2 - b.y1 };
}

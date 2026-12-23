#!/usr/bin/env node
// Turns text into vector shapes, so the factory needs no font.
// node lettering.mjs --font font.ttf --text "LINE ONE|LINE TWO" --cap 16 --gap 10 [--condense 0.7] [--track 0.02] [--word-space 1.3] [--align center|left] --out art.svg
// --cap is the height of a capital letter in mm, --gap the space between two lines in mm. Needs: npm install opentype.js
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const a = process.argv.slice(2), val = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const font = val('--font'), txt = val('--text'), out = val('--out');
if (!font || !txt || !out) { console.error('Usage: node lettering.mjs --font font.ttf --text "LINE 1|LINE 2" --cap 16 --gap 10 --out art.svg'); process.exit(1); }
let ot;
for (const base of [process.cwd() + '/x.js', import.meta.url]) { try { ot = createRequire(base)('opentype.js'); break; } catch { /* next place */ } }
if (!ot) { console.error('opentype.js is missing. Run: npm install opentype.js'); process.exit(1); }
const buf = fs.readFileSync(font), f = ot.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const cap = +val('--cap', 16), gap = +val('--gap', cap * 0.6), sx = +val('--condense', 1), track = +val('--track', 0), word = +val('--word-space', 1), align = val('--align', 'center');
const S = 1000, H = f.getPath('H', 0, 0, S).getBoundingBox(), k = cap / (H.y2 - H.y1);
const rows = txt.split('|').map((s) => {
  const gl = f.stringToGlyphs(s); let x = 0; const cmds = [];
  gl.forEach((g, i) => { cmds.push(...g.getPath(x, 0, S).commands); x += (g.advanceWidth / f.unitsPerEm) * S * (s[i] === ' ' ? word : 1) + (gl[i + 1] ? (f.getKerningValue(g, gl[i + 1]) / f.unitsPerEm) * S : 0) + track * S; });
  if (gl.some((g) => g.index === 0)) console.error(`WARNING this font has no glyph for a character of "${s}"`);
  const p = new ot.Path(); p.commands = cmds; const b = p.getBoundingBox();
  return { cmds, b, w: (b.x2 - b.x1) * k * sx };
});
const W = Math.max(...rows.map((r) => r.w)), top = -rows[0].b.y1 * k, last = rows[rows.length - 1];
const height = top + (rows.length - 1) * (cap + gap) + Math.max(0, last.b.y2 * k), n = (v) => +v.toFixed(3);
const d = rows.map((r, i) => {
  const ox = align === 'left' ? 0 : (W - r.w) / 2, oy = top + i * (cap + gap), T = (x, y) => `${n((x - r.b.x1) * k * sx + ox)} ${n(y * k + oy)}`;
  // some versions of opentype.js leave the shapes open: close each one, or cutting and embroidery software misreads them
  return r.cmds.filter((c) => c.type !== 'Z').map((c, j) => (c.type === 'M' && j ? 'Z' : '') + (c.type + ('x1' in c ? T(c.x1, c.y1) + ' ' : '') + ('x2' in c ? T(c.x2, c.y2) + ' ' : '') + T(c.x, c.y))).join('') + 'Z';
});
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(W)} ${n(height)}"><g fill="{{art}}">${d.map((x) => `<path d="${x}"/>`).join('')}</g></svg>\n`);
console.log(`${out}: ${n(W)} x ${n(height)} mm`);

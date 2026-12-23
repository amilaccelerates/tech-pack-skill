#!/usr/bin/env node
// Checks a tech pack before it is sent: node check.mjs techpack.json
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DEFAULTS, load, baseValue, dimLength, readSvg, viewBoxOf, runChrome } from './lib.mjs';
import { html } from './build.mjs';

const file = process.argv[2];
if (!file) { console.error('Usage: node check.mjs techpack.json'); process.exit(1); }
const data = load(file), errors = [], warns = [];
const E = (s) => errors.push(s), Wn = (s) => warns.push(s);

// 1. Every text exists in every language, with the same numbers.
const nums = (s) => (String(s).replace(/\{[A-Z][A-Z0-9]?\}/g, '').match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(',', '.')).sort().join(' ');
const isText = (o) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length && Object.keys(o).every((k) => /^[a-z]{2}$/.test(k)) && Object.values(o).every((v) => typeof v === 'string');
(function walk(o, where) {
  if (isText(o)) {
    for (const l of data.languages) if (!o[l]) E(`${where}: no "${l}" text`);
    const all = data.languages.filter((l) => o[l]).map((l) => [l, nums(o[l])]);
    if (new Set(all.map((x) => x[1])).size > 1) Wn(`${where}: different numbers between languages (${all.map(([l, n]) => `${l}: ${n || 'none'}`).join(' | ')})`);
    return;
  }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k !== 'dir') walk(v, where ? `${where}.${k}` : k);
  if (typeof o === 'string') {
    for (const [, c] of o.matchAll(/\{([A-Z][A-Z0-9]?)\}/g)) if (!data.measurements.some((m) => m.code === c)) E(`${where}: {${c}} is not in the measurement table`);
    if (/\b(TODO|TBD|XXX)\b/.test(o)) E(`${where}: placeholder left in "${o.slice(0, 50)}"`);
  }
})(data, '');

// 2. Files exist; drawings are to scale; dimensions and callouts match the tables.
const exists = (f, where) => { const ok = fs.existsSync(path.resolve(data.dir, f)); if (!ok) E(`${where}: missing file ${f}`); return ok; };
data.colourways.forEach((c) => (c.images || []).forEach((f) => exists(f, 'colourways')));
if (data.meta?.logo) exists(data.meta.logo, 'meta.logo');
(data.attach || []).forEach((f) => exists(f, 'attach'));
const exported = new Set([...data.colourways.flatMap((c) => c.images || []), ...(data.attach || [])].map((f) => path.parse(f).name));
const tokens = (f, where) => { exported.add(path.basename(f, '.svg')); const s = readSvg(data, f); for (const k of new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((x) => x[1]))) if (!(k in DEFAULTS)) for (const [i, c] of (data.colourways.length ? data.colourways : [{}]).entries()) if (!c.colours?.[k]) E(`${where}: ${f} uses {{${k}}}, which colourway ${i + 1} does not define. It would print black.`); };
const drawn = new Set(), parts = new Set(), called = new Set(); let hasParts = false;
data.pages.forEach((p, i) => {
  const where = `page ${i + 1} (${p.type})`;
  if (p.type === 'parts') { hasParts = true; p.parts.forEach((x) => { if (parts.has(x.n)) E(`${where}: part ${x.n} appears twice`); parts.add(x.n); }); }
  const ds = [...(p.drawings || []).flat(), ...(p.items || []).map((x) => x.drawing).filter(Boolean)];
  for (const d of ds) {
    if (!exists(d.src, where)) continue;
    if (!d.colours) tokens(d.src, where); else exported.add(path.basename(d.src, '.svg'));
    if (!viewBoxOf(readSvg(data, d.src))) E(`${where}: ${d.src} has no viewBox`);
    if (p.type === 'parts') (d.callouts || []).forEach((c) => { called.add(c.n); if (!parts.has(c.n)) E(`${where}: callout ${c.n} has no line in the parts table`); });
    for (const q of d.dims || []) {
      const m = data.measurements.find((x) => x.code === q.code);
      if (q.code && !m) { E(`${where}: dimension ${q.code} is not in the measurement table`); continue; }
      if (!m) { if (q.text === undefined) E(`${where}: a dimension has neither code nor text`); }
      else drawn.add(q.code);
      const len = dimLength(q), v = m && q.text === undefined ? baseValue(data, m) : parseFloat(typeof q.text === 'object' ? q.text.en : q.text);
      if (len && Number.isFinite(+v) && !q.notToScale && Math.abs(len - v) > Math.max(1, v * 0.02)) E(`${where}: ${q.code || q.text} says ${v} but measures ${len.toFixed(1)} on ${d.src}. Fix the drawing, the points or the value, or set "notToScale" when it is measured over a curve.`);
    }
  }
  for (const a of p.type === 'artwork' ? p.items : []) if (exists(a.file, where)) {
    if (!a.colours) tokens(a.file, where); else exported.add(path.basename(a.file, '.svg'));
    const s = readSvg(data, a.file), v = viewBoxOf(s);
    if (/<text[\s>]/.test(s)) E(`${where}: ${a.file} still holds live text. Convert it to shapes (scripts/lettering.mjs).`);
    if (/<image[\s>]/.test(s)) E(`${where}: ${a.file} holds a bitmap, not a vector.`);
    if (!v) { E(`${where}: ${a.file} has no viewBox`); continue; }
    if (a.width && Math.abs(a.width - v[2]) > 0.5) E(`${where}: ${a.file} is ${v[2]} mm wide, the data says ${a.width}`);
    if (a.height && Math.abs(a.height - v[3]) > 0.5) E(`${where}: ${a.file} is ${v[3]} mm high, the data says ${a.height}`);
  }
});
for (const p of data.pages) for (const r of p.files || []) for (const n of String(typeof r[1] === 'object' ? r[1].en || Object.values(r[1])[0] : r[1]).split(/,\s*/)) if (/^[\w-]+$/.test(n) && /[-_a-z]/.test(n[0]) && !exported.has(n)) Wn(`the last page lists the file "${n}", but no page uses a drawing or artwork with that name, so it is not in the zip`);
if (hasParts) for (const n of parts) if (!called.has(n)) Wn(`part ${n} is in the table but no callout points at it`);
for (const m of data.measurements) {
  if (!drawn.has(m.code) && !m.notDrawn) Wn(`measurement ${m.code} is not drawn anywhere (set "notDrawn": true if that is on purpose)`);
  if (!['given', 'published', 'measured', 'estimated'].includes(m.source)) E(`measurement ${m.code}: "source" must be given, published, measured or estimated`);
  if (m.value && typeof m.value === 'object') (data.sizes || []).forEach((s) => { if (m.value[s] === undefined) E(`measurement ${m.code}: no value for size ${s}`); });
}

// 3. Nothing overflows: the browser measures each box.
if (!errors.some((e) => /missing file|no viewBox/.test(e))) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'techpack-check-'));
  const probe = `<script>const r=[];document.querySelectorAll('.bd,.c,.line,.ovt,.info td').forEach(e=>{const y=e.scrollHeight-e.clientHeight,x=e.scrollWidth-e.clientWidth;if(y>2||x>2)r.push([+(e.closest('section').id.slice(1)),Math.max(x,y),e.textContent.trim().slice(0,45)])});const o=document.createElement('pre');o.id='probe';o.textContent='@@'+JSON.stringify(r)+'@@';document.body.append(o)</script>`;
  for (const lang of data.languages) {
    const f = path.join(tmp, `${lang}.html`);
    fs.writeFileSync(f, html(data, lang, (w) => Wn(w)).replace('</body>', `${probe}</body>`));
    const m = runChrome(['--window-size=1123,794', '--dump-dom', pathToFileURL(f).href]).match(/@@(\[[^\n]*\])@@<\/pre>/);
    if (!m) { E(`${lang}: could not measure the pages`); continue; }
    const seen = new Set();
    for (const [pg, px, txt] of JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))) if (!seen.has(pg)) { seen.add(pg); E(`${lang} page ${pg}: content is cut by ${(px / 3.78).toFixed(1)} mm near "${txt}"`); }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

const est = data.measurements.filter((m) => m.source === 'estimated');
[...new Set(errors)].forEach((s) => console.log('ERROR  ', s)); [...new Set(warns)].forEach((s) => console.log('WARNING', s));
if (est.length) console.log(`NOTE    estimated sizes to tell the user about: ${est.map((m) => `${m.code} ${baseValue(data, m)}`).join(', ')}`);
console.log(errors.length ? `${errors.length} error(s)` : 'No errors');
process.exit(errors.length ? 1 : 0);

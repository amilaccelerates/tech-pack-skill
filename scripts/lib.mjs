// Shared helpers: data loading, languages, colours, drawings with annotations.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

export const UI = {
  en: { pack: 'Tech pack', style: 'Style', styleNo: 'Style no.', version: 'Version', date: 'Date', type: 'Type', size: 'Size', unit: 'Unit', page: 'Page', part: 'Part', material: 'Material and construction', measure: 'Measurement', print: 'Actual size. Print at 100%: the bar must measure 50 mm.', reduced: 'Drawn at %s to fit the page. The file is at actual size.', files: 'Files sent with this document', quote: 'Your quote (state the currency)', est: 'Estimated by us. Confirm on the first sample.', pub: 'Published for the reference product.', overview: 'Overview', parts: 'Parts and materials', measurements: 'Measurements', details: 'Construction details', placement: 'Artwork placement', artwork: 'Artwork', colourways: 'Colourways', samples: 'Samples, checks and quote', rules: 'Rules', file: 'File' },
  zh: { pack: '生产工艺单', style: '款式', styleNo: '款号', version: '版本', date: '日期', type: '类型', size: '尺码', unit: '单位', page: '页码', part: '部件', material: '物料与做法', measure: '尺寸', print: '实际大小。请按 100% 打印，标尺须为 50 mm。', reduced: '本页按 %s 缩小显示，文件为实际大小。', files: '随附文件', quote: '请填写报价（注明币种）', est: '估算值，请在首样上确认。', pub: '参考产品的公布尺寸。', overview: '款式总览', parts: '部件与物料', measurements: '尺寸表', details: '工艺细节', placement: '图案位置', artwork: '图案稿', colourways: '配色', samples: '打样、验货和报价', rules: '要求', file: '文件' },
  fr: { pack: 'Fiche technique', style: 'Modèle', styleNo: 'Référence', version: 'Version', date: 'Date', type: 'Type', size: 'Taille', unit: 'Unité', page: 'Page', part: 'Pièce', material: 'Matière et montage', measure: 'Mesure', print: 'Taille réelle. Imprimer à 100 % : la barre doit mesurer 50 mm.', reduced: 'Dessiné à %s pour tenir dans la page. Le fichier est à taille réelle.', files: 'Fichiers joints', quote: 'Votre devis (préciser la devise)', est: 'Estimé par nous. À confirmer sur le premier échantillon.', pub: 'Publié pour le produit de référence.', overview: 'Vue d’ensemble', parts: 'Pièces et matières', measurements: 'Mesures', details: 'Détails de fabrication', placement: 'Emplacement des visuels', artwork: 'Visuels', colourways: 'Coloris', samples: 'Échantillons, contrôles et devis', rules: 'Règles', file: 'Fichier' },
};

export function load(file) {
  const abs = path.resolve(file);
  const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
  data.dir = path.dirname(abs);
  data.languages ||= ['en'];
  data.colourways ||= [];
  data.measurements ||= [];
  data.sizes ||= null;
  data.pages ||= [];
  return data;
}

// The value printed on drawings and used for {A} tokens: base size when the style is graded.
export function baseValue(data, m) {
  if (m.value && typeof m.value === 'object') return m.value[data.baseSize || data.sizes[0]];
  return m.value;
}

// A text is a plain string (same in every language) or { en: "...", zh: "..." }.
// {A} inside a text is replaced by measurement A, so a number is typed only once.
export function tr(data, lang, t) {
  if (t === undefined || t === null) return '';
  const s = typeof t === 'object' ? (t[lang] ?? t.en ?? '') : String(t);
  return s.replace(/\{([A-Z][A-Z0-9]?)\}/g, (all, code) => {
    const m = data.measurements.find((x) => x.code === code);
    return m ? baseValue(data, m) : all;
  }).replace(/(\d) (?=(mm|cm|m|g|kg|g\/m²|%|°C)(?![\w]))/g, '$1\u00a0').replace(/(\d) × (?=\d)/g, '$1\u00a0×\u00a0').replace(/± (?=\d)/g, '±\u00a0');
}

export const ui = (data, lang, key) => data.ui?.[lang]?.[key] ?? UI[lang]?.[key] ?? UI.en[key];

// ---------- drawings
export const viewBoxOf = (svg) => {
  const m = svg.match(/viewBox\s*=\s*["']([^"']+)["']/);
  return m ? m[1].trim().split(/[\s,]+/).map(Number) : null;
};
const innerOf = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
export const DEFAULTS = { fabric: '#ffffff', inside: '#e9e6e1', line: '#1a1a1a', stitch: '#8a8a8a', trim: '#c9cccf', art: '#1a1a1a' };

// {{fabric}}, {{line}}, {{stitch}}... in an SVG are filled from the colourway, so one flat serves every colour.
export function paint(svg, colours = {}) {
  const c = { ...DEFAULTS, ...colours };
  return svg.replace(/\{\{(\w+)\}\}/g, (all, k) => c[k] ?? all);
}

let uid = 0;
const uniqueIds = (s) => {
  const p = `i${++uid}_`;
  return s.replace(/\bid="([^"]+)"/g, `id="${p}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`).replace(/href="#([^"]+)"/g, `href="#${p}$1"`);
};

export function readSvg(data, src) {
  return fs.readFileSync(path.resolve(data.dir, src), 'utf8');
}

const RED = '#d3200f';
const n3 = (v) => +v.toFixed(3);
const text = (x, y, s, { z = 3, w = 700, a = 'middle', c = RED } = {}) => `<text x="${n3(x)}" y="${n3(y)}" font-size="${z}" font-weight="${w}" text-anchor="${a}" fill="${c}">${s}</text>`;
const line = (x1, y1, x2, y2, w = 0.2) => `<path d="M${n3(x1)} ${n3(y1)}L${n3(x2)} ${n3(y2)}" stroke="${RED}" stroke-width="${w}" fill="none"/>`;
const arrow = (x, y, ang, s = 1.7) => {
  const p = (b) => `${n3(x + Math.cos(ang + b) * s)} ${n3(y + Math.sin(ang + b) * s)}`;
  return `<path d="M${n3(x)} ${n3(y)}L${p(0.3)}L${p(-0.3)}Z" fill="${RED}"/>`;
};
const pillWidth = (t, z) => [...String(t)].reduce((s, ch) => s + (ch.charCodeAt(0) > 255 ? 1 : ch === ' ' ? 0.3 : 0.62), 0) * z + 2.4;
const pill = (x, y, t, z = 3) => {
  const w = pillWidth(t, z);
  return `<rect x="${n3(x - w / 2)}" y="${n3(y - z * 0.78)}" width="${n3(w)}" height="${n3(z * 1.56)}" rx="${z * 0.5}" fill="#fff" stroke="${RED}" stroke-width=".25"/>` + text(x, y + z * 0.36, t, { z });
};

// Length of a dimension in drawing units, following its axis.
export function dimLength(d) {
  if (!d.from) return null;
  const dx = d.to[0] - d.from[0], dy = d.to[1] - d.from[1];
  return d.axis === 'h' ? Math.abs(dx) : d.axis === 'v' ? Math.abs(dy) : Math.hypot(dx, dy);
}

export function boxOf(data, d) {
  return d.view || viewBoxOf(readSvg(data, d.src)) || [0, 0, 100, 100];
}

// Draws one flat in a W x H mm cell, with its red dimensions and numbered callouts.
export function drawing(data, lang, d, W, H, { scale, colours, warn = () => {} } = {}) {
  const [vx, vy, vw, vh] = boxOf(data, d);
  const pad = d.pad ?? (d.dims || d.callouts ? 13 : 4);
  const [pt, pr, pb, pl] = Array.isArray(pad) ? pad : [pad, pad, pad, pad];
  const head = d.label ? 7 : 0;
  const k = scale ?? fitScale(data, d, W, H);
  const ox = pl + (W - pl - pr - vw * k) / 2 - vx * k;
  const oy = head + pt + (H - head - pt - pb - vh * k) / 2 - vy * k;
  const P = ([x, y]) => [ox + x * k, oy + y * k];
  const seen = [];
  let o = '';
  const id = `v${++uid}`;
  let art = uniqueIds(innerOf(paint(readSvg(data, d.src), { ...colours, ...d.colours })));
  if (d.view) art = `<clipPath id="${id}"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}"/></clipPath><g clip-path="url(#${id})">${art}</g>`;
  o += `<g transform="translate(${n3(ox)} ${n3(oy)}) scale(${n3(k * 1e3) / 1e3})">${art}</g>`;
  if (d.label) o += text(W / 2, 5, tr(data, lang, d.label), { z: 3.5, c: '#1a1a1a' });

  for (const q of d.dims || []) {
    const m = data.measurements.find((x) => x.code === q.code);
    const val = q.text !== undefined ? tr(data, lang, q.text) : m ? baseValue(data, m) : '?';
    const label = q.code && !q.hideCode ? `${q.code} ${val}` : `${val}`;
    if (q.path) {
      const raw = q.path.map(P), last = raw.length - 1, off = q.offset ?? 0;
      const pts = raw.map((p, i) => { // moved sideways, away from the edge it follows
        const s = raw[Math.max(0, i - 1)], e = raw[Math.min(last, i + 1)], g = Math.atan2(e[1] - s[1], e[0] - s[0]) + Math.PI / 2;
        return [p[0] + Math.cos(g) * off, p[1] + Math.sin(g) * off];
      });
      if (Math.abs(off) > 0.5) o += line(...raw[0], ...pts[0]) + line(...raw[last], ...pts[last]);
      const a = (i, j) => Math.atan2(pts[j][1] - pts[i][1], pts[j][0] - pts[i][0]);
      let dd = `M${pts[0].map(n3).join(' ')}`;
      for (let i = 0; i < last; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        dd += `C${n3(p1[0] + (p2[0] - p0[0]) / 6)} ${n3(p1[1] + (p2[1] - p0[1]) / 6)} ${n3(p2[0] - (p3[0] - p1[0]) / 6)} ${n3(p2[1] - (p3[1] - p1[1]) / 6)} ${n3(p2[0])} ${n3(p2[1])}`;
      }
      o += `<path d="${dd}" fill="none" stroke="${RED}" stroke-width=".28"/>` + arrow(...pts[0], a(0, 1)) + arrow(...pts[last], a(last, last - 1));
      const mid = q.labelAt ? P(q.labelAt) : pts[Math.floor(last / 2)];
      o += pill(...mid, label); seen.push([mid, pillWidth(label, 3) / 2]);
      continue;
    }
    let a = P(q.from), b = P(q.to);
    const off = q.offset ?? 0;
    let A, Z; // ends of the dimension line
    if (q.axis === 'h') { const y = off > 0 ? Math.max(a[1], b[1]) + off : off < 0 ? Math.min(a[1], b[1]) + off : a[1]; A = [a[0], y]; Z = [b[0], y]; }
    else if (q.axis === 'v') { const x = off > 0 ? Math.max(a[0], b[0]) + off : off < 0 ? Math.min(a[0], b[0]) + off : a[0]; A = [x, a[1]]; Z = [x, b[1]]; }
    else { const g = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; A = [a[0] + Math.cos(g) * off, a[1] + Math.sin(g) * off]; Z = [b[0] + Math.cos(g) * off, b[1] + Math.sin(g) * off]; }
    if (Math.hypot(A[0] - a[0], A[1] - a[1]) > 0.5) o += line(...a, ...A);
    if (Math.hypot(Z[0] - b[0], Z[1] - b[1]) > 0.5) o += line(...b, ...Z);
    const g = Math.atan2(Z[1] - A[1], Z[0] - A[0]), len = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
    if (len < 5) { // too short for inner arrows: point at it from outside
      o += line(A[0] - Math.cos(g) * 4, A[1] - Math.sin(g) * 4, ...A, 0.28) + line(Z[0] + Math.cos(g) * 4, Z[1] + Math.sin(g) * 4, ...Z, 0.28) + arrow(...A, g + Math.PI, 1.4) + arrow(...Z, g, 1.4);
    } else o += line(...A, ...Z, 0.28) + arrow(...A, g) + arrow(...Z, g + Math.PI);
    let c = [(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2];
    if (q.labelAt) c = P(q.labelAt);
    else if (len < pillWidth(label, 3) + 5 && Math.abs(Math.cos(g)) > 0.7) c = [c[0], c[1] + (off < 0 ? -4.2 : 4.2)];
    else if (len < 9) c = [c[0] + (off < 0 ? -1 : 1) * (pillWidth(label, 3) / 2 + 2), c[1]];
    o += pill(...c, label); seen.push([c, pillWidth(label, 3) / 2]);
  }
  for (const q of d.callouts || []) {
    const a = P(q.at), b = P(q.label);
    o += line(...b, ...a, 0.28) + `<circle cx="${n3(a[0])}" cy="${n3(a[1])}" r=".65" fill="${RED}"/><circle cx="${n3(b[0])}" cy="${n3(b[1])}" r="2.5" fill="#fff" stroke="${RED}" stroke-width=".3"/>` + text(b[0], b[1] + 1.05, q.n);
    seen.push([b, 2.6]);
  }
  for (const [c, r] of seen) if (c[0] - r < 0 || c[0] + r > W || c[1] - 2.6 < 0 || c[1] + 2.6 > H) warn(`${d.src}: a label falls outside its cell (${c.map((v) => v.toFixed(0))} mm in ${W.toFixed(0)} x ${H.toFixed(0)} mm). Move it or raise "pad".`);
  for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) {
    const [p, r] = seen[i], [q, s] = seen[j];
    if (Math.abs(p[0] - q[0]) < r + s - 0.3 && Math.abs(p[1] - q[1]) < 4.6) warn(`${d.src}: two labels overlap near ${p.map((v) => v.toFixed(0))} mm in the cell. Change an "offset", "label" or "labelAt".`);
  }
  return `<svg class="dw" viewBox="0 0 ${n3(W)} ${n3(H)}" style="width:${n3(W)}mm;height:${n3(H)}mm">${o}</svg>`;
}

export function fitScale(data, d, W, H) {
  const [, , vw, vh] = boxOf(data, d);
  const pad = d.pad ?? (d.dims || d.callouts ? 13 : 4);
  const [pt, pr, pb, pl] = Array.isArray(pad) ? pad : [pad, pad, pad, pad];
  return Math.min((W - pl - pr) / vw, (H - pt - pb - (d.label ? 7 : 0)) / vh);
}

// ---------- Chrome
export function chrome() {
  const c = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].filter(Boolean).find((p) => fs.existsSync(p));
  if (!c) throw new Error('Chrome or Chromium not found. Set CHROME=/path/to/chrome.');
  return c;
}
export function runChrome(args) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'techpack-'));
  const r = spawnSync(chrome(), ['--headless', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--no-first-run', `--user-data-dir=${profile}`, ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean), ...args], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000 });
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  if (r.status !== 0) throw new Error(`Chrome failed (${r.status ?? r.signal}): ${(r.stderr || '').split('\n').slice(-4).join(' ')}`);
  return r.stdout;
}

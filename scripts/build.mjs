#!/usr/bin/env node
// Builds the tech pack: node build.mjs techpack.json [--out dir] [--lang en,zh] [--png] [--html-only]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { DEFAULTS, load, tr, ui, drawing, fitScale, paint, readSvg, viewBoxOf, runChrome } from './lib.mjs';

const W = 279, BH = 165; // body of an A4 landscape sheet, in mm

export function html(data, lang, warn = () => {}) {
  const t = (x) => tr(data, lang, x), u = (k) => ui(data, lang, k);
  const cols = data.colourways, m = data.meta || {}, accent = m.accent || '#ffc82e';
  const rel = (f) => pathToFileURL(path.resolve(data.dir, f)).href;
  const chip = (c, w = 8, h = 5) => `<i class="chip" style="background:${c};width:${w}mm;height:${h}mm"></i>`;
  const list = (a, tag = 'ul') => (a?.length ? `<${tag}>${a.map((x) => `<li>${t(x)}</li>`).join('')}</${tag}>` : '');
  const cell = (style, inner, c = '') => `<div class="c ${c}" style="${style}">${inner}</div>`;
  const dr = (d, w, h, o = {}) => drawing(data, lang, d, w, h, { warn, colours: cols[0]?.colours, ...o });
  const N = data.pages.length;

  // Rows of drawings share one scale, so a small part never looks bigger than it is.
  const grid = (rows, w, h, o = {}) => {
    const hs = rows.map((r) => Math.max(...r.map((d) => d.h || 1))), H = hs.reduce((a, b) => a + b, 0);
    const cells = rows.flatMap((r, i) => { const s = r.reduce((a, d) => a + (d.w || 1), 0); return r.map((d) => ({ d, w: (w * (d.w || 1)) / s, h: (h * hs[i]) / H, i })); });
    const same = o.sameScale === false ? undefined : Math.min(...cells.filter((c) => !c.d.view).map((c) => fitScale(data, c.d, c.w, c.h)));
    return `<div class="grid">${rows.map((r, i) => `<div class="row">${cells.filter((c) => c.i === i).map((c) => dr(c.d, c.w, c.h, { scale: c.d.view ? undefined : same, colours: { ...cols[0]?.colours, ...(o.coloured ? {} : DEFAULTS) } })).join('')}</div>`).join('')}</div>`;
  };

  const R = {
    overview(p) {
      const LW = p.imagesWidth || 190, h = BH / Math.max(cols.length, 1);
      const rows = cols.map((c) => {
        const n = c.images?.length, pile = n > 1 && cols.length === 1;
        const pics = n ? `<div class="ph" style="flex-direction:${pile ? 'column' : 'row'}">${c.images.map((f) => `<img src="${rel(f)}" style="object-fit:${p.imageFit || 'contain'};width:${pile ? LW - 32 : (LW - 32) / n}mm;height:${pile ? h / n : h}mm">`).join('')}</div>` : (p.drawings || []).map((d) => dr(d, (LW - 32) / p.drawings.length, h, { colours: c.colours })).join('');
        return `<div class="ov" style="height:${h}mm"><div class="ovt"><b>${t(c.name)}</b>${chip(c.colours.fabric, 22, 7)}<p>${t(c.note)}</p></div>${pics}</div>`;
      }).join('');
      return cell(`width:${LW}mm`, rows, 'br') + cell(`width:${W - LW}mm`, `<table class="kv">${(p.facts || []).map(([a, b]) => `<tr><th>${t(a)}</th><td>${t(b)}</td></tr>`).join('')}</table>${p.rules ? `<div class="note"><h3>${t(p.rulesTitle) || u('rules')}</h3>${list(p.rules, 'ol')}</div>` : ''}`, 'col');
    },
    parts(p) {
      const LW = p.tableWidth || 128;
      const rh = Math.min(13.5, (BH - 9) / p.parts.length);
      const rows = p.parts.map((x) => `<tr style="height:${rh}mm"><td class="n">${x.n}</td><td><b>${t(x.name)}</b></td><td>${t(x.material)}</td>${cols.map((c) => `<td class="k">${chip(c.colours[x.colour || 'fabric'] || x.colour, 8)}</td>`).join('')}</tr>`).join('');
      return cell(`width:${LW}mm`, `<table class="tb"><tr><th></th><th>${u('part')}</th><th>${u('material')}</th>${cols.map((c) => `<th class="k">${t(c.short || c.name)}</th>`).join('')}</tr>${rows}</table>`, 'br') + cell(`width:${W - LW}mm`, grid(p.drawings, W - LW, BH, p));
    },
    measurements(p) {
      const th = p.drawingsHeight || 100, sizes = data.sizes, ms = data.measurements;
      const src = { estimated: '~', published: '*' };
      const mark = (x) => (src[x.source] ? `<sup>${src[x.source]}</sup>` : '');
      const head = `<tr><th></th><th>${u('measure')} (${m.unit || 'mm'})</th>${sizes ? sizes.map((s) => `<th class="k">${s}</th>`).join('') : `<th class="k">${m.unit || 'mm'}</th>`}<th class="k">±</th></tr>`;
      const row = (x) => `<tr><td class="n">${x.code}</td><td>${t(x.name)}</td>${sizes ? sizes.map((s) => `<td class="k"><b>${typeof x.value === 'object' ? x.value[s] : x.value}</b>${mark(x)}</td>`).join('') : `<td class="k"><b>${x.value}</b>${mark(x)}</td>`}<td class="k">${x.tol ?? '–'}</td></tr>`;
      const two = !sizes && ms.length > 8, half = Math.ceil(ms.length / 2), NW = p.notes || ms.some((x) => src[x.source]) ? 58 : 0;
      const tables = (two ? [ms.slice(0, half), ms.slice(half)] : [ms]).map((a) => `<table class="tb ms">${head}${a.map(row).join('')}</table>`);
      const foot = [ms.some((x) => x.source === 'published') ? `<p>* ${u('pub')}</p>` : '', ms.some((x) => x.source === 'estimated') ? `<p>~ ${u('est')}</p>` : ''].join('');
      return `<div class="stack">${cell(`height:${th}mm;width:${W}mm`, grid(p.drawings, W, th, p), 'bb')}<div class="line" style="height:${BH - th}mm">${tables.map((x) => cell(`width:${(W - NW) / tables.length}mm`, x, 'br')).join('')}${NW ? cell(`width:${NW}mm`, `<div class="pad">${foot}${(p.notes || []).map((x) => `<p>${t(x)}</p>`).join('')}</div>`) : ''}</div></div>`;
    },
    details(p) {
      const n = p.items.length, c = p.columns || (n <= 4 ? 2 : 3), r = Math.ceil(n / c), w = W / c, h = BH / r, dh = h - (p.textHeight || 25);
      return `<div class="wrap">${p.items.map((x) => cell(`width:${w}mm;height:${h}mm`, `<div class="dt"><h3>${t(x.title)}</h3></div>${x.drawing ? dr({ pad: 3, ...x.drawing }, w, dh - 7) : x.image ? `<img src="${rel(x.image)}" style="width:${w - 8}mm;height:${dh - 9}mm;margin:0 4mm;object-fit:contain">` : ''}<div class="pad">${x.steps ? list(x.steps, 'ol') : t(x.text)}</div>`, 'br bb')).join('')}</div>`;
    },
    placement(p) {
      const LW = p.textWidth || 66;
      return cell(`width:${LW}mm`, `<div class="pad">${p.notes.map((x) => `<div class="pl"><h3>${x.n ? `<em>${x.n}</em>` : ''}${t(x.title)}</h3><p>${t(x.text)}</p></div>`).join('')}</div>`, 'br') + cell(`width:${W - LW}mm`, grid(p.drawings, W - LW, BH, p));
    },
    artwork(p) {
      const LW = p.textWidth || 70, AW = W - LW, FW = 44; // drawing zone, then fabric previews
      const boxes = p.items.map((a) => { const v = viewBoxOf(readSvg(data, a.file)); return { a, w: v[2], h: v[3] }; });
      const room = (s) => boxes.every((b) => b.w * s + 24 <= AW - FW) && boxes.reduce((x, b) => x + b.h * s + 28, 0) <= BH - 18;
      const s = [1, 0.75, 0.5, 0.4, 0.25, 0.2, 0.1].find(room) || 0.1;
      if (s < 1) warn(`artwork page: drawn at ${s * 100}% because it does not fit at actual size. The exported files stay at actual size.`);
      const total = boxes.reduce((x, b) => x + b.h * s + 28, 0), stretch = (BH - 18) / total;
      const rows = boxes.map(({ a, w, h }) => {
        const H = (h * s + 28) * stretch;
        const v = viewBoxOf(readSvg(data, a.file)), size = [a.width ?? w, a.height ?? h].map((x) => Math.round(x * 10) / 10);
        const d = { src: a.file, label: a.title, pad: [4, 14, 12, 4], colours: a.colours, dims: [{ from: [v[0], v[1] + v[3]], to: [v[0] + v[2], v[1] + v[3]], axis: 'h', offset: 6, text: `${size[0]}` }, { from: [v[0] + v[2], v[1]], to: [v[0] + v[2], v[1] + v[3]], axis: 'v', offset: 6, text: `${size[1]}` }, ...(a.dims || [])], callouts: a.callouts };
        const prev = cols.map((c) => { const pw = FW - 8, ph = Math.min(H / cols.length - 9, (pw * h) / w + 4), k = Math.min((pw - 4) / w, (ph - 3) / h); return `<svg viewBox="0 0 ${pw} ${ph}" style="width:${pw}mm;height:${ph}mm;background:${c.colours.fabric};outline:.2mm solid #bbb"><g transform="translate(${(pw - w * k) / 2 - v[0] * k} ${(ph - h * k) / 2 - v[1] * k}) scale(${k})">${paint(readSvg(data, a.file), c.colours).replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</g></svg><small>${t(c.short || c.name)}</small>`; }).join('');
        return `<div class="line bb" style="height:${H}mm">${cell(`width:${AW - FW}mm`, dr(d, AW - FW, H, { scale: s, colours: { ...cols[0]?.colours, fabric: '#fff', art: '#1a1a1a', ...a.colours } }), 'br')}${cell(`width:${FW}mm`, `<div class="pv">${prev}</div>`)}</div>`;
      }).join('');
      const ruler = `<svg viewBox="0 0 60 9" style="width:60mm;height:9mm"><path d="M2 6h50M2 4v4M12 5v2M22 5v2M32 5v2M42 5v2M52 4v4" stroke="#1a1a1a" stroke-width=".3" fill="none"/><text x="2" y="3" font-size="2.6">0</text><text x="52" y="3" font-size="2.6" text-anchor="end">50 mm</text></svg>`;
      return cell(`width:${LW}mm`, `<div class="pad">${p.items.map((a) => `<div class="pl"><h3>${t(a.title)}</h3><p>${t(a.technique)}</p><p class="q">${u('file')}: <b>${path.basename(a.file, '.svg')}</b></p></div>`).join('')}${p.rules ? `<h3>${u('rules')}</h3>${list(p.rules)}` : ''}</div>`, 'br') + `<div class="stack" style="width:${AW}mm">${rows}<div class="ru">${ruler}<span>${s === 1 ? u('print') : u('reduced').replace('%s', `${s * 100}%`)}</span></div></div>`;
    },
    colourways(p) {
      const fh = p.footer ? 13 : 0, h = (BH - fh) / cols.length, LW = 104, dw = (W - LW) / p.drawings.length;
      const same = Math.min(...p.drawings.map((d) => fitScale(data, d, dw, h)));
      return `<div class="stack">${cols.map((c) => `<div class="line bb" style="height:${h}mm">${cell(`width:${LW}mm`, `<div class="pad"><h3>${t(c.name)}</h3><div class="sw">${c.swatches.map((x) => `<div>${chip(x.hex, 12, 9)}<span><b>${t(x.name)}</b><br>${t(x.code)}</span></div>`).join('')}</div><p class="q">${t(c.note)}</p></div>`, 'br')}${p.drawings.map((d) => dr(d, dw, h, { scale: same, colours: c.colours })).join('')}</div>`).join('')}${p.footer ? `<div class="ft">${t(p.footer)}</div>` : ''}</div>`;
    },
    samples(p) {
      const LW = 134, q = p.quote || [];
      return cell(`width:${LW}mm`, `<div class="pad">${p.blocks.map((b) => `<div class="pl"><h3>${t(b.title)}</h3>${list(b.items, b.ordered ? 'ol' : 'ul')}</div>`).join('')}</div>`, 'br') + cell(`width:${W - LW}mm`, `<table class="tb qt"><tr><th>${u('quote')}</th>${cols.map((c) => `<th>${t(c.short || c.name)}</th>`).join('')}</tr>${q.map((x) => `<tr><td>${t(x)}</td>${cols.map(() => '<td></td>').join('')}</tr>`).join('')}</table>${p.files ? `<div class="pad"><h3>${u('files')}</h3><table class="fl">${p.files.map(([a, b]) => `<tr><td><b>${t(a)}</b></td><td>${t(b)}</td></tr>`).join('')}</table></div>` : ''}`, 'col');
    },
  };

  const info = [[['style', m.style], ['styleNo', m.styleNo], ['version', m.version], ['date', m.date]], [['type', m.type], ['size', m.size], ['unit', m.unit || 'mm'], ['page', null]]];
  const logo = m.logo ? `<img src="${rel(m.logo)}">` : '';
  const pages = data.pages.map((p, i) => {
    if (!R[p.type]) throw new Error(`Unknown page type "${p.type}". Known: ${Object.keys(R).join(', ')}`);
    const head = info.map((r) => `<tr>${r.map(([k, v]) => `<th>${u(k)}</th><td>${k === 'page' ? `${i + 1} / ${N}` : t(v)}</td>`).join('')}</tr>`).join('');
    return `<section id="p${i + 1}"><div class="top"><div class="logo">${logo}${m.hideBrand ? '' : `<b>${t(m.brand)}</b>`}</div><span>${u('pack')}</span></div><div class="fr"><table class="info">${head}</table><h2>${i + 1}. ${t(p.title) || u(p.type)}</h2><div class="bd" data-page="${i + 1}">${R[p.type](p)}</div></div></section>`;
  }).join('\n');
  const faces = (m.fonts || []).map((f) => `@font-face{font-family:"${f.family}";src:url("${rel(f.src)}");font-weight:${f.weight || 'normal'}}`).join('');
  const fam = [...new Set((m.fonts || []).map((f) => `"${f.family}"`))].concat(['Inter', '"Helvetica Neue"', 'Arial', '"PingFang SC"', '"Noto Sans SC"', '"Noto Sans CJK SC"', '"Microsoft YaHei"', 'sans-serif']).join(',');
  return `<!doctype html><html lang="${lang === 'zh' ? 'zh-CN' : lang}"><meta charset="utf-8"><title>${t(m.style)} – ${u('pack')}</title><style>${faces}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font:400 9.2pt/1.42 ${fam};color:#1a1a1a;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-wrap:pretty;font-variant-numeric:tabular-nums}
section{width:297mm;height:210mm;padding:7mm 8.5mm 0;break-after:page;overflow:hidden;background:#fff}section:last-child{break-after:auto}
.top{height:8mm;display:flex;justify-content:space-between;align-items:center;color:#5c5650}.logo{display:flex;align-items:center;gap:2mm;color:#1a1a1a;font-size:12pt}.logo img{height:6.5mm}
.fr{border:.5mm solid #1a1a1a;width:280mm}table{border-collapse:collapse;width:100%}.info{table-layout:fixed}.info th{width:19mm;background:#f1eee9;font-weight:500;color:#5c5650}.info th,.info td{height:6.4mm;padding:0 2mm;text-align:left;border-bottom:.2mm solid #1a1a1a;border-right:.2mm solid #1a1a1a;white-space:nowrap}.info td{font-weight:700}
h2{background:${accent};height:8mm;line-height:8mm;padding:0 3mm;font-size:12pt;border-bottom:.2mm solid #1a1a1a}h3{font-size:9.4pt;line-height:1.25;margin-bottom:1.2mm}
.bd{height:${BH}mm;width:${W}mm;display:flex;overflow:hidden}.c{overflow:hidden;flex:none}.br{border-right:.2mm solid #1a1a1a}.bb{border-bottom:.2mm solid #1a1a1a}
.col,.stack{display:flex;flex-direction:column}.stack{flex:none}.line,.row{display:flex}.wrap{display:flex;flex-wrap:wrap;width:${W}mm}.dw,.pv svg{display:block;flex:none;font-family:inherit}
.pad{padding:3mm}.pad p+p{margin-top:1.4mm}.dt{padding:2.4mm 3mm 0;height:7mm}ul,ol{padding-left:4.4mm}li{margin-bottom:1mm}.pl{margin-bottom:4.5mm}.pl em{display:inline-block;font-style:normal;width:5mm;height:5mm;line-height:4.5mm;text-align:center;border:.3mm solid ${'#d3200f'};color:#d3200f;border-radius:50%;margin-right:1.6mm;font-size:8pt}.q{color:#5c5650}
.chip{display:inline-block;border:.2mm solid #8a8a8a;vertical-align:middle}
.tb th,.tb td{border-bottom:.2mm solid #b9b3aa;border-right:.2mm solid #b9b3aa;padding:1.05mm 2mm;text-align:left;line-height:1.3}.tb tr>:last-child{border-right:0}.tb th{background:#f1eee9;font-weight:700}.tb .k{text-align:center;white-space:nowrap;padding:1mm 1.2mm}.tb .n{color:#d3200f;font-weight:700;text-align:center;width:8mm}.ms td{padding-top:1mm;padding-bottom:1mm}sup{color:#d3200f;font-size:7pt;line-height:0}.qt td{height:9.5mm}.qt td:first-child{width:46mm;font-weight:600}
.kv th,.kv td{padding:2.3mm 3mm;text-align:left;vertical-align:top;border-bottom:.2mm solid #b9b3aa}.kv th{width:24mm}.note{background:#fdf5dc;padding:3mm;margin-top:auto;border-top:.2mm solid #1a1a1a}
.ov{display:flex;border-bottom:.2mm solid #1a1a1a;overflow:hidden}.ov:last-child{border-bottom:0}.ph{display:flex}.ov img{display:block;padding:1.5mm}.ovt{width:32mm;flex:none;padding:3mm}.ovt .chip{margin:1.6mm 0}
.sw{display:grid;grid-template-columns:1fr 1fr;gap:1.8mm 3mm;margin-bottom:1.5mm}.sw>div{display:flex;gap:2mm;align-items:center;line-height:1.25;font-size:8.4pt}.sw .chip{flex:none}.ft{padding:0 6mm;height:13mm;display:flex;align-items:center;justify-content:center;color:#5c5650;text-align:center}
.pv{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:.8mm}.pv small{color:#5c5650;margin-bottom:1.2mm}.ru{height:18mm;display:flex;align-items:center;gap:3mm;padding:0 4mm;color:#5c5650}.fl td{padding:.8mm 0;vertical-align:top;border-bottom:.2mm solid #ddd8cf}.fl td:first-child{width:32mm}
@media screen{body.one section{display:none}body.one section.on{display:block}}
</style><body>${pages}<script>const h=location.hash.slice(1);if(h){document.body.className='one';document.getElementById(h)?.classList.add('on')}</script></body></html>`;
}

export function build(file, opt = {}) {
  const data = load(file), out = path.resolve(opt.out || path.join(data.dir, 'out')), slug = data.meta?.file || 'tech-pack';
  const langs = opt.lang || data.languages, warnings = new Set(), made = [];
  for (const f of opt.htmlOnly ? [] : ['artwork', 'drawings', 'pictures']) { fs.rmSync(path.join(out, f), { recursive: true, force: true }); if (f !== 'pictures') fs.mkdirSync(path.join(out, f), { recursive: true }); }
  const work = path.join(out, '.work'); fs.mkdirSync(work, { recursive: true });
  for (const lang of langs) {
    const f = path.join(work, `${slug}-${lang}.html`);
    fs.writeFileSync(f, html(data, lang, (w) => warnings.add(w)));
    if (opt.htmlOnly) { made.push(f); continue; }
    const pdf = path.join(out, `${slug}-${lang.toUpperCase()}.pdf`);
    runChrome(['--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(f).href]); made.push(pdf);
    if (opt.png) for (let i = 1; i <= data.pages.length; i++) {
      const png = path.join(work, `${lang}-${i}.png`);
      runChrome(['--force-device-scale-factor=1.7', '--window-size=1123,794', `--screenshot=${png}`, `${pathToFileURL(f).href}#p${i}`]); made.push(png);
    }
  }
  // Artwork (to produce from) and drawings (to look at), at actual size, as SVG and PDF. Kept apart so nobody digitises a drawing.
  if (!opt.htmlOnly) {
    const art = new Set(), flat = new Set();
    for (const p of data.pages) { (p.items || []).forEach((i) => { if (i.file) art.add(i.file); if (i.drawing) flat.add(i.drawing.src); }); (p.drawings || []).flat().forEach((d) => flat.add(d.src)); }
    for (const src of [...art, ...[...flat].filter((f) => !art.has(f))]) {
      const v = viewBoxOf(readSvg(data, src)), name = path.basename(src, '.svg');
      const size = `width="${v[2]}mm" height="${v[3]}mm"`;
      const svg = paint(readSvg(data, src), art.has(src) ? { ...data.colourways[0]?.colours, art: '#000000' } : data.colourways[0]?.colours).replace(/<svg([^>]*)>/, (a, at) => `<svg${at.replace(/\s(width|height)="[^"]*"/g, '')} ${size}>`);
      const folder = art.has(src) ? 'artwork' : 'drawings';
      fs.writeFileSync(path.join(out, folder, `${name}.svg`), svg);
      const h = path.join(work, `${name}.html`);
      fs.writeFileSync(h, `<!doctype html><style>@page{size:${v[2]}mm ${v[3]}mm;margin:0}*{margin:0}svg{display:block}</style>${svg}`);
      runChrome(['--no-pdf-header-footer', `--print-to-pdf=${path.join(out, folder, `${name}.pdf`)}`, pathToFileURL(h).href]);
    }
    const pics = [...new Set([...data.colourways.flatMap((c) => c.images || []), ...(data.attach || [])])];
    if (pics.length) { fs.mkdirSync(path.join(out, 'pictures'), { recursive: true }); pics.forEach((f) => fs.copyFileSync(path.resolve(data.dir, f), path.join(out, 'pictures', path.basename(f)))); }
    const zip = `${slug}.zip`; fs.rmSync(path.join(out, zip), { force: true });
    const pdfs = fs.readdirSync(out).filter((f) => data.languages.some((l) => f === `${slug}-${l.toUpperCase()}.pdf`));
    const z = spawnSync('zip', ['-rqX', zip, ...pdfs, 'artwork', 'drawings', ...(pics.length ? ['pictures'] : []), '-x', '*.DS_Store'], { cwd: out });
    if (z.status === 0) made.push(path.join(out, zip)); else warnings.add('zip command not found: send the folder instead.');
  }
  return { made, warnings: [...warnings] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined), file = a.find((x) => x.endsWith('.json'));
  if (!file) { console.error('Usage: node build.mjs techpack.json [--out dir] [--lang en,zh] [--png] [--html-only]'); process.exit(1); }
  const r = build(file, { out: val('--out'), lang: val('--lang')?.split(','), png: a.includes('--png'), htmlOnly: a.includes('--html-only') });
  r.made.forEach((f) => console.log(f)); r.warnings.forEach((w) => console.log('WARNING', w));
}

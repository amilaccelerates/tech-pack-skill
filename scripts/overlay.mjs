#!/usr/bin/env node
// Lays a flat over the photo or sketch it was traced from, to see where they differ.
// node overlay.mjs photo.jpg flat.svg --box x,y,w,h --out check.png     (box = where the flat's viewBox sits on the photo, in photo pixels)
// or, for a picture taken at an angle: --corners x1,y1,x2,y2,x3,y3,x4,y4
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { paint, runChrome, viewBoxOf } from './lib.mjs';
const a = process.argv.slice(2), val = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), out = path.resolve(val('--out', 'overlay.png'));
if (a.length < 2) { console.error('Usage: node overlay.mjs photo.jpg flat.svg --box x,y,w,h --out check.png'); process.exit(1); }
const svg = fs.readFileSync(a[1], 'utf8'), v = viewBoxOf(svg), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'techpack-ov-')), f = path.join(tmp, 'o.html');
const box = val('--box') ? val('--box').split(',').map(Number) : null, img = pathToFileURL(path.resolve(a[0])).href;
// --corners: the four corners of the viewBox on the photo (top left, top right, bottom right, bottom left), for a picture taken at an angle
const corners = val('--corners') ? val('--corners').split(',').map(Number) : null;
const warp = (w, h, c) => { // 3 x 3 perspective matrix, solved from the four corners
  const src = [[0, 0], [w, 0], [w, h], [0, h]], M = [];
  src.forEach(([x, y], i) => { const X = c[2 * i], Y = c[2 * i + 1]; M.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X], [0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]); });
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i; r < 8; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 8; r++) if (r !== i) { const k = M[r][i] / M[i][i]; for (let q = i; q < 9; q++) M[r][q] -= k * M[i][q]; } }
  const [A, B, C, D, E, F, G, H] = M.map((r, i) => r[8] / r[i]);
  return `transform-origin:0 0;transform:matrix3d(${[A, D, 0, G, B, E, 0, H, 0, 0, 1, 0, C, F, 0, 1].join(',')});`;
};
const page = (w, h) => { const b = corners ? [0, 0, v[2] * 2, v[3] * 2] : box || [0, 0, w, (w * v[3]) / v[2]]; return `<!doctype html><style>*{margin:0}body{width:${w}px;height:${h}px;position:relative;overflow:hidden}img{width:${w}px;opacity:.55}div{position:absolute;left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px;${corners ? warp(b[2], b[3], corners) : ''}}div svg{width:100%;height:100%;overflow:visible;display:block}div svg *{fill:none!important;stroke:#d3200f!important;stroke-width:1.5px!important;vector-effect:non-scaling-stroke}</style><img src="${img}"><div>${paint(svg).replace(/<svg([^>]*)>/, '<svg$1 preserveAspectRatio="none">')}</div>`; };
fs.writeFileSync(f, `<!doctype html><img id="i" src="${img}"><script>const i=document.getElementById('i');const g=()=>{document.title='@@'+i.naturalWidth+'x'+i.naturalHeight+'@@'};i.complete?g():i.onload=g</script>`);
const s = runChrome(['--virtual-time-budget=3000', '--dump-dom', pathToFileURL(f).href]).match(/@@(\d+)x(\d+)@@/);
if (!s || s[1] === '0') { console.error('Could not read the picture.'); process.exit(1); }
fs.writeFileSync(f, page(+s[1], +s[2]));
runChrome(['--force-device-scale-factor=1', `--window-size=${s[1]},${s[2]}`, `--screenshot=${out}`, pathToFileURL(f).href]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${out} (photo ${s[1]} x ${s[2]} px)`);

# techpack.json

The quickest start is a copy of `examples/tote-bag/techpack.json`. All paths are relative to the JSON file. All lengths are in `meta.unit` (millimetres unless you change it).

**Contents:** texts · meta · colourways · measurements · drawings · pages · other languages

## Texts

A text is a plain string (same in every language) or one entry per language: `{ "en": "Front", "zh": "正面" }`. `<b>` and `<br>` work. `{A}` prints the value of measurement A.

## meta

| Field | Use |
|---|---|
| `brand`, `logo` | Name and logo (SVG or PNG) at the top of each page. `hideBrand: true` when the logo already holds the name |
| `style`, `styleNo`, `type`, `size`, `version`, `date`, `unit` | The box at the top of each page. Raise `version` at each change you send |
| `file` | Name of the output files |
| `accent` | Colour of the title bar |
| `fonts` | Optional: `[{ "family": "Inter", "src": "Inter.ttf", "weight": "100 900" }]` |

`languages`: `["en", "zh"]`. The first one is only the first to be built; none is the master.

## colourways

```json
{ "name": {}, "short": {}, "note": {},
  "colours": { "fabric": "#efe6d2", "inside": "#dccfb4", "line": "#2a2a26", "stitch": "#8d8063", "art": "#23452f" },
  "swatches": [{ "hex": "#efe6d2", "name": {}, "code": {} }],
  "images": ["pictures/natural-front.jpg", "pictures/natural-back.jpg"] }
```

`colours` fills the `{{tokens}}` of the drawings. Add any token you need (`{{trim}}`, `{{cuff}}`). On a dark fabric choose a lighter `line` and `stitch`, or the seams disappear. `images` are optional; without them the overview shows the drawings.

The `parts`, `measurements` and `placement` pages draw the product in black and white, so that the red marks stand out. Tokens of your own (`{{trim2}}`, `{{patch}}`) keep the colours of the first colourway. For a page in full colour, set `"coloured": true` on it. To change one drawing only, give it its own `"colours": {}`.

Other pictures to send with the pack go in a top-level list: `"attach": ["photos/sample.jpg"]`.

## measurements

```json
{ "code": "A", "name": {}, "value": 380, "tol": 5, "source": "given" }
```

- `source`: `given`, `published`, `measured` or `estimated`. See `measuring.md`.
- `code`: one capital letter, or a letter and a digit. Skip I and O, they read as 1 and 0.
- `notDrawn: true` if no drawing shows it (head size, for example).

For a graded garment, set `"sizes": ["S", "M", "L"]` and `"baseSize": "M"` at the top level, and give `"value": { "S": 500, "M": 520, "L": 540 }`. Drawings and `{A}` use the base size; draw the flats in that size.

## Drawings

Used by most pages:

```json
{ "src": "flats/front.svg", "label": {}, "pad": 13, "view": [70, 0, 90, 60],
  "dims": [], "callouts": [] }
```

- `pad`: room around the drawing for labels, in mm on the page. One number, or `[top, right, bottom, left]`.
- `view`: shows only this part of the drawing, enlarged (`x, y, width, height` in drawing units).
- `w`, `h`: share of the row or column when cells should not be equal.

**dims** (points in drawing units, `offset` in mm on the page):

```json
{ "code": "A", "from": [0, 420], "to": [380, 420], "axis": "h", "offset": 5 }
```

- `axis`: `h` or `v`; without it the line follows the two points.
- `offset`: moves the line away from the outer of the two points. Positive is down or right, negative is up or left. `0` draws it on the `from` point.
- `labelAt`: puts the label elsewhere, in drawing units.
- `text`: prints a text or number instead of a coded measurement.
- `path`: list of points on the edge, instead of `from` and `to`, for a length measured along a curve. `offset` moves the line off the edge: for points listed left to right, positive is below and negative is above.
- `notToScale: true`: for a size that the flat cannot show true to scale (over a curve, on a bent part).

**callouts**: `{ "n": 1, "at": [40, 350], "label": [-55, 350] }`. `at` is the part, `label` the number. Labels may sit outside the viewBox.

## Pages

Each page has a `type` and optionally its own `title`.

| Type | Fields |
|---|---|
| `overview` | `facts`: rows of `[label, text]` · `rules`: list · `drawings`: flat list, used when a colourway has no `images` · `imagesWidth` · `imageFit` (`contain`, or `cover` to fill the cell and crop) |
| `parts` | `parts`: `{ n, name, material, colour }`, where `colour` is a token name or a hex value (default `fabric`) · `drawings`: rows, `[[a, b], [c]]` · `tableWidth` |
| `measurements` | `drawings`: rows · `notes` · `drawingsHeight` (default 100). The table comes from `measurements` |
| `details` | `items`: `{ title, text or steps, drawing or image }`, up to 6 · `columns` · `textHeight` (default 25) |
| `placement` | `notes`: `{ n, title, text }` · `drawings`: rows · `textWidth` |
| `artwork` | `items`: `{ file, title, technique, width, height, dims, callouts }` · `rules`. Width and height are drawn for you; use `dims` for the rest, such as the limit of the visible part. Drawn at actual size when it fits; otherwise the page says at what scale |
| `colourways` | `drawings`: flat list, shown in every colour · `footer` |
| `samples` | `blocks`: `{ title, items, ordered }` · `quote`: rows for the factory to fill in · `files`: rows of `[label, names]` |

A page holds 279 × 165 mm. If `check.mjs` says that content is cut, shorten the text first, then split the page in two.

## Other languages

Page titles and headings exist in English, Chinese and French. For another language, add them in the data; anything missing falls back to English:

```json
"ui": { "de": { "pack": "Techpack", "parts": "Teile und Materialien", "measurements": "Maße" } }
```

The keys are at the top of `scripts/lib.mjs`.

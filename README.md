# Tech pack skill for Claude

Give Claude a sketch or a photo of a product. Get back the document a factory needs to quote it and make it.

![A hand-drawn tote bag on the left, the finished tech pack in English and Chinese on the right](docs/from-sketch-to-tech-pack.png)

A **tech pack** is the file you send to a supplier: flat drawings, sizes, materials, where the logo goes, colours, what you refuse. Without one, the factory guesses. This skill makes it for caps, T-shirts, hoodies, bags, patches, plush, packaging and small accessories.

The full example is in this repo: the [sketch](examples/tote-bag/sketch.png), the [English pack](examples/tote-bag/olive-street-tote-EN.pdf) and the [Chinese pack](examples/tote-bag/olive-street-tote-ZH.pdf).

## Install

For Claude Code:

```bash
git clone https://github.com/amilaccelerates/tech-pack-skill ~/.claude/skills/tech-pack
```

You need [Node](https://nodejs.org) 18 or later, and Chrome or Chromium. Nothing else to install.

One optional extra: to turn text into shapes, so that the factory needs no font, run `npm install opentype.js` in the folder you work in.

## Use

Start Claude Code in a folder with your drawing or photo, and ask in your own words:

> Here is my sketch, `bag.png`. Make a tech pack for my supplier, in English and Chinese. The canvas must be thick.

> I want to get this cap made. The front must stay soft. Here are two photos.

> Fais-moi une fiche technique de ce t-shirt pour l'envoyer à l'usine.

Claude reads the picture, asks only about what would change the product, draws the views, then shows you the pages. Correct it like you would correct a person: "the handles are too short", "the logo is too big".

## What you get

| | |
|---|---|
| **One PDF per language** | Overview, parts and materials, measurements, construction details, logo placement, artwork, colours, and a page for the factory's quote |
| **`artwork/`** | What gets printed or embroidered, at actual size, in SVG and PDF |
| **`drawings/`** | Every view of the product, in SVG and PDF, in real millimetres |
| **A zip** | All of it, ready to attach to an e-mail |

English, Chinese and French are built in. For another language, Claude translates the headings too.

![Measurement page: two views of the bag with red dimensions, and the table of sizes](docs/measurements.png)

![Artwork page: the print with its width and height, and how it looks on each colour](docs/artwork.png)

## How it works

1. **Claude reads the picture** and lists what it shows, and what it does not show: the inside, the lining, the type of seam.
2. **It sets the sizes.** Each one is marked as given by you, published by a brand, measured on the photo, or estimated.
3. **It draws the product in real millimetres**, and lays the drawing over your photo to compare.
4. **A script builds the pages** from one data file, so a number is written once and is the same everywhere.
5. **A second script checks them.** It compares every dimension with the drawing: if the table says 650 mm and the drawing measures 700, you get an error. It also finds missing translations, cut text and labels that overlap.
6. **Claude looks at each page**, with a checklist for facts and another for layout.

## Know before you send it

- **Estimated sizes have a `~`.** A photo does not tell you how wide a strap is. Check those numbers, or ask the factory to confirm them on a sample.
- **It is not a sewing pattern.** The factory makes its own from your sizes.
- **Order one sample first**, always, before a large order.
- **Have the Chinese read by a native speaker** if the order is big. Claude writes it and checks it; no human has read it.
- **Copy a shape, not a brand.** The skill leaves out the logo, the label and the name of a product you use as a reference.

## Run it without Claude

The scripts work on their own. From this folder:

```bash
node scripts/check.mjs examples/tote-bag/techpack.json
node scripts/build.mjs examples/tote-bag/techpack.json --out my-pack
```

| Script | What it does |
|---|---|
| `build.mjs` | Builds the PDFs, the drawings, the artwork and the zip. `--lang en` for one language, `--png` for a picture of each page |
| `check.mjs` | Lists errors and warnings |
| `overlay.mjs` | Lays a drawing over a photo |
| `lettering.mjs` | Turns text into shapes |

To make your own pack by hand, copy `examples/tote-bag/` and change `techpack.json`. Every field is explained in [references/data-format.md](references/data-format.md).

## In this repo

```
SKILL.md            what Claude follows, step by step
references/         sizes, drawing rules, Chinese terms, checklists, data format
scripts/            build, check, overlay, lettering
examples/tote-bag/  a complete example. Olive Street is an invented brand
```

## Licence

[MIT](LICENSE). Use it, change it, sell what you make with it.

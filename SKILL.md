---
name: tech-pack
description: Turns a sketch, a drawing, a mock-up or a product photo into a factory-ready tech pack - flat drawings, measurements, materials, artwork at actual size, colourways and a quote sheet - as PDF plus vector files, in English, Chinese, French or any other language. Use it whenever someone wants to get a physical product made or quoted (cap, T-shirt, hoodie, tote bag, patch, plush, packaging, small accessory), even if they never say "tech pack" - "make a technical sheet for the supplier", "I want to send this design to a factory", "fiche technique", "spec sheet", "how do I get this produced", "translate my tech pack into Chinese".
---

# Tech pack

A tech pack is the document a factory quotes from and sews from. The person reading it has never met the client, may not read English well, and will fill every gap with a guess. So the job is to leave no gap, and to say clearly which numbers are known and which are estimates.

The scripts draw the pages. Your work is the part they cannot do: reading the picture, drawing clean flats, choosing sizes honestly, and writing sentences a machine operator understands.

Needs: Node 18+ and Chrome or Chromium. `opentype.js` only for `lettering.mjs`. Below, `SKILL` is the folder of this file.

## 1. Read the picture

Look at the sketch or photo closely and list what it shows: product type, panels and parts, seams, closures, trims, artwork and where it sits, colours, every written note or size. Then list what it does **not** show: inside, back, seam type, lining, fabric weight. Those are the gaps to fill.

Ask the user only what you cannot reasonably decide and what would change the product, in one short message: usually the size, what must be exactly right, and the languages. Take a sensible default for the rest and mark it as an estimate. When the user names a product to copy the fit from ("same shape as brand X"), see `references/measuring.md`; copy the shape and the sizes, never the logo, label or name.

If the user has approved a picture, that picture is the reference. Do not regenerate it with an image model to get another view or colour: each pass changes the logo and the proportions a little, and people notice. Recolour or edit the original by code, and place logos from their real vector file.

## 2. Set the sizes

Read `references/measuring.md`. Each measurement carries a `source`: `given` (the user said it), `published` (a brand's size chart), `measured` (taken on a photo with a known length), or `estimated`. The PDF marks the last kind for the factory, and you repeat the list to the user at the end. A wrong size presented as certain costs a sample round; the same size marked as an estimate costs one e-mail.

## 3. Draw the flats

Read `references/drawing.md`. One SVG per view, **drawn in real millimetres** (viewBox 380 wide = product 380 mm wide), black line, dashed stitching, colours as tokens such as `{{fabric}}`. Real scale is what lets the checker compare every dimension with the drawing.

Trace straight-on photos instead of drawing from memory, then compare:

```bash
node SKILL/scripts/overlay.mjs photo.jpg flats/front.svg --box x,y,w,h --out check.png
```

For a picture taken at an angle, replace `--box` with `--corners` (the four corners of the part on the photo). Look at `check.png` and correct until the lines sit on the edges. For a sketch, keep the design and the intent, not the wobble: straighten lines, make symmetric parts symmetric, and follow the written sizes when they disagree with the drawing.

Turn all lettering into shapes, so the factory needs no font:

```bash
node SKILL/scripts/lettering.mjs --font font.ttf --text "LINE 1|LINE 2" --cap 16 --gap 10 --out artwork/front-print.svg
```

## 4. Write the data

Copy `examples/tote-bag/techpack.json` and change it; `references/data-format.md` explains every field. Pages, in the order a factory reads them: `overview`, `parts`, `measurements`, `details`, `placement`, `artwork`, `colourways`, `samples`. Leave out a page that has nothing to say.

How to write it:

- Short sentences, common words, one instruction each. "Sew the pocket on the back panel." A translator and an operator both have to get it right.
- Give the reason to reject, not a wish: "the print is tilted by more than 2 mm", not "good quality".
- Put the two or three things that would ruin the product in the rules box on page 1 ("the front must stay soft: no buckram, no foam").
- Write a number once in the measurement table and use `{A}` in the text.
- Say which one wins when they differ: numbers over drawings, drawings over pictures.
- Give colour codes (Pantone TCX for fabric, C for ink) only if the user gave them or you have looked them up. A colour picked from a screen is a guess: ask for physical swatches.
- State fibre content, certificates or legal compliance as a request to the factory, not as a fact.

## 5. Build and check

```bash
node SKILL/scripts/check.mjs techpack.json     # missing texts, numbers that differ, drawings off scale, cut text
node SKILL/scripts/build.mjs techpack.json --png
```

Fix every `ERROR`. Read each `WARNING` and either fix it or know why it is fine. `out/` then holds one PDF per language, `artwork/` (what the factory prints or embroiders, SVG and PDF at actual size), `drawings/` (the flats), `pictures/`, and a zip with all of it. `out/.work/` holds a picture of each page.

**Look at every page picture**, even after "No errors": the script cannot see an arrow pointing at the wrong seam or a logo in the wrong colour. Go through `references/review.md` twice: once for facts, once for layout.

Show the user the first language before you translate. Corrections are cheaper in one language.

## 6. Translate

For Chinese read `references/chinese.md`. Translate from the final text, keep every number and file name identical, then run `check.mjs` again. When you can start another agent, give it both PDFs and ask for errors only, without telling it what you think of the text: a fresh reader finds what the translator cannot see. Tell the user that no native speaker has read it, unless one has.

## 7. Hand over

Give the zip and the PDFs, then, in a few plain lines: the estimated sizes to confirm, anything you decided for them, and the next step (ask for one sample before any bulk order). Do not describe the pack as final while sizes are estimated.

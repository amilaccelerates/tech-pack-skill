# Flat drawings

A flat shows the whole product, assembled and seen straight on: no shading, no folds, no perspective. It exists so that a seam, an edge and a row of stitching cannot be confused.

## Rules for the SVG

- `viewBox` in real millimetres. Start it a little before 0 so that strokes on the edge are not cut: `viewBox="-1 -1 382 422"`.
- Cut edges and seams: solid line, about 0.4 to 0.5 % of the width of the drawing. Stitching: thinner, dashed, `fill="none"`.
- Colours as tokens: `fill="{{fabric}}"`, `stroke="{{line}}"`, `stroke="{{stitch}}"`, `fill="{{art}}"`, `{{inside}}`, `{{trim}}`. One file then serves every colourway.
- Draw back to front: far handle, inside, body, seams, stitching, artwork.
- Plain shapes and paths. No filters, no bitmaps, no `<style>` (rules from two drawings would mix on the same page), no live text in artwork files.
- Symmetric product: draw one half and mirror it with `transform="translate(W 0) scale(-1 1)"`. Hand-placed halves never match.
- Put the artwork in the flat by copying the paths of the artwork file inside a `<g transform>`, so both stay the same shape.

## Views to draw

Front and back always. Side when depth matters. Inside when there is a lining, a pocket, a label or a tape. Then an enlarged detail for each thing that is hard to describe: a closure, a seam in cross-section, a corner. `view` can crop a detail out of an existing flat, which keeps both consistent.

## Curved products

A cap, a plush or a sleeve is round, so a front view cannot show every length at its true size. Still draw the product **assembled, as it looks in the hand**, on every page. The reader must recognise the product at once.

- Do not draw a single panel spread flat. You would have to invent its outline, it looks like nothing the client knows (a cap front turns into a pointed arch), and a factory could take it for a sewing pattern.
- Put each length on the view where it is seen from the side. The height of a cap crown goes along the front edge of the **side** view, as a `path` with an `offset`, not down the middle of the front view and through the lettering.
- Write "over the curve" in the measurement table for these lengths, "straight across" for the others.
- Placement goes on the assembled views: a distance from a seam or an edge to the artwork, plus "centred".
- The true size and shape of the artwork are on the artwork page. On the views, narrow it towards the sides, and write that it looks narrower there because the product is round.

## Tracing a photo

1. Pick the straightest photo. Note the pixel position of the four extreme edges: this is `--box`.
2. Convert pixels to mm with one ratio per axis, and write the main outline with a few curve points, on corners and where the curvature changes. Many small points make a nervous line.
3. Run `overlay.mjs`, look, move the points, run it again. Three rounds are normal.
4. Add seams and stitching from the photo. Count the rows of stitching.
5. If the photo is a rendering, some details will be wrong or missing. Decide the right number, write it, and note that the picture differs.

With only a three-quarter photo, use it for construction and proportions (`overlay.mjs --corners` checks one flat part of it, such as a logo), draw the front view from the sizes, and mark the unseen views as your proposal.

## From a sketch

Read the notes first: they carry the decisions. Keep proportions where no size is given. Where a size and the drawing disagree, follow the size and tell the user. Send the clean flats back for approval before you write eight pages around them.

## Artwork

- Use the client's vector file. If there is only a picture, trace it, compare it with `overlay.mjs`, and tell the user that it is a trace.
- Embroidery: strokes of at least 1 mm, letters of at least 5 mm, no gradients. Thin gaps close up.
- Screen print: one layer per colour; lines of at least 0.3 mm, or 0.5 mm for light ink on dark cloth.
- When a seam or a binding covers part of the artwork, extend the artwork 5 mm under it and show the visible limit.
- These limits are common practice. The factory's own limits come first.

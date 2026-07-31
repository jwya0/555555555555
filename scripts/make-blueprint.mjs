/**
 * Blueprint plate — public/images/brand/exploded-blueprint*.png
 *
 * Room 03 draws the exploded watch as a transparent cutout so it sits on the
 * page surface rather than in a box of its own colour.
 *
 * The source render already carries that cutout in its own alpha channel — about
 * 69% of the frame is fully transparent, 30% is opaque, and there is a proper
 * soft edge between them. So this script does not key anything: it resizes, and
 * it measures.
 *
 * Worth recording, because it cost an afternoon: the source *looks* like it sits
 * on a grey vignette when opened in a viewer that composites transparency
 * against grey, and keying that "background" out is a genuinely hard problem —
 * the glow bridges the object and the backdrop in both saturation and
 * brightness, and a flood fill trades the bezel's open ring against a hole
 * punched in the glass lens, because both are large smooth regions fully
 * enclosed by watch. None of that work was necessary. Check for an alpha channel
 * before writing a matte.
 *
 *   node scripts/make-blueprint.mjs            # write the assets
 *   node scripts/make-blueprint.mjs --measure  # print plate geometry
 *
 * --measure prints the ink profile that Room 03's desktop callout anchors are
 * read off. Those anchors are fractions of *this* image, so re-run it and update
 * them whenever the source changes — never hand-tune them against a screenshot.
 */

import { fileURLToPath } from "node:url";
import { stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const SRC = path.join(ROOT, "source-assets/exploded-blueprint-source.png");
const OUT_DIR = path.join(ROOT, "public/images/brand");

/* Two outputs. Desktop shows the whole plate and never crops it, so detail is
 * what matters. Mobile draws it at roughly a third of a 3x phone's width, where
 * a larger file costs decode time and GPU texture for pixels nobody resolves. */
const OUTPUTS = [
  { file: "exploded-blueprint.png", scale: 1 },
  { file: "exploded-blueprint-mobile.png", scale: 0.62 },
];

/** Drop islands too small to be part of the watch.
 *
 *  The smallest thing that has to survive is a case screw, a few thousand pixels
 *  of coverage, so anything far below that is a stray speck in the render rather
 *  than a component. */
function despeckle(alpha, w, h, minArea) {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const island = new Int32Array(w * h);

  for (let start = 0; start < w * h; start++) {
    if (seen[start] || alpha[start] <= 0.08) continue;
    let sp = 0;
    let n = 0;
    stack[sp++] = start;
    seen[start] = 1;
    while (sp > 0) {
      const i = stack[--sp];
      island[n++] = i;
      const x = i % w;
      const y = (i - x) / w;
      const push = (j) => {
        if (!seen[j] && alpha[j] > 0.08) {
          seen[j] = 1;
          stack[sp++] = j;
        }
      };
      if (x > 0) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (y > 0) push(i - w);
      if (y < h - 1) push(i + w);
    }
    if (n < minArea) for (let k = 0; k < n; k++) alpha[island[k]] = 0;
  }
}

async function main() {
  const measureOnly = process.argv.includes("--measure");

  const src = sharp(SRC).ensureAlpha();
  const { width: w, height: h } = await src.metadata();
  const raw = await src.raw().toBuffer();

  const alpha = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = raw[i * 4 + 3] / 255;

  despeckle(alpha, w, h, Math.round(w * h * 0.0002));

  if (measureOnly) {
    report(alpha, w, h);
    return;
  }

  /* Colour is carried straight over, except under fully transparent pixels,
     where it is flattened to zero. Those pixels are invisible either way, but
     the render still has the backdrop's vignette sitting under them — and a
     smoothly varying field across 69% of the frame is expensive to compress and
     costs nothing to discard. It takes the desktop plate from 3.7MB to well
     under half that. */
  const out = Buffer.alloc(w * h * 4);
  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    const a = Math.round(alpha[i] * 255);
    out[p] = a ? raw[p] : 0;
    out[p + 1] = a ? raw[p + 1] : 0;
    out[p + 2] = a ? raw[p + 2] : 0;
    out[p + 3] = a;
  }

  for (const { file, scale } of OUTPUTS) {
    const dest = path.join(OUT_DIR, file);
    const dw = Math.round(w * scale);
    const dh = Math.round(h * scale);

    await sharp(out, { raw: { width: w, height: h, channels: 4 } })
      .resize({ width: dw, height: dh, kernel: "lanczos3", fit: "fill" })
      .png({ compressionLevel: 9, palette: false })
      .toFile(dest);

    const { size } = await stat(dest);
    console.log(
      `wrote ${path.relative(ROOT, dest)}  ${dw}x${dh}  ${(size / 1048576).toFixed(2)} MB`,
    );
  }
}

/** Plate geometry, for the desktop callout anchors.
 *
 *  Prints the alpha profile in bands, with: total ink, the ink sitting on the
 *  plate's own centre axis, and the left/right extent of ink as a fraction of
 *  width. A callout marker is only ever placed on a row where the axis figure is
 *  non-zero — that check is the whole point, and it is what caught the bezel,
 *  whose geometric middle is the open ring and therefore points at nothing. */
function report(alpha, w, h) {
  const ROWS = 70;
  const axis = Math.round(w / 2);
  const band = h / ROWS;
  console.log("  y      ink   axis   left  right   profile");
  for (let r = 0; r < ROWS; r++) {
    const y0 = Math.floor(r * band);
    const y1 = Math.floor((r + 1) * band);
    let ink = 0;
    let axisInk = 0;
    let left = w;
    let right = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < w; x++) {
        const a = alpha[y * w + x];
        if (a > 0.5) {
          ink += a;
          if (x < left) left = x;
          if (x > right) right = x;
        }
      }
      for (let x = axis - 18; x <= axis + 18; x++) axisInk += alpha[y * w + x];
    }
    const dens = ink / ((y1 - y0) * w);
    const axisDens = axisInk / ((y1 - y0) * 37);
    console.log(
      [
        (r / ROWS).toFixed(3),
        dens.toFixed(3).padStart(7),
        axisDens.toFixed(2).padStart(6),
        (right > 0 ? left / w : 0).toFixed(3).padStart(7),
        (right > 0 ? right / w : 0).toFixed(3).padStart(7),
        "  " + "#".repeat(Math.round(dens * 120)),
      ].join(""),
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/**
 * Hero frames — public/hero/frame-NN.webp
 *
 * The hero scrubs the watch apart as you scroll. On a pointer device that is a
 * <video> seeked frame by frame, which is the sharpest and smallest way to ship
 * eight seconds of motion.
 *
 * On a phone it cannot be. Three separate things break it, and only one of them
 * is fixable in code:
 *
 *   - iOS will not load or decode a video without permission to play it, and
 *     Low Power Mode withdraws that permission entirely. A phone below 20%
 *     battery therefore shows an empty hero, which is exactly what was reported.
 *   - WebKit has a long-standing bug compositing a masked <video> inside a
 *     transformed ancestor: it renders nothing until something forces a repaint.
 *   - Even when it works, seeking a video is a decode per frame on the main
 *     thread, and that is the single most expensive thing the page does.
 *
 * Still images have none of those properties. They need no playback permission,
 * they are unaffected by Low Power Mode, they composite like any other image,
 * and they are decoded once up front rather than on every scroll frame. This
 * extracts a handful of them so the phone can flip through instead of seek.
 *
 * It is also *smaller*: sixteen WebP frames come to roughly a sixth of the
 * 2.7MB the mobile video costs.
 *
 *   node scripts/make-hero-frames.mjs
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, readdirSync, statSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const SRC = path.join(ROOT, "source-assets/hero-explode-mobile.mp4");
const OUT_DIR = path.join(ROOT, "public/hero");

/* Duration and frame rate of the encode, from scripts/compress-video.mjs. */
const DURATION = 8.042;
const FPS = 24;

/* Sixteen is where this stops being visibly steppy.
 *
 * The scrub is a slow camera move over an object coming apart, not fast action,
 * so the eye tolerates a low frame count far better than it would in playback —
 * and every extra frame is both payload and, more importantly, decoded bitmap
 * held in memory for the whole session. Sixteen at this size is about 30MB
 * resident, which is the real ceiling here, not the download. */
const FRAMES = 16;

/* Native resolution of the mobile encode. Kept as-is so the phone gets exactly
   the sharpness it gets today — no better, no worse. */
const WIDTH = 602;

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

for (let i = 0; i < FRAMES; i++) {
  /* Sampled across the clip inclusive of both ends, so frame 0 is the whole
     watch and the last frame is the fully exploded array — the two states the
     room is actually about.

     The back-off is a full frame interval, not a token amount. Asking for a
     timestamp inside the *final* frame lands past the last packet ffmpeg will
     decode, and it writes an empty file rather than failing. */
  const t = (i / (FRAMES - 1)) * (DURATION - 1 / FPS);
  const dest = path.join(OUT_DIR, `frame-${String(i).padStart(2, "0")}.webp`);

  execFileSync(
    ffmpegPath,
    [
      "-y",
      "-i", SRC,
      // After -i, so this is an accurate decode-and-discard seek rather than a
      // jump to the nearest packet. Slower, but the clip is eight seconds of
      // all-intra video, and accuracy at the tail is what matters here.
      "-ss", t.toFixed(3),
      "-frames:v", "1",
      "-vf", `scale=${WIDTH}:-2`,
      "-c:v", "libwebp",
      "-quality", "78",
      "-compression_level", "6",
      dest,
    ],
    { stdio: "ignore" },
  );
}

/* Verify, because ffmpeg reports success for a frame it never wrote.
 *
 * The first version of this script produced fifteen good frames and one
 * eight-byte stub, exited zero, and printed a total that looked entirely
 * plausible. A malformed hero frame is not something to discover on a phone. */
for (const f of readdirSync(OUT_DIR).sort()) {
  const p = path.join(OUT_DIR, f);
  const { size } = statSync(p);
  const head = readFileSync(p).subarray(0, 12).toString("latin1");
  if (size < 1000 || !head.startsWith("RIFF") || !head.includes("WEBP")) {
    throw new Error(`${f} is not a usable WebP (${size} bytes, header "${head}")`);
  }
}

const files = readdirSync(OUT_DIR);
const bytes = files.reduce((n, f) => n + statSync(path.join(OUT_DIR, f)).size, 0);
const video = statSync(SRC).size;
console.log(
  `wrote ${files.length} frames → ${path.relative(ROOT, OUT_DIR)}  ` +
    `${(bytes / 1024).toFixed(0)} KB total ` +
    `(the video they replace on mobile is ${(video / 1024).toFixed(0)} KB)`,
);

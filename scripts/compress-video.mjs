import ffmpegPath from "ffmpeg-static";
import { execFileSync } from "node:child_process";

const SRC = "source-assets/hero-explode-source.mp4";

function run(label, args) {
  console.log(`\n--- ${label} ---`);
  execFileSync(ffmpegPath, args, { stdio: "inherit" });
}

// Scroll-scrubbed video needs every frame to be a cheap, independent seek
// target. A normal long-GOP encode puts keyframes seconds apart, so scrubbing
// forces the decoder to walk forward from the last keyframe on every scroll
// tick — it gets slower and jankier the further into the clip you scroll.
// All-intra (-g 1, no B-frames) makes every frame a keyframe, so any
// currentTime jump is a single independent decode.
//
// COLOUR RANGE — deliberately left untagged. Read this before "fixing" it.
//
// The source is full-range (its raw luma spans 0–255, backdrop at Y=242) and
// carries no colour metadata, so a browser guesses limited-range and expands
// on decode. That lands the backdrop near white, which is the tone this page
// wants anyway.
//
// Tagging it `-color_range pc` looks like the correct fix and is worse in
// practice: ffmpeg inserts a full→limited conversion ahead of the encoder and
// then tags the squashed result as full range, so the backdrop decodes at 224
// — a muddy grey — and the file now lies about itself. `-pix_fmt yuvj420p`
// does not prevent this.
//
// None of it needs to be exact, because the page does not assume a value: the
// hero samples the decoded frame at runtime and matches whatever the browser
// actually produces (see makeSampler in RoomObject). That also means each
// browser matches its own decode, which no amount of tagging can guarantee.
const SCRUB_ENCODE = [
  "-c:v", "libx264", "-preset", "medium",
  "-g", "1", "-bf", "0", "-sc_threshold", "0",
  "-pix_fmt", "yuv420p",
  "-movflags", "+faststart",
  "-an",
];

// Source (1248x1660, portrait) has a "KlingAI 3.0" watermark baked into the
// bottom-center-right. delogo in-paints it from the surrounding (plain
// near-white) pixels, and must run before scaling since its box is in
// source-resolution coordinates.
const DELOGO = "delogo=x=970:y=1580:w=260:h=70:show=0";

const chain = (h) => `${DELOGO},scale=-2:${h}`;

run("desktop mp4", [
  "-y", "-i", SRC,
  "-vf", chain(1280),
  ...SCRUB_ENCODE, "-crf", "23",
  "public/video/hero-explode-desktop.mp4",
]);

// Mobile: halved frame for cellular networks.
run("mobile mp4", [
  "-y", "-i", SRC,
  "-vf", chain(800),
  ...SCRUB_ENCODE, "-crf", "26",
  // Not under public/. Nothing on the site loads this any more — the phone
  // scrubs a WebP frame sequence instead (see make-hero-frames.mjs, which takes
  // this as its input), so shipping it would be 2.6MB served to nobody.
  "source-assets/hero-explode-mobile.mp4",
]);

// Poster comes off the same pipeline so it cannot drift from the video's
// opening backdrop.
run("poster", [
  "-y", "-i", SRC,
  "-vf", `${DELOGO},scale=-2:1280`,
  "-frames:v", "1", "-update", "1", "-q:v", "3",
  "public/images/brand/hero-poster.jpg",
]);

console.log("\nDone.");

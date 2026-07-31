"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Image from "next/image";
import { gsap, ScrollTrigger, scrubFor, isTouchOnly, TOUCH_QUERY } from "@/lib/gsap";
import { FIELD } from "./FieldMorph";
import { scrollTo } from "./SmoothScroll";
import { INGRESS_DONE } from "./Ingress";

/** Fallback backdrop curve, measured off the encoded file: the studio field
 *  brightens as the camera settles (242 → 251), then darkens and develops a
 *  vertical gradient as it pulls back to hold the exploded array (top 236 /
 *  bottom 226 by the last frame). One entry per second of clip.
 *
 *  Only used until the first live sample lands, and as the answer if sampling
 *  is unavailable. */
const BACKDROP: Array<[top: number, bottom: number]> = [
  [242, 242], // 0s
  [251, 251], // 1s
  [251, 252], // 2s
  [250, 252], // 3s
  [247, 246], // 4s
  [244, 238], // 5s
  [241, 233], // 6s
  [240, 231], // 7s
  [236, 226], // 8s
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function curveAt(p: number): [number, number] {
  const x = p * (BACKDROP.length - 1);
  const i = Math.min(Math.floor(x), BACKDROP.length - 2);
  const f = x - i;
  return [
    lerp(BACKDROP[i][0], BACKDROP[i + 1][0], f),
    lerp(BACKDROP[i][1], BACKDROP[i + 1][1], f),
  ];
}

/** Frame rate of the encode. Owned by scripts/compress-video.mjs (`-r` is not
 *  passed, so it is the source's 24fps) and the seek quantiser below depends on
 *  it: the whole point is to only ask the decoder for frames that exist. */
const FPS = 24;

/** How many stills the touch path flips through. Must match the count written by
 *  scripts/make-hero-frames.mjs. */
const HERO_FRAMES = 16;

type Mode = "poster" | "frames" | "video";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

/** Reads which scrubber this device should get. See the note at its use site. */
function readMode(): Mode {
  if (window.matchMedia(REDUCED_QUERY).matches) return "poster";
  return window.matchMedia(TOUCH_QUERY).matches ? "frames" : "video";
}

function subscribeToInput(onChange: () => void) {
  const queries = [window.matchMedia(TOUCH_QUERY), window.matchMedia(REDUCED_QUERY)];
  queries.forEach((q) => q.addEventListener("change", onChange));
  return () => queries.forEach((q) => q.removeEventListener("change", onChange));
}

/** Reads the video's own backdrop straight off the current frame.
 *
 *  Hardcoding the colour means the page and the video agree only for as long
 *  as nobody re-encodes the clip — and a re-encode that changes the colour
 *  range shifts every displayed value while the numbers in the source file
 *  stay exactly the same, so the mismatch arrives silently. Sampling the
 *  decoded frame removes the assumption: whatever the video is, the page
 *  becomes that.
 *
 *  Samples the left margin at two heights, which is backdrop for the whole
 *  clip — the components spread vertically, never into the outer corners.
 *
 *  Called **once**, at calibration. `getImageData` is a synchronous GPU→CPU
 *  pipeline flush; running it during the scrub — which is what this used to do,
 *  on a throttle, while the decoder was mid-seek — is one of the most expensive
 *  things it is possible to do on a phone per frame. One readback establishes the
 *  offset between this browser's decode and the measured curve, and the curve
 *  carries the rest. */
function makeSampler(video: HTMLVideoElement) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  return (): [number, number] | null => {
    if (video.readyState < 2) return null;
    try {
      ctx.drawImage(video, 0, 0, 32, 32);
      // One readback covering both sample regions rather than two.
      const px = ctx.getImageData(0, 0, 32, 32).data;
      const mean = (x0: number, y0: number) => {
        let s = 0;
        for (let y = y0; y < y0 + 2; y++) {
          for (let x = x0; x < x0 + 2; x++) {
            const i = (y * 32 + x) * 4;
            s += (px[i] + px[i + 1] + px[i + 2]) / 3;
          }
        }
        return s / 4;
      };
      return [mean(1, 2), mean(1, 28)];
    } catch {
      return null; // never let a sampling failure break the scrub
    }
  };
}

export default function RoomObject() {
  const wrap = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cue = useRef<HTMLDivElement>(null);

  /* Which scrubber to mount.
   *
   * The server always answers "poster", so the markup it sends contains neither
   * a <video> nor a canvas. That is the point: a <video> in the document is
   * fetched even when it is hidden, and a phone has no use for 2.6MB of desktop
   * clip. React re-renders with the real answer immediately after hydration, and
   * the poster underneath covers the one frame in between.
   *
   * Subscribed rather than read once, so switching input device — plugging a
   * mouse into a tablet, or the reverse — moves the room to the right scrubber
   * instead of leaving it on whatever was true at load. */
  const mode = useSyncExternalStore(subscribeToInput, readMode, () => "poster" as Mode);

  useEffect(() => {
    const el = wrap.current;
    const bg = backdrop.current;
    const st = stage.current;
    if (!el || !bg || !st || mode === "poster") return;

    const vid = video.current;
    const cnv = canvas.current;
    if (mode === "video" ? !vid : !cnv) return;

    const sample = vid ? makeSampler(vid) : null;

    const ctx = gsap.context(() => {
      let painted = "";

      const paint = (top: number, bottom: number, progress = 0) => {
        // The rest of the page sits on one flat colour, so the hero has to
        // arrive at that colour by the time its pin releases — otherwise the
        // handover shows up as a band across the top of the next room. The
        // video's own backdrop is tracked for the whole scrub and then eased
        // onto the page colour over the last stretch, where the array is
        // fully open and a few levels of lift is invisible.
        const k = gsap.utils.clamp(0, 1, (progress - 0.82) / 0.18);
        // Clamped because the curve now carries a calibration offset, which can
        // push a value that was already near 252 past the top of the range.
        const t = Math.round(
          gsap.utils.clamp(0, 255, gsap.utils.interpolate(top, FIELD[0], k)),
        );
        const b = Math.round(
          gsap.utils.clamp(0, 255, gsap.utils.interpolate(bottom, FIELD[1], k)),
        );
        const key = `${t}:${b}`;
        // Repainting a full-viewport gradient is the one non-composited thing
        // in this scene. The values move slowly, so skipping writes that would
        // not change a pixel takes it from every frame to a few dozen total.
        if (key === painted) return;
        painted = key;
        bg.style.backgroundImage = `linear-gradient(to bottom, rgb(${t},${t},${t}), rgb(${b},${b},${b}))`;
      };

      paint(...curveAt(0), 0);

      /* Backdrop, from the measured curve plus a one-time calibration offset.
       *
       * `curveAt` was measured off this exact encode, so the shape is right; the
       * offset absorbs whatever this browser's decode does to the absolute
       * levels. That keeps the original guarantee — the page becomes whatever the
       * video is, with nothing assumed — while doing zero readbacks per frame. */
      let offset: [number, number] = [0, 0];
      const syncBackdrop = (progress: number) => {
        const [t, b] = curveAt(progress);
        paint(t + offset[0], b + offset[1], progress);
      };

      const calibrate = () => {
        const live = sample?.();
        if (!live) return;
        const base = curveAt(0);
        offset = [live[0] - base[0], live[1] - base[1]];
        paint(live[0], live[1], 0);
      };

      /* Seek coalescing.
       *
       * Two things were wrong here. The target was compared against a 0.02s
       * deadband — less than half of this clip's 41.7ms frame interval — so it
       * admitted seeks that resolve to the picture already on screen. And nothing
       * checked whether the decoder was still working: a fast flick queued dozens
       * of seeks, every one of which but the last was decoded and thrown away.
       *
       * So: quantise to real frame indices, keep at most one seek in flight, and
       * hold only the newest target. A flick now costs one decode of the frame
       * the finger actually stopped on. Landing mid-frame keeps which side of a
       * boundary the decoder picks from being a rounding question. */
      let want = -1;
      let shown = -1;
      let sentAt = 0;

      const pump = () => {
        if (!vid || want < 0 || want === shown) return;
        // 500ms is a stall escape, not a throttle: if a `seeked` event is ever
        // dropped, the next scroll recovers instead of the video freezing.
        if ((vid.seeking || sentAt > 0) && performance.now() - sentAt < 500) return;
        shown = want;
        sentAt = performance.now();
        vid.currentTime = (want + 0.5) / FPS;
      };

      const onSeeked = () => {
        sentAt = 0;
        pump();
      };

      /* Show frame 0 by seeking to it, never by playing.
       *
       * This used to call `vid.play()` and pause on the returned promise, to force
       * the first frame to decode before the opening scrub needed it. On Safari
       * that promise can take long enough to settle that several frames are
       * visibly played before the pause lands, which reads as the hero autoplaying
       * itself the moment the page opens. There is now no `.play()` anywhere in
       * this component: the scrub has only ever moved the video by assigning
       * currentTime, and the first frame goes through that same coalescing path as
       * every other seek, so there is one mechanism and no way for playback to
       * start on its own.
       *
       * readyState is checked as well as listened for, because with `preload`
       * auto and a warm cache the metadata can already be there before this
       * listener attaches, and the event would never fire. */
      const showFirstFrame = () => {
        want = 0;
        pump();
      };

      /* ---- the frame path -------------------------------------------------
       *
       * Sixteen stills, decoded once up front and then blitted. Where the video
       * path spends a decode per scroll frame and depends on playback permission
       * the browser may refuse, this spends nothing per frame and depends on
       * nothing: images load under Low Power Mode, and they composite the same as
       * any other image.
       *
       * Drawn into a canvas rather than swapped between stacked <img> elements so
       * there is a single layer to composite instead of sixteen, and no chance of
       * a swap costing a decode. */
      const frames: HTMLImageElement[] = [];
      const g = cnv?.getContext("2d", { alpha: false }) ?? null;
      let loaded = false;
      let drawn = -1;

      const sizeCanvas = () => {
        if (!cnv || !g) return;
        // Capped at 2: past that the backing store grows faster than anyone can
        // resolve the difference on an eight-second scrub of a soft render.
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const r = cnv.getBoundingClientRect();
        const w = Math.max(1, Math.round(r.width * dpr));
        const h = Math.max(1, Math.round(r.height * dpr));
        if (cnv.width === w && cnv.height === h) return;
        cnv.width = w;
        cnv.height = h;
        drawn = -1; // resizing clears the canvas, so the current frame must redraw
      };

      const draw = (i: number) => {
        if (!loaded || !g || !cnv || i === drawn) return;
        const img = frames[i];
        if (!img) return;
        drawn = i;
        // object-cover, by hand: the canvas is told its own size in device
        // pixels, so CSS cannot do this for us.
        const s = Math.max(cnv.width / img.width, cnv.height / img.height);
        const dw = img.width * s;
        const dh = img.height * s;
        g.drawImage(img, (cnv.width - dw) / 2, (cnv.height - dh) / 2, dw, dh);
      };

      if (mode === "frames") {
        sizeCanvas();
        Promise.all(
          Array.from({ length: HERO_FRAMES }, (_, i) => {
            // createElement, not `new Image()` — `Image` is next/image in this
            // module, and calling it as a constructor fails at build time.
            const img = document.createElement("img");
            img.src = `/hero/frame-${String(i).padStart(2, "0")}.webp`;
            // decode() rather than onload, so the first draw cannot land on an
            // image the browser has fetched but not yet made drawable.
            return img
              .decode()
              .then(() => {
                frames[i] = img;
              })
              .catch(() => {});
          }),
        ).then(() => {
          loaded = true;
          draw(want < 0 ? 0 : want);
        });
      }

      if (vid) {
        vid.addEventListener("seeked", onSeeked);
        vid.addEventListener("loadeddata", calibrate, { once: true });
        vid.addEventListener("loadedmetadata", showFirstFrame, { once: true });
        if (vid.readyState >= 1) showFirstFrame();
      }

      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => `+=${window.innerHeight * (isTouchOnly() ? 2.4 : 4.6)}`,
          pin: true,
          scrub: scrubFor(0.55),
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefresh: sizeCanvas,
          onUpdate: (self) => {
            if (vid) {
              const d = vid.duration;
              if (d && !Number.isNaN(d)) {
                want = Math.round(self.progress * (Math.round(d * FPS) - 1));
                pump();
              }
            } else {
              want = Math.round(self.progress * (HERO_FRAMES - 1));
              draw(want);
            }
            syncBackdrop(self.progress);
          },
        },
      })
        // Camera. Pushes in while the watch is still whole and compact, then
        // eases back out as the components spread, so the array is never
        // cropped at the point it finally opens up.
        .fromTo(st, { scale: 1 }, { scale: 1.07, duration: 0.4 }, 0)
        .to(st, { scale: 0.95, duration: 0.6 }, 0.4)
        // The cue has done its job the moment you act on it.
        .to(cue.current, { autoAlpha: 0, duration: 0.08 }, 0);

      /* Re-order and re-measure every trigger on the page, because this one
       * arrived late and it is the tallest thing on the site.
       *
       * ScrollTrigger refreshes in creation order, accumulating pin spacing as it
       * goes: a trigger measured before an earlier pin exists never learns about
       * the space that pin reserves. This room's pin is created after hydration
       * rather than on mount — that is what keeps a 2.6MB video out of a phone's
       * markup — so every room below it had already measured a document without
       * this room's ~460vh of spacer in it.
       *
       * Room 03's pin was landing 4140px early as a result, which is exactly this
       * pin's length, and the section rendered as an empty field. Plain refresh()
       * cannot fix it: it walks the same wrong order and recomputes the same wrong
       * answer. sort() is what puts them back into document order first. */
      ScrollTrigger.sort();
      ScrollTrigger.refresh();

      // Arrives when the ingress hands over, not on a scroll — its whole
      // purpose is to be there before the first scroll happens.
      const showCue = () =>
        gsap.to(cue.current?.firstElementChild ?? [], {
          autoAlpha: 0.65,
          y: 0,
          duration: 1.4,
          ease: "expo.out",
        });
      gsap.set(cue.current?.firstElementChild ?? [], { y: 14 });
      window.addEventListener(INGRESS_DONE, showCue, { once: true });

      // gsap.context reverts tweens and triggers, not raw listeners — these have
      // to be unbound by hand or they outlive the component. The old `seeked`
      // handler was leaked exactly this way, and it ran a readback every time a
      // scroll-driven seek completed.
      return () => {
        if (vid) {
          vid.removeEventListener("seeked", onSeeked);
          vid.removeEventListener("loadeddata", calibrate);
          vid.removeEventListener("loadedmetadata", showFirstFrame);
        }
        window.removeEventListener(INGRESS_DONE, showCue);
        // Let the decoded frames go. Sixteen stills at this size are tens of
        // megabytes resident, which is worth holding while the room is mounted
        // and worth nothing at all once it is not.
        frames.length = 0;
      };
    }, el);

    return () => ctx.revert();
  }, [mode]);

  return (
    <div ref={wrap} id="object" className="relative">
      <section className="relative h-[100dvh] w-full overflow-hidden">
        <div ref={backdrop} className="absolute inset-0" />

        {/* Stage. The video is portrait; on a landscape viewport it occupies a
            centred column and the type lives in the margins beside it. */}
        <div
          ref={stage}
          className="absolute inset-0 flex items-center justify-center will-change-transform"
        >
          {/* Portrait source. Constrained by width on phones and by height on
              landscape viewports — sizing it by height everywhere pushes a
              634px-wide frame into a 390px screen and quietly crops the
              components off both sides at exactly the moment they spread. */}
          <div
            className="relative w-full max-h-full lg:h-full lg:w-auto"
            style={{ aspectRatio: "962 / 1280" }}
          >
            {/* The floor under everything else.
             *
             * Rendered on the server and never removed, so the hero has the watch
             * in it before any JavaScript decides anything, and still has it if
             * the scrubber above never arrives. That last part is the whole point:
             * the reported blank hero was a video that could not load, sitting on
             * nothing. Whatever else fails now, this is what is behind it. */}
            <div className="feather absolute inset-0 h-full w-full">
              <Image
                src="/images/brand/hero-poster.jpg"
                alt="An augmented G-Shock watch"
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 45vw"
                className="object-cover"
              />
            </div>

            {/* The scrubber, chosen after mount rather than by a media query.
             *
             * Neither branch is rendered on the server, and that is deliberate:
             * a <video> in the markup is fetched even when CSS has hidden it, so
             * the only way a phone avoids paying for 2.6MB it will never play is
             * for the element not to exist. The poster above is what fills the
             * gap until this resolves, which is one frame.
             *
             * The feather is on this wrapper rather than on the media itself. A
             * masked <video> inside a transformed ancestor — and the stage is
             * scaled on every frame of the pin — is a shape WebKit is known to
             * mishandle, rendering nothing until something forces a repaint. */}
            {mode !== "poster" && (
              <div className="feather absolute inset-0 h-full w-full">
                {mode === "video" ? (
                  <video
                    ref={video}
                    muted
                    playsInline
                    preload="auto"
                    aria-label="An augmented G-Shock separating into its components"
                    className="absolute inset-0 h-full w-full object-cover"
                    /* Its own compositing layer, so the mask above composites a
                       finished texture rather than re-rasterising decoded video. */
                    style={{ transform: "translateZ(0)" }}
                  >
                    <source src="/video/hero-explode-desktop.mp4" />
                  </video>
                ) : (
                  <canvas
                    ref={canvas}
                    aria-label="An augmented G-Shock separating into its components"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* The only type in this room: the one thing a pinned, scroll-driven
            hero has to tell you, or you sit and wait for it to autoplay. */}
        <div
          ref={cue}
          className="pointer-events-none absolute inset-x-0 bottom-[max(4vh,env(safe-area-inset-bottom))] flex justify-center"
        >
          <button
            type="button"
            onClick={() => scrollTo("#philosophy")}
            className="label-sm link-underline pointer-events-auto flex h-11 items-center opacity-0"
          >
            Scroll to disassemble
          </button>
        </div>
      </section>

      {/* Reduced motion gets the poster frame and no pin. Same content, no
          movement — the copy above is already visible without JS. */}
      <noscript>
        <div className="relative mx-auto h-[80dvh] w-full max-w-md">
          <Image
            src="/images/brand/hero-poster.jpg"
            alt="An augmented G-Shock watch"
            fill
            className="object-contain"
          />
        </div>
      </noscript>
    </div>
  );
}

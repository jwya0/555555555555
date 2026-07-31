"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { INGRESS_DONE } from "./Ingress";

/** Exactly one of these is ever live. See the note on the component. */
let lenis: Lenis | null = null;
let normalizer: ReturnType<typeof ScrollTrigger.normalizeScroll> | null = null;

/** Height of the fixed bar, read from the same token the bar is sized with. */
function navHeight() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--nav-h");
  return parseFloat(v) * (v.includes("rem") ? 16 : 1) || 0;
}

/** Absolute document offset for a scroll target.
 *
 *  Anchor jumps land the room's top edge at the top of the viewport, which parks
 *  its eyebrow directly underneath the mark. Offsetting by the bar's own height
 *  puts the header just below it instead — the same clearance the pinned rooms
 *  get from --nav-h in their padding.
 *
 *  Resolved here rather than handed to each scroller as an element + offset, so
 *  all three paths below aim at the same number and the clearance cannot come out
 *  different depending on which one is installed. */
function resolve(target: string | number): number | null {
  if (typeof target === "number") return Math.max(0, target);
  const el = document.querySelector(target);
  if (!el) return null;
  return Math.max(0, el.getBoundingClientRect().top + window.scrollY - (navHeight() + 24));
}

type ScrollOpts = {
  /** Arrive in one frame instead of gliding. */
  instant?: boolean;
};

export function scrollTo(target: string | number, opts: ScrollOpts = {}) {
  const top = resolve(target);
  if (top === null) return;
  const instant = opts.instant === true;

  if (lenis) {
    lenis.scrollTo(top, instant ? { immediate: true, force: true } : { duration: 1.6, force: true });
    if (instant) {
      // Floor under the request, because Lenis silently no-ops when the asked-for
      // position already equals its internal `targetScroll` — and that check runs
      // *before* it looks at `immediate`, so `immediate: true` does not dodge it.
      // Setting the real position too means the jump cannot depend on Lenis's
      // bookkeeping being right; if it did run, both agree, and if it bailed,
      // Lenis resyncs from the scroll it did not author.
      window.scrollTo(0, top);
      ScrollTrigger.update();
    }
    return;
  }

  if (normalizer) {
    // The normalizer's fling is a tween on the observer itself; killing it stops
    // the page sliding out from under the jump. Its own interruption tracker
    // would catch this too, but only after noticing the scroll moved.
    gsap.killTweensOf(normalizer);
    if (instant) {
      // Through the normalizer's own accessor, so the position ScrollTrigger has
      // cached is updated in this tick rather than next frame.
      normalizer.scrollY(top);
      window.scrollTo(0, top);
      ScrollTrigger.update();
    } else {
      gsap.to(window, {
        scrollTo: { y: top, autoKill: false },
        duration: 0.9,
        ease: "power2.inOut",
        overwrite: true,
      });
    }
    return;
  }

  // Reduced motion: no scroller of ours is installed. Numeric targets used to
  // fall through this branch and do nothing at all, which is why the mark stopped
  // returning to the hero for anyone browsing with Reduce Motion on — it is the
  // one control that scrolls to a position rather than to an anchor.
  //
  // `auto`, not `smooth`: reduced motion has already forced scroll-behaviour to
  // auto in globals.css, and asking for smooth here would only disagree with it.
  window.scrollTo({ top, behavior: "auto" });
}

/** Freeze the page behind an overlay.
 *
 *  Reference counted. Three independent overlays share this — the menu, the cart
 *  and the collection lightbox — and the cart can be opened from inside the
 *  lightbox, so a plain boolean let one of them release a lock the other still
 *  needed. Counting means the page stays locked until the last holder lets go.
 *
 *  What "locked" means depends on which scroller is installed, and the touch case
 *  is the one that is easy to get wrong: while the normalizer is enabled it is
 *  the thing doing the scrolling, so it has to be switched off — and switching it
 *  off is also what releases the `touch-action: pan-x` it puts on the document,
 *  which is what lets the cart's own list pan again. */
let locks = 0;
let applied = false;

export function lockScroll(locked: boolean) {
  locks = Math.max(0, locks + (locked ? 1 : -1));
  const on = locks > 0;
  if (on === applied) return;
  applied = on;

  if (lenis) {
    // Stopping Lenis is enough on its own — it owns wheel input, so the page
    // cannot move while it is stopped. Setting `overflow: hidden` on top of that
    // is what made the page jump when the cart opened: it collapses the
    // scrollbar, the viewport gets wider by its width, and every vh/vw unit and
    // centred element on the page reflows for the duration of the drawer.
    if (on) lenis.stop();
    else lenis.start();
    return;
  }

  if (normalizer) {
    if (on) {
      normalizer.disable();
      document.documentElement.style.overflow = "hidden";
    } else {
      // Overflow first: enabling re-measures the maximum scroll, and it would
      // read zero through a hidden overflow.
      document.documentElement.style.overflow = "";
      normalizer.enable();
    }
    return;
  }

  // The fallback still needs overflow, because with reduced motion there is no
  // scroller of ours to stop. `scrollbar-gutter: stable` in globals.css keeps
  // that path from shifting.
  document.documentElement.style.overflow = on ? "hidden" : "";
}

/** Scroll input.
 *
 *  Two systems, chosen by input device, never both.
 *
 *  **Pointer — Lenis.** Wheel deltas drive a JS-authored scroll position, so the
 *  page moves in the same frame the tweens render. That single clock is most of
 *  what makes the wheel feel weighted, and it is why the desktop experience was
 *  never the problem.
 *
 *  **Touch — ScrollTrigger.normalizeScroll.** Lenis was previously installed here
 *  too, but did nothing: `syncTouch` defaults to false, so it took its native
 *  branch and only mirrored a scroll position the compositor had already acted
 *  on, which is a frame behind by construction, and `touchMultiplier` was dead
 *  code. What it did still cost was two non-passive window listeners and — since
 *  its per-frame `window.scrollTo` fires a native scroll event that ScrollTrigger
 *  already handles — a second full pass over every trigger on the page, every
 *  frame.
 *
 *  The normalizer instead takes the gesture itself and scrolls in the same tick
 *  as it updates the triggers, which is the same one-clock property the wheel
 *  path has. The reason it is the right tool rather than just another smoother is
 *  that it also declares `touch-action: pan-x pinch-zoom` on the document: the
 *  vertical pan stops being a gesture the browser can interpret as its own, so
 *  the address bar cannot collapse mid-scroll and take every `100dvh` and every
 *  `end: innerHeight * n` with it. Pinch-zoom is preserved.
 *
 *  The cost of that is real and worth stating: scrolling is now on the main
 *  thread, so an expensive frame stalls the scroll itself rather than just the
 *  animation. Everything in this room that touches per-frame paint cost exists to
 *  keep that bargain. */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const mm = gsap.matchMedia();

    /* ---- touch ---------------------------------------------------------- */
    // Same query GSAP uses for ScrollTrigger.isTouch === 1, so this and
    // scrubFor() in lib/gsap.ts can never disagree about what a phone is.
    mm.add("(hover: none), (pointer: coarse)", () => {
      let cancelled = false;

      const install = () => {
        if (cancelled || normalizer) return;
        normalizer = ScrollTrigger.normalizeScroll({
          // No wheel on a phone, and scoping it means there is no path on which
          // this and Lenis could ever contend for the same input.
          type: "touch",
          // Lets the cart's own list scroll instead of being consumed as a page
          // pan.
          allowNestedScroll: true,
          // The default is 2.8s of power4 glide, which reads as floaty — the
          // opposite of the complaint. This decelerates closer to the OS.
          momentum: 1.2,
          // Exempt the nav controls from touch capture completely.
          //
          // Taking over touch means taking over the tap that ends it, and GSAP
          // replays that tap as a synthetic click only if the finger stayed
          // within 3px on both axes, after an 80ms delay, and only when no
          // genuine click arrived in the previous 300ms. It also runs a separate
          // touchmove path on Apple hardware specifically, keyed off the user
          // agent. That is a lot of conditions standing between a thumb and the
          // one control on the page whose entire job is to work, and on a real
          // iPhone the mark did not respond at all.
          //
          // Matching elements bail out of the very first check in the press,
          // drag and release handlers, so no preventDefault is ever issued for
          // the gesture and the tap stays exactly as native as the browser
          // intended. The cost is that a scroll cannot be *started* with a
          // finger already down on one of these buttons, which is a fair trade
          // against a dead control.
          ignore: "[data-tap]",
        });
      };

      // Deferred: Ingress holds html{overflow:hidden} for its first ~2.9s, and a
      // normalizer created inside that window measures a maximum scroll of zero
      // and clamps everything to it. The timeout is the fallback for the path
      // where the ingress bails before dispatching.
      window.addEventListener(INGRESS_DONE, install, { once: true });
      const timer = window.setTimeout(install, 4000);

      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        window.removeEventListener(INGRESS_DONE, install);
        ScrollTrigger.normalizeScroll(false);
        normalizer = null;
      };
    });

    /* ---- pointer -------------------------------------------------------- */
    mm.add("(hover: hover) and (pointer: fine)", () => {
      const instance = new Lenis({
        duration: 1.15,
        // Long, flat tail. This curve is most of what makes the scroll feel
        // weighted rather than springy.
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
      lenis = instance;

      // One RAF loop for the whole page. Letting Lenis run its own
      // requestAnimationFrame alongside GSAP's ticker puts scroll position and
      // tween time on different clocks, which is the usual cause of a hero
      // scrub that stutters under load.
      //
      // No `lenis.on("scroll", ScrollTrigger.update)` here. Lenis scrolls by
      // writing window.scrollTo every frame, which dispatches a native scroll
      // event that ScrollTrigger already handles synchronously — subscribing as
      // well ran the whole trigger set twice per frame.
      const tick = (time: number) => instance.raf(time * 1000);
      gsap.ticker.add(tick);
      // Lenis is the clock here, so a long frame must advance tween time by the
      // same amount it advanced scroll, or the two drift apart.
      gsap.ticker.lagSmoothing(0);

      return () => {
        gsap.ticker.remove(tick);
        // Restore the default rather than leaving it off globally — this used to
        // leak, and on the touch path it is actively wrong: an unclamped long
        // frame lurches the scrub.
        gsap.ticker.lagSmoothing(500, 33);
        instance.destroy();
        lenis = null;
      };
    });

    // Screenshot tooling needs to jump the page to an exact offset, and which
    // call does that correctly now depends on the branch above. Development only.
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __jump?: (y: number) => void }).__jump = (y) =>
        scrollTo(y, { instant: true });
    }

    return () => mm.revert();
  }, []);

  return null;
}

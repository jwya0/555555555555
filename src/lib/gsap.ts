"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { SplitText } from "gsap/SplitText";
import { Flip } from "gsap/Flip";

// Single registration point. Importing GSAP plugins from more than one module
// re-runs registration on every route chunk and quietly duplicates tickers.
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText, Flip);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

/** The long, expensive ease used for nearly every reveal on this site.
 *  Slow out, very long tail — nothing ever appears to stop abruptly. */
export const EASE = "expo.out";
export const EASE_IO = "power3.inOut";

/** The query GSAP uses to decide what a touch device is.
 *
 *  Exported so anything that has to make the same decision without going through
 *  `ScrollTrigger.isTouch` — a `matchMedia` subscription, a `gsap.matchMedia`
 *  branch — asks the identical question. If these ever diverge, a phone can end
 *  up on one side of one boundary and the other side of another. */
export const TOUCH_QUERY = "(hover: none), (pointer: coarse)";

/** Touch-only, as GSAP itself defines it: `(hover: none), (pointer: coarse)`.
 *
 *  `ScrollTrigger.isTouch` is 1 for touch-only, 2 for a device that also has a
 *  mouse, 0 for pointer-only. Comparing against 1 is the same test ScrollTrigger
 *  applies to `ignoreMobileResize` above, so the two can never disagree, and a
 *  hybrid laptop with a touchscreen correctly keeps the pointer behaviour. */
export const isTouchOnly = () => ScrollTrigger.isTouch === 1;

/** Scrub setting for a scroll-driven timeline.
 *
 *  Numeric scrub adds a catch-up tween: scroll position drives a tween that
 *  drives the timeline, so the timeline trails the finger by that many seconds.
 *  On a pointer device that lag is the point — it is most of what makes the wheel
 *  feel weighted, and Lenis is smoothing the input anyway.
 *
 *  On touch it is actively wrong, for a reason that is easy to miss: ScrollTrigger
 *  gates `onUpdate` on *raw* scroll progress, while tweens in the timeline are
 *  driven by the catch-up tween. Anything done in `onUpdate` — the hero seeks its
 *  video there — therefore runs on a different clock from the timeline it belongs
 *  to, and the two drift apart by up to the scrub value. `true` puts them back on
 *  one signal, which is both a correctness fix and the thing that makes the
 *  animation track the finger. The normalizer already smooths the input, so a
 *  second smoothing stage would only add latency. */
export const scrubFor = (seconds: number) => (isTouchOnly() ? true : seconds);

// Diagnosing a pin means asking what a trigger thinks its start and end are, and
// there is no way to reach one from outside the module that made it. Development
// only.
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __st?: typeof ScrollTrigger }).__st = ScrollTrigger;
}

export { gsap, ScrollTrigger, ScrollToPlugin, SplitText, Flip };

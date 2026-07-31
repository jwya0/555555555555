"use client";

/** One-shot "is it on screen yet" for the light reveal path.
 *
 *  Every reveal on a phone shares a single IntersectionObserver. That is the
 *  whole point of this module: the alternative is fifteen of them, or fifteen
 *  ScrollTriggers, each of which has to be consulted as the page moves. An
 *  observer is a browser-side callback — it costs nothing until it fires, and it
 *  fires once.
 *
 *  Elements unobserve themselves on reveal, so the observer empties out as you
 *  read down the page rather than accumulating work. */

type Cb = () => void;

let io: IntersectionObserver | null = null;
const waiting = new WeakMap<Element, Cb>();

/** The equivalent of ScrollTrigger's `start: "top 82%"`.
 *
 *  Shrinking the root's bottom edge by 18% means intersection does not begin
 *  until the element's top has entered the upper 82% of the viewport, which is
 *  the same moment the desktop path uses. Expressed as a percentage rather than
 *  a pixel value so it holds across every screen height without measuring one. */
const ROOT_MARGIN = "0px 0px -18% 0px";

function shared() {
  if (io) return io;
  io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const cb = waiting.get(entry.target);
        waiting.delete(entry.target);
        io?.unobserve(entry.target);
        cb?.();
      }
    },
    { rootMargin: ROOT_MARGIN, threshold: 0 },
  );
  return io;
}

/** Run `cb` the first time `el` scrolls into view. Returns a cancel function.
 *
 *  Safe to call for an element already on screen — the observer reports the
 *  initial state on its first callback, so the hero's own copy reveals without
 *  needing a scroll to happen first. */
export function revealOnce(el: Element, cb: Cb) {
  waiting.set(el, cb);
  shared().observe(el);
  return () => {
    waiting.delete(el);
    io?.unobserve(el);
  };
}

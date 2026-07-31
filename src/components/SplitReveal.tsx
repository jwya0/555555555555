"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { gsap, SplitText, ScrollTrigger, isTouchOnly } from "@/lib/gsap";
import { revealOnce } from "@/lib/reveal";

type Props = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Wait for this window event instead of a scroll trigger. */
  on?: string;
  delay?: number;
  stagger?: number;
  duration?: number;
  start?: string;
};

/** Line-mask reveal, on a pointer device. A plain fade and rise on a phone.
 *
 *  Desktop: lines rise out of a hard clip edge rather than fading in place — the
 *  mask is what makes it read as typesetting rather than as a web animation.
 *  Splitting is deferred until `document.fonts.ready`, because SplitText measures
 *  line breaks from the rendered text: split against the fallback font and every
 *  line lands in the wrong place once the real face swaps in.
 *
 *  Touch: none of that. Fifteen of these on a page meant fifteen SplitText
 *  instances, ~66 wrapper elements (`mask: "lines"` doubles them), fifteen
 *  ScrollTriggers, and a re-split of the lot on any width change — all to stagger
 *  lines of a heading that is on screen for a second and a half. The phone gets
 *  one composited fade-and-rise per block instead, moved by CSS and triggered by
 *  a shared IntersectionObserver, with no per-line work and nothing for the
 *  scroller to consult. It still reads as deliberate; it just does not cost a
 *  frame budget to say so.
 *
 *  The split between the two is `isTouchOnly()` — the same predicate the scroll
 *  model and `scrubFor()` use, so a phone can never end up on one side of this
 *  boundary and the other side of those. */
export default function SplitReveal({
  children,
  as: Tag = "div",
  className,
  on,
  delay = 0,
  stagger = 0.11,
  duration = 1.5,
  start = "top 82%",
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      gsap.set(el, { autoAlpha: 1 });
      return;
    }

    /* ---- touch: one composited fade, no splitting ---------------------- */
    if (isTouchOnly()) {
      el.classList.add("reveal");
      if (delay) el.style.transitionDelay = `${delay}s`;

      /* Opacity is driven inline rather than by `.pre-hidden`, and handed back to
         the cascade on reveal. Several call sites carry a Tailwind `opacity-60`,
         which lives in the utilities layer and therefore beats `.pre-hidden` —
         those blocks would start visible and never fade. An inline value beats
         every layer, so it holds them hidden; clearing it lets each element
         settle to whatever its own classes ask for, which is 1 for most and 0.6
         for the labels that want to sit back. */
      el.style.opacity = "0";
      const show = () => {
        el.style.opacity = "";
        el.classList.add("reveal-in");
      };

      // No `document.fonts.ready` wait on this path. That gate exists so
      // SplitText measures line breaks against the real face; nothing here
      // measures anything, so waiting would only delay the reveal.
      if (on) {
        window.addEventListener(on, show, { once: true });
        return () => window.removeEventListener(on, show);
      }
      return revealOnce(el, show);
    }

    /* ---- pointer: the line-mask reveal --------------------------------- */
    let split: SplitText | null = null;
    let tween: gsap.core.Tween | null = null;
    let trigger: ScrollTrigger | null = null;
    let cancelled = false;

    const run = () => {
      if (cancelled || !el) return;

      split = new SplitText(el, {
        type: "lines",
        linesClass: "split-line",
        mask: "lines",
        autoSplit: true,
      });

      gsap.set(el, { autoAlpha: 1 });

      const play = () => {
        tween = gsap.from(split!.lines, {
          yPercent: 118,
          duration,
          delay,
          stagger,
          ease: "expo.out",
          /* Undo the split once it has played.
           *
           * Afterwards the split earns nothing — the text is just text — while
           * still costing two wrapper elements per line (`mask: "lines"` doubles
           * them) and an autoSplit observer that re-measures and rebuilds all of
           * them on any width change. Across fifteen instances that is around 66
           * elements on a phone existing for a 1.5s animation that has finished.
           *
           * Visually a no-op: the tween ends at the natural position, and the
           * descender padding the mask needed goes away with the mask. */
          onComplete: () => {
            split?.revert();
            split = null;
          },
        });
      };

      if (on) {
        window.addEventListener(on, play, { once: true });
      } else {
        trigger = ScrollTrigger.create({
          trigger: el,
          start,
          once: true,
          onEnter: play,
        });
      }
    };

    document.fonts.ready.then(run);

    return () => {
      cancelled = true;
      tween?.kill();
      trigger?.kill();
      split?.revert();
    };
  }, [on, delay, stagger, duration, start]);

  return (
    <Tag ref={ref} className={`pre-hidden ${className ?? ""}`}>
      {children}
    </Tag>
  );
}

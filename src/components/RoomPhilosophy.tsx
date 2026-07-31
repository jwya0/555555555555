"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import SplitReveal from "./SplitReveal";

const LINES = [
  { text: "Handmade augmented", indent: "lg:ml-[8.333%]" },
  { text: "G-Shock watches.", indent: "lg:ml-[25%]" },
  { text: "Each piece", indent: "lg:ml-[16.666%]" },
  { text: "is 1 of 1.", indent: "lg:ml-[33.333%]" },
];

/** Room 02. No imagery at all — after four minutes of object, the eye needs a
 *  room with nothing in it. Lines are staggered across the grid rather than
 *  set flush, so the block reads as a composition instead of a paragraph. */
export default function RoomPhilosophy() {
  const rule = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rule.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // The rule lives in a `hidden lg:block` gutter, so below 1024px its trigger
    // was measuring a display:none element of zero height — a live trigger,
    // updated on every scroll, for an ornament that is not on screen.
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      const tween = gsap.fromTo(
        el,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: el.parentElement,
            start: "top 75%",
            end: "bottom 60%",
            scrub: true,
          },
        },
      );
      return () => tween.scrollTrigger?.kill();
    });

    return () => mm.revert();
  }, []);

  return (
    <section id="philosophy" className="relative px-[var(--gutter)] pb-[22vh] pt-[max(22vh,calc(var(--nav-h)+3rem))]">
      <div className="relative mx-auto max-w-[1600px]">
        {/* Gutter rule, filled by scroll position — the room's only ornament
            and the only place the accent appears in this half of the page. */}
        <div className="absolute -left-2 top-0 hidden h-full w-px lg:block">
          <div className="absolute inset-0" style={{ background: "var(--rule)" }} />
          <div
            ref={rule}
            className="absolute inset-0 origin-top"
            style={{ background: "var(--accent)" }}
          />
        </div>

        <SplitReveal className="label mb-[12vh] block opacity-60">
          02 — Position
        </SplitReveal>

        <h2 className="display text-[13vw] leading-[0.88] sm:text-[10vw] lg:text-[7vw]">
          {LINES.map((l) => (
            <SplitReveal key={l.text} className={`block ${l.indent}`} duration={1.7}>
              {l.text}
            </SplitReveal>
          ))}
        </h2>

        <div className="mt-[14vh] grid gap-10 lg:grid-cols-12">
          <SplitReveal
            as="p"
            className="text-base leading-relaxed opacity-70 lg:col-start-7 lg:col-end-11"
          >
            Every case begins as a production G-Shock — a thing made in the hundreds of
            thousands, engineered to be identical. The work is additive and it is
            irreversible. Stones are set into resin one at a time, over weeks, until the
            case underneath is no longer recoverable.
          </SplitReveal>
        </div>
      </div>
    </section>
  );
}

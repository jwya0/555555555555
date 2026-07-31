"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import SplitReveal from "./SplitReveal";

const SPEC: Array<[string, string]> = [
  ["Base movement", "Casio G-Shock, unmodified quartz module"],
  ["Case", "Resin, augmented — original case no longer recoverable"],
  ["Setting", "Hand-set into two-part resin, no adhesive"],
  ["Stones", "Austrian crystal, druzy quartz, jet"],
  ["Hardware", "Turned stainless steel, polished"],
  ["Water resistance", "None. The augmentation voids it entirely"],
  ["Build time", "Four to seven weeks per case"],
  ["Edition", "Each piece unique — no case is repeated"],
];

/** Room 07. Nothing but type and rules.
 *
 *  Every row carries its own trigger. A single trigger on the section fired
 *  all eight at once the moment the section's top crossed the line — which on
 *  a phone is while the heading alone is on screen, so the whole stagger ran
 *  and finished below the fold and you arrived at a static list. Per-row
 *  triggers mean each entry is drawn as you actually reach it, which is also
 *  the better read: the page is being typeset a line at a time. */
export default function RoomSpecs() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>("[data-row]").forEach((row) => {
        /* One timeline per row, not three tweens sharing a trigger object.
         *
         * GSAP builds a ScrollTrigger per tween, so passing the same literal to
         * three of them created three triggers for one row — 24 across the eight
         * rows, all with identical start positions, and all live from the top of
         * the page down to here because `once` only self-kills after being
         * crossed. The delays become timeline positions; the timing is identical. */
        const tl = gsap.timeline({
          scrollTrigger: { trigger: row, start: "top 88%", once: true },
        });

        tl.fromTo(
          row.querySelector("[data-rule]"),
          { scaleX: 0 },
          { scaleX: 1, duration: 1.4, ease: "expo.inOut" },
          0,
        )
          .fromTo(
            row.querySelectorAll("[data-lift]"),
            { yPercent: 105 },
            { yPercent: 0, duration: 1.5, stagger: 0.08, ease: "expo.out" },
            0.12,
          )
          .fromTo(
            row.querySelector("[data-num]"),
            { autoAlpha: 0 },
            { autoAlpha: 0.32, duration: 1.2, ease: "power2.out" },
            0.2,
          );
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={root}
      id="specifications"
      className="relative px-[var(--gutter)] pb-[20vh] pt-[max(20vh,calc(var(--nav-h)+3rem))]"
    >
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-[12vh] grid gap-8 lg:grid-cols-12">
          <SplitReveal className="label opacity-60 lg:col-span-3">
            07 — Specification
          </SplitReveal>
          <SplitReveal
            as="h2"
            className="display text-[12vw] leading-[0.92] lg:col-start-4 lg:col-end-10 lg:text-[4.4vw]"
          >
            What you are actually buying.
          </SplitReveal>
        </div>

        <dl className="lg:ml-[16.666%]">
          {SPEC.map(([k, v], i) => (
            <div key={k} data-row className="relative">
              <div
                data-rule
                className="h-px origin-left"
                style={{ background: "var(--rule)" }}
              />

              {/* Stacked on a phone, three columns from md up. The value is
                  set at reading size rather than shrunk to fit a column that
                  does not exist at this width. */}
              <div className="grid grid-cols-1 gap-y-2 py-7 md:grid-cols-12 md:items-baseline md:gap-8">
                <div className="flex items-baseline gap-4 md:col-span-4">
                  <span data-num className="label-sm opacity-0 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="mask-line">
                    <span data-lift className="label block opacity-70">
                      {k}
                    </span>
                  </span>
                </div>

                <span className="mask-line md:col-span-8">
                  <span
                    data-lift
                    className="block text-[5.2vw] leading-[1.25] sm:text-lg md:text-xl"
                  >
                    {v}
                  </span>
                </span>
              </div>
            </div>
          ))}
          <div className="h-px" style={{ background: "var(--rule)" }} />
        </dl>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap, scrubFor } from "@/lib/gsap";
import { revealOnce } from "@/lib/reveal";
import SplitReveal from "./SplitReveal";

/** Callout anchors, as fractions of the plate.
 *
 *  Not eyeballed off a screenshot. `node scripts/make-blueprint.mjs --measure`
 *  prints the alpha profile of the plate row by row, including how much ink
 *  sits on the plate's own centre axis; every y below is a row where that
 *  column is solid, so a marker placed there is always on material.
 *
 *  That check is the entire fix for the bezel, and it is why the numbers are
 *  not simply spaced down the plate. The bezel is a *ring* — its geometric
 *  centre is the hole, and a marker at the obvious midpoint (0.33) pointed
 *  straight through it at the background. 0.365 is its lower rail, where the
 *  SHOCK RESIST stamp is. */
const CALLOUTS = [
  { y: 0.1, n: "01", name: "Strap keeper", detail: "Machined spikes" },
  { y: 0.175, n: "02", name: "Crystal cluster", detail: "Quartz, jet, rose" },
  { y: 0.362, n: "03", name: "Bezel", detail: "Pavé set" },
  { y: 0.48, n: "04", name: "Module", detail: "Unmodified" },
  { y: 0.63, n: "05", name: "Gasket", detail: "And retaining ring" },
  { y: 0.765, n: "06", name: "Caseback", detail: "Stainless" },
  { y: 0.92, n: "07", name: "Strap", detail: "Production" },
];

/** The plate's own proportions. Every anchor above is a fraction of this, so the
 *  two have to be changed together — re-run the measure script after any swap. */
const PLATE_ASPECT = "1024 / 1536";

/** Room 03. Two rooms, really.
 *
 *  **Desktop** keeps the whole plate legible at once and parallaxes it while
 *  hairline leaders draw out into the right margin, each starting on the object's
 *  centre axis at a marker sitting on real material — the anchors above are
 *  measured, not eyeballed.
 *
 *  **Mobile is a page, not a mechanism.** It used to be the more elaborate of the
 *  two: the plate zoomed to 1.45x and panned so that each assembly in turn
 *  arrived at a fixed marker, with a datum line drawn through it, a pulsing node,
 *  and a label register winding past in a one-slot window — all pinned across
 *  four and a half screens of scroll.
 *
 *  It worked, and it was the wrong thing to build. Seven assemblies meant seven
 *  beats you had to sit through, and the room sits directly above the gallery,
 *  so anyone who wanted to see the watches had to be walked through a diagram
 *  first. Scroll-jacking is a cost you charge the reader, and charging it four
 *  and a half screens deep to deliver seven short labels is not a trade that
 *  pays — particularly on the device where a pinned, per-frame-transformed,
 *  masked image is also the most expensive thing on the page.
 *
 *  So the phone gets the plate whole, at its own natural size, and the seven
 *  labels as a list underneath it. Everything is legible at a glance, nothing is
 *  gated behind a scroll position, and the room takes about a screen to pass
 *  through instead of five. One fade on entry is the only animation left. */
export default function RoomCraft() {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    /* The mobile sheet's one animation. Not inside a matchMedia branch: while the
       sheet is display:none the observer simply never reports it as intersecting,
       and if the window is resized down into the mobile layout it reveals then —
       which a width-gated setup would have missed. */
    const sheetEl = sheet.current;
    let stopReveal: (() => void) | undefined;
    if (sheetEl) {
      sheetEl.classList.add("reveal");
      stopReveal = revealOnce(sheetEl, () => sheetEl.classList.add("reveal-in"));
    }

    const mm = gsap.matchMedia();

    /* ---- desktop: parallax plate + drawn leaders -----------------------
     *
     * The pointer condition matters as much as the width one. Gating on width
     * alone put a touch tablet held in landscape into a pinned, scrubbed room,
     * which is the exact experience being removed from phones. Width stays at the
     * same 1024px the `lg:` classes below switch layout at, so the JS and the CSS
     * can never disagree about which room is on screen. A large touch screen
     * therefore gets the desktop *layout* with its leaders and labels simply
     * drawn at rest, which is the same thing reduced motion already shows. */
    mm.add("(min-width: 1024px) and (hover: hover) and (pointer: fine)", () => {
      const lines = el.querySelectorAll("[data-line]");
      const labels = el.querySelectorAll("[data-callout]");
      const nodes = el.querySelectorAll("[data-node-desktop]");

      gsap.set(lines, { scaleX: 0 });
      gsap.set(labels, { autoAlpha: 0, x: -14 });
      gsap.set(nodes, { autoAlpha: 0, scale: 0.4 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => `+=${window.innerHeight * 2.6}`,
          pin: true,
          scrub: scrubFor(0.6),
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      tl.fromTo(
        plate.current,
        { yPercent: 4, scale: 1.02 },
        { yPercent: -4, scale: 1, ease: "none", duration: 1 },
        0,
      );

      CALLOUTS.forEach((c, i) => {
        const at = 0.1 + i * 0.1;
        // Marker first, then the leader away from it — the annotation reads as
        // starting at the part, not arriving at it.
        tl.to(nodes[i], { autoAlpha: 1, scale: 1, duration: 0.08, ease: "expo.out" }, at);
        tl.to(lines[i], { scaleX: 1, duration: 0.16, ease: "power2.out" }, at + 0.02);
        tl.to(labels[i], { autoAlpha: 1, x: 0, duration: 0.16, ease: "expo.out" }, at + 0.05);
      });

      return () => {
        gsap.set([plate.current, ...lines, ...labels, ...nodes], { clearProps: "all" });
      };
    });

    return () => {
      stopReveal?.();
      mm.revert();
    };
  }, []);

  return (
    <div ref={wrap} id="craft" className="relative">
      {/* Height is content-driven on mobile and a locked viewport on desktop,
          because only one of the two is pinned. */}
      <section className="relative w-full lg:flex lg:h-[100dvh] lg:flex-col">
        <div className="flex items-baseline justify-between px-[var(--gutter)] pt-[calc(var(--nav-h)+1.5rem)] lg:shrink-0">
          <SplitReveal className="label opacity-60">03 — Construction</SplitReveal>
          <SplitReveal className="label opacity-60">Seven assemblies</SplitReveal>
        </div>

        {/* ---- mobile: the plate whole, then the index ---------------------
            Normal document flow, no pin, no clip, no transform. The plate is
            drawn at its own size so there is nothing to crop and nothing to
            feather, and the seven labels are simply readable underneath it. */}
        {/* overflow-x-clip contains the plate's overhang here rather than letting
            it reach the document. An overhang that widens the document is not a
            cosmetic problem on this page: `position: fixed` sizes against the
            initial containing block, so the field layer, the grain and the nav
            would all inherit the wider box and hang past the viewport. `clip`
            rather than `hidden` because it establishes no scroll container. */}
        <div
          ref={sheet}
          className="pre-hidden overflow-x-clip px-[var(--gutter)] pb-[14vh] pt-[3vh] lg:hidden"
        >
          {/* Wider than the screen, deliberately.
              The plate is a transparent cutout and the object only occupies the
              middle ~47% of its canvas, so a box sized to the viewport draws the
              watch at about 165px across — a thumbnail. Letting the box overhang
              means the transparent margins run off-screen and the object itself
              reads at a size worth looking at, with nothing clipped: the ink ends
              well inside the overhang. Centred on the viewport rather than on the
              gutter-inset column, which is what the translate is for. */}
          <div
            className="relative left-1/2 w-[120vw] -translate-x-1/2"
            style={{ aspectRatio: PLATE_ASPECT }}
          >
            <Image
              src="/images/brand/exploded-blueprint-mobile.png"
              alt="The watch separated into its seven assemblies, drawn as a blueprint"
              fill
              /* Honest now: the plate is never scaled past its box, so this is
                 the width it is actually drawn at. */
              sizes="120vw"
              className="object-contain"
            />
          </div>

          <ul className="mt-[6vh]">
            {CALLOUTS.map((c) => (
              <li
                key={c.n}
                className="flex items-baseline gap-4 border-t py-4"
                style={{ borderColor: "var(--rule)" }}
              >
                <span className="label-sm w-5 shrink-0 opacity-35">{c.n}</span>
                <span className="min-w-0 flex-1">
                  <span className="display block text-[min(6.5vw,1.6rem)] leading-[1.1]">
                    {c.name}
                  </span>
                  <span className="label mt-1 block opacity-50">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* ---- desktop: the pinned, annotated plate ----------------------- */}
        <div
          ref={stage}
          className="relative hidden min-h-0 flex-1 lg:block lg:px-[var(--gutter)] lg:pb-[6vh] lg:pt-[2vh]"
        >
          <div className="flex h-full items-center justify-center">
            <div
              ref={plate}
              className="plate-offset relative h-full w-auto shrink-0 will-change-transform"
              style={{ aspectRatio: PLATE_ASPECT }}
            >
              <Image
                src="/images/brand/exploded-blueprint.png"
                alt="The watch separated into its seven assemblies, drawn as a blueprint"
                fill
                sizes="45vw"
                className="object-contain"
              />

              {/* Desktop leaders. Plain rules rather than SVG paths: the label
                  they run to is positioned in the same units, so ending the
                  line exactly at it is `right: -3.5rem` instead of a viewBox
                  coordinate that has to be re-derived whenever the plate is
                  resized — which is why the old leaders overshot the labels. */}
              {CALLOUTS.map((c) => (
                <div
                  key={`lead-${c.n}`}
                  aria-hidden
                  className="pointer-events-none absolute hidden -translate-y-1/2 lg:block"
                  style={{
                    top: `${c.y * 100}%`,
                    left: "50%",
                    right: "calc(var(--callout-gap) * -1)",
                  }}
                >
                  <span
                    data-line
                    className="block h-px w-full origin-left"
                    style={{
                      background:
                        "linear-gradient(to right, var(--rule) 0%, var(--rule) 38%, var(--rule-strong) 100%)",
                    }}
                  />
                </div>
              ))}

              {CALLOUTS.map((c) => (
                <span
                  key={`node-${c.n}`}
                  data-node-desktop
                  aria-hidden
                  className="craft-node pointer-events-none absolute hidden lg:block"
                  style={{ top: `${c.y * 100}%`, left: "50%" }}
                />
              ))}

              <div
                className="pointer-events-none absolute inset-y-0 left-full hidden lg:block"
                style={{ width: "var(--callout-w)", paddingLeft: "var(--callout-gap)" }}
              >
                {CALLOUTS.map((c) => (
                  <div
                    key={c.n}
                    data-callout
                    className="absolute flex items-baseline gap-3"
                    style={{ top: `${c.y * 100}%`, transform: "translateY(-50%)" }}
                  >
                    <span className="label-sm opacity-40">{c.n}</span>
                    <span className="label">
                      {c.name} — {c.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

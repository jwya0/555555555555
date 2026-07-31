"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { gsap, Flip, ScrollTrigger } from "@/lib/gsap";
import { pieces, type Piece } from "@/lib/pieces";
import { lockScroll } from "./SmoothScroll";
import { useCart } from "@/context/CartContext";
import SplitReveal from "./SplitReveal";

/** Rooms 05 and 06.
 *
 *  The composition is asymmetric on purpose: six objects at six scales on a
 *  12-column grid, each drifting at its own rate. A uniform grid would read as
 *  a product listing no matter how much space it was given.
 *
 *  Selecting a piece does not open a new view — the same DOM node is
 *  reparented into the detail overlay and GSAP Flip animates the difference,
 *  so the object physically travels to the plinth and back. */
export default function Collection() {
  const root = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const media = useRef<Record<string, HTMLDivElement | null>>({});
  const home = useRef<Record<string, HTMLElement | null>>({});

  const [active, setActive] = useState<Piece | null>(null);
  const closing = useRef(false);
  const cart = useCart();

  /* ---- parallax ---------------------------------------------------- */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(max-width: 1023px)").matches) return;

    const ctx = gsap.context(() => {
      pieces.forEach((p) => {
        const node = home.current[p.id];
        if (!node) return;
        gsap.fromTo(
          node,
          { y: -p.grid.drift },
          {
            y: p.grid.drift,
            ease: "none",
            scrollTrigger: {
              trigger: node,
              start: "top bottom",
              end: "bottom top",
              scrub: 1.1,
              invalidateOnRefresh: true,
            },
          },
        );
      });
    }, el);
    return () => ctx.revert();
  }, []);

  /* ---- reveal ------------------------------------------------------ */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>("[data-figure]").forEach((fig) => {
        gsap.fromTo(
          fig,
          { autoAlpha: 0, y: 60 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 1.9,
            ease: "expo.out",
            scrollTrigger: { trigger: fig, start: "top 90%", once: true },
          },
        );
      });
    }, el);
    return () => ctx.revert();
  }, []);

  /* ---- Flip: grid -> plinth ---------------------------------------- */
  useLayoutEffect(() => {
    if (!active || closing.current) return;
    const node = media.current[active.id];
    const target = slot.current;
    if (!node || !target) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = Flip.getState(node);
    target.appendChild(node);

    Flip.from(state, {
      duration: reduced ? 0 : 1.05,
      ease: "expo.inOut",
      absolute: true,
      scale: true,
    });

    gsap.fromTo(
      overlay.current,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: reduced ? 0 : 0.5, ease: "power2.out" },
    );
    gsap.fromTo(
      panel.current?.children ?? [],
      { autoAlpha: 0, y: 26 },
      {
        autoAlpha: 1,
        y: 0,
        duration: reduced ? 0 : 1.3,
        stagger: 0.07,
        delay: reduced ? 0 : 0.35,
        ease: "expo.out",
      },
    );
  }, [active]);

  const close = useCallback(() => {
    if (!active || closing.current) return;
    closing.current = true;

    const node = media.current[active.id];
    const back = home.current[active.id]?.querySelector<HTMLElement>("[data-slot]");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const finish = () => {
      closing.current = false;
      setActive(null);
      lockScroll(false);
      ScrollTrigger.refresh();
    };

    if (!node || !back) return finish();

    gsap.to(panel.current?.children ?? [], { autoAlpha: 0, duration: 0.25 });
    const state = Flip.getState(node);
    back.appendChild(node);
    Flip.from(state, {
      duration: reduced ? 0 : 0.95,
      ease: "expo.inOut",
      absolute: true,
      scale: true,
      onComplete: finish,
    });
    gsap.to(overlay.current, {
      autoAlpha: 0,
      duration: reduced ? 0 : 0.5,
      delay: reduced ? 0 : 0.3,
    });
  }, [active]);

  const open = (p: Piece) => {
    if (closing.current) return;
    lockScroll(true);
    setActive(p);
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, close]);

  /* ------------------------------------------------------------------ */

  const figure = (p: Piece) => (
    <figure
      data-figure
      ref={(el) => {
        home.current[p.id] = el;
      }}
      /* Promoted on desktop only. The parallax that needs the hint bails out
         below 1024px, so on a phone this was six large product images each
         holding a compositor layer for an animation that never runs. */
      className="group relative lg:will-change-transform"
    >
      <button
        type="button"
        data-cursor="piece"
        onClick={() => open(p)}
        aria-label={`${p.ref} — ${p.name}. Open detail.`}
        className="block w-full text-left"
      >
        {/* Holds the box while the media node is away in the overlay, so the
            return Flip has a real rectangle to land in. */}
        <div
          data-slot
          className="relative w-full transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2"
          style={{ aspectRatio: `${p.w} / ${p.h}` }}
        >
          <div
            ref={(el) => {
              media.current[p.id] = el;
            }}
            className="absolute inset-0"
          >
            <Image
              src={p.image}
              alt={p.name}
              fill
              sizes="(max-width: 1024px) 78vw, 42vw"
              className="feather-soft object-contain"
            />
          </div>
        </div>

        <figcaption
          className="mt-6 flex items-baseline justify-between border-t pt-4"
          style={{ borderColor: "var(--rule)" }}
        >
          <span className="label">
            {p.ref} — {p.name}
          </span>
          <span className="label-sm opacity-45">{p.edition}</span>
        </figcaption>
        <p className="mt-2 text-xs leading-relaxed opacity-55">{p.materials}</p>
      </button>

      {/* Outside the button above — a button inside a button is invalid and
          the inner one stops receiving clicks in some browsers. */}
      {/* `cta` fills to ink on hover — the same inversion the in-cart state
          already uses, so hovering shows you exactly what adding looks like
          rather than introducing a third appearance. */}
      <button
        type="button"
        data-in-cart={cart.has(p.id) || undefined}
        onClick={() => (cart.has(p.id) ? cart.setOpen(true) : cart.add(p.id))}
        className="cta label-sm mt-5 flex h-12 w-full items-center justify-center border"
      >
        {cart.has(p.id) ? "In cart — view" : "Add to cart"}
      </button>
    </figure>
  );

  return (
    <section ref={root} id="collection" className="relative pb-[18vh] pt-[max(18vh,calc(var(--nav-h)+3rem))]">
      <div className="px-[var(--gutter)]">
        <div className="mx-auto mb-[12vh] max-w-[1600px] grid gap-8 lg:grid-cols-12">
          <SplitReveal className="label opacity-60 lg:col-span-3">
            05 — The Collection
          </SplitReveal>
          <SplitReveal
            as="h2"
            className="display text-[11vw] leading-[0.9] lg:col-start-4 lg:col-end-11 lg:text-[5vw]"
          >
            1 of 1 Works
          </SplitReveal>
        </div>
      </div>

      {/* One node per piece, two layouts.
          Rendering a desktop grid and a mobile list separately would put two
          copies of every image in the DOM — and the Flip morph would then
          animate whichever copy happened to be hidden. The layout switches;
          the elements do not.

          Mobile is a vertical composition. Alternating the measure and the
          alignment keeps the asymmetry that stops this reading as a product
          list, while leaving navigation as one continuous downward scroll. */}
      <div className="px-[var(--gutter)]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-[14vh] lg:grid lg:grid-cols-12 lg:gap-x-8 lg:gap-y-[16vh]">
          {pieces.map((p, i) => (
            <div
              key={p.id}
              className={`${
                i % 2 === 0 ? "w-[88%] self-start" : "w-[78%] self-end"
              } lg:w-auto lg:self-auto lg:[transform:scale(var(--pscale))] ${p.grid.col}`}
              style={
                {
                  "--pscale": p.grid.scale,
                  transformOrigin: "center top",
                } as React.CSSProperties
              }
            >
              {figure(p)}
            </div>
          ))}
        </div>
      </div>

      {/* ---- Detail overlay (room 06) ---- */}
      <div
        ref={overlay}
        aria-hidden={!active}
        className={`fixed inset-0 z-[45] ${active ? "" : "pointer-events-none invisible"}`}
        style={{ backgroundColor: "var(--field)" }}
      >
        <div className="grid h-full grid-cols-1 lg:grid-cols-12">
          <div className="relative flex min-h-0 items-center justify-center p-[8vh_var(--gutter)] lg:col-span-7">
            <div ref={slot} className="relative h-full w-full max-w-[46vh]" />
          </div>

          <div
            ref={panel}
            className="flex flex-col justify-center px-[var(--gutter)] pb-[8vh] lg:col-span-5 lg:pr-[6vw]"
          >
            <span className="label opacity-55">{active?.ref}</span>
            <h3 className="display mt-3 text-[13vw] leading-[0.9] lg:text-[4vw]">
              {active?.name}
            </h3>
            <dl className="mt-10">
              {[
                ["Base", active?.base],
                ["Materials", active?.materials],
                ["Stones", active?.stones],
                ["Edition", active?.edition],
              ].map(([k, v]) => (
                <div
                  key={k as string}
                  className="grid grid-cols-3 gap-4 border-t py-4"
                  style={{ borderColor: "var(--rule)" }}
                >
                  <dt className="label-sm opacity-45">{k}</dt>
                  <dd className="col-span-2 text-sm leading-relaxed">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-10 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() =>
                  active && (cart.has(active.id) ? cart.setOpen(true) : cart.add(active.id))
                }
                className="label-sm flex h-13 items-center border px-8 transition-colors duration-500"
                style={
                  active && cart.has(active.id)
                    ? { background: "var(--ink)", color: "var(--field)", borderColor: "var(--ink)", height: "3.25rem" }
                    : { borderColor: "var(--rule-strong)", height: "3.25rem" }
                }
              >
                {active && cart.has(active.id) ? "In cart — view" : "Add to cart"}
              </button>
              <button
                type="button"
                onClick={close}
                className="label-sm link-underline flex h-11 items-center"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

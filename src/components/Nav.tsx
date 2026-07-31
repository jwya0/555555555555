"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { scrollTo, lockScroll } from "./SmoothScroll";
import { useCart } from "@/context/CartContext";

const ROOMS = [
  { label: "Object", href: "#object" },
  { label: "Craft", href: "#craft" },
  { label: "Collection", href: "#collection" },
  { label: "Specification", href: "#specifications" },
  { label: "Enquire", href: "#enquiry" },
];

/** Close mark. Lives in the burger's slot in both drawers, so the control the
 *  finger just touched turns into the one that undoes it, in place. */
export function CloseMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <path d="M1 1l14 14M15 1L1 15" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

export default function Nav() {
  const [menu, setMenu] = useState(false);
  const cart = useCart();

  /* While a drawer is open its header owns these slots. The bar dims out rather
     than being covered, so its cart label and the drawer's cross-dissolve at one
     position instead of one sliding in over the other. */
  const stood = menu || cart.open;

  return (
    <>
      <header
        className="pointer-events-none fixed inset-x-0 top-0 z-40 transition-opacity duration-300 ease-out"
        style={{ color: "var(--on-field)", opacity: stood ? 0 : 1 }}
        aria-hidden={stood}
      >
        <div className="nav-row relative justify-between px-[var(--gutter)]">
          {/* data-tap exempts this from the touch scroller's grip — see the
              `ignore` note in SmoothScroll. It goes on the buttons themselves and
              deliberately not on the row around them: the row spans the full
              width of the screen, and exempting that would trade a dead control
              for a scroll dead-zone across the entire top of the page. */}
          <button
            type="button"
            data-tap
            onClick={() => setMenu(true)}
            aria-label="Open menu"
            aria-expanded={menu}
            className="nav-slot pointer-events-auto -ml-2 w-12 justify-center md:hidden"
          >
            {/* One SVG rather than three spans: at 3x, `h-px` rows separated
                by a 5px gap land on fractional device pixels and rasterise at
                different weights, which is why the middle bar looked heavier.
                Integer coordinates and a single stroke width make all three
                identical by construction. */}
            <svg width="26" height="13" viewBox="0 0 26 13" aria-hidden>
              <path
                d="M0 .5h26M0 6.5h26M0 12.5h26"
                stroke="currentColor"
                strokeWidth="1"
              />
            </svg>
          </button>

          {/* Centred against the viewport on mobile — with a burger on one
              side and a wider cart label on the other, any flow-based
              centring lands it off-centre. On desktop it returns to the flow
              so the taller bar sizes to it and the links centre against it.
              Also the Flip target: the ingress logo lands in this box, so its
              size has to be final before the morph runs. */}
          <button
            type="button"
            data-tap
            /* Instant, not a glide. The mark is a return-to-top affordance, not
               a section anchor — and gliding to the top from deep in the page
               means traversing both pinned rooms, so every frame of the journey
               reseeks the hero's video and repaints the field. That made the one
               control expected to feel immediate into the most expensive thing
               the page can do. */
            onClick={() => scrollTo(0, { instant: true })}
            /* -mt-2 lifts only the mark, not the links — the bar's own
               padding is shared, so nudging that would move the nav row too. */
            className="logo-mark pointer-events-auto absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center md:static md:-mt-2 md:h-36 md:w-36 md:translate-x-0 md:translate-y-0"
            aria-label="55555 STUFF — to the top"
          >
            {/* pointer-events-none is the whole reason the mark works.
             *
             * The logo that ends up in here is not React's — Ingress moves the
             * real DOM node into this slot with `appendChild` so the Flip reads as
             * one continuous object. React dispatches events by walking the fiber
             * tree rather than the DOM, and that node's fiber still belongs to
             * Ingress, so a click landing on the image was dispatched through
             * Ingress's React ancestors, which do not include this button. The
             * result: taps on the logo did nothing, while `addEventListener` on
             * the button and a programmatic `.click()` both worked perfectly —
             * which is why this survived being "verified" more than once.
             *
             * Making the slot transparent to hit-testing puts the button itself
             * back as the event target, where React can find its handler. The
             * image is decorative; nothing is lost. */}
            <span
              id="logo-slot"
              className="pointer-events-none relative block h-full w-full"
            />
          </button>

          <nav className="ml-auto flex items-center gap-8 md:mt-1">
            {ROOMS.map((r) => (
              <button
                key={r.href}
                type="button"
                onClick={() => scrollTo(r.href)}
                className="label-sm link-underline hidden h-11 items-center md:flex"
              >
                {r.label}
              </button>
            ))}
            <button
              type="button"
              data-tap
              onClick={() => cart.setOpen(true)}
              className="nav-slot label-sm link-underline pointer-events-auto -mr-2 px-2"
            >
              Cart ({cart.count})
            </button>
          </nav>
        </div>
      </header>

      <MenuDrawer open={menu} onClose={() => setMenu(false)} />
    </>
  );
}

/** A drawer's header, pinned to the nav row.
 *
 *  Outside the sliding panel on purpose. Inside it, the header would travel in
 *  from off-screen and only reach its resting place at the end of the slide —
 *  so the word "Cart" would arrive from the right rather than simply being
 *  where it already was. Pinned, the panel slides in behind a header that never
 *  moves.
 *
 *  The fade starts slightly late so the panel is already under the type by the
 *  time it is visible, and overlaps the bar's own fade-out so the pair never
 *  both read as absent. */
export function DrawerHeader({
  headerRef,
  className = "inset-x-0",
  children,
}: {
  headerRef: React.RefObject<HTMLDivElement | null>;
  /** Which box the row spans. Defaults to the whole screen, which is right for
   *  a panel anchored to the left edge; a right-anchored one passes its own
   *  width so its controls stay inside it. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      ref={headerRef}
      className={`nav-row pointer-events-none absolute top-0 z-10 justify-between px-[var(--gutter)] ${className}`}
    >
      {children}
    </div>
  );
}

export function DrawerClose({
  onClose,
  label,
}: {
  onClose: () => void;
  label: string;
}) {
  return (
    /* Shared by both drawers, so data-tap here covers the menu's close mark and
       the cart's in one place. */
    <button
      type="button"
      data-tap
      onClick={onClose}
      aria-label={label}
      className="nav-slot pointer-events-auto -ml-2 w-12 justify-center"
    >
      <CloseMark />
    </button>
  );
}

function MenuDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    const r = root.current;
    const p = panel.current;
    const s = scrim.current;
    const h = header.current;
    if (!r || !p || !s || !h) return;

    // display:none at rest — see the note in CartDrawer. A panel parked at
    // translateX(-100%) still widens the initial containing block, and every
    // `fixed inset-0` layer on the page then overhangs the viewport.
    // Skipping the animation on first paint also stops the drawer flashing.
    if (!mounted.current) {
      mounted.current = true;
      gsap.set(r, { display: "none" });
      gsap.set(p, { xPercent: -100 });
      gsap.set([s, h], { autoAlpha: 0 });
      return;
    }

    lockScroll(open);
    const items = p.querySelectorAll("[data-item]");

    if (open) {
      gsap.set(r, { display: "block" });
      gsap.to(s, { autoAlpha: 1, duration: 0.5, ease: "power2.out" });
      gsap.to(p, { xPercent: 0, duration: 0.85, ease: "expo.out" });
      gsap.to(h, { autoAlpha: 1, duration: 0.3, delay: 0.12, ease: "power2.out" });
      gsap.fromTo(
        items,
        { autoAlpha: 0, x: -22 },
        { autoAlpha: 1, x: 0, duration: 1, stagger: 0.06, delay: 0.15, ease: "expo.out" },
      );
    } else {
      gsap.to([s, h], { autoAlpha: 0, duration: 0.3 });
      gsap.to(p, {
        xPercent: -100,
        duration: 0.6,
        ease: "expo.inOut",
        onComplete: () => gsap.set(r, { display: "none" }),
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    /* overflow-hidden: the panel parks at xPercent -100, and without clipping
       that off-screen box still counts toward document scrollWidth — which is
       horizontal overflow on every page the drawer is closed on, i.e. all of
       them. */
    <div
      ref={root}
      className={`fixed inset-0 z-[48] overflow-hidden md:hidden ${
        open ? "" : "pointer-events-none"
      }`}
    >
      <div
        ref={scrim}
        onClick={onClose}
        className="absolute inset-0 opacity-0"
        style={{ background: "rgb(18 18 17 / 0.28)" }}
      />
      <div
        ref={panel}
        className="absolute inset-y-0 left-0 flex w-[84vw] max-w-sm flex-col justify-between px-8 pb-12"
        style={{
          background: "var(--field)",
          paddingTop: "var(--nav-row-h)",
          borderRight: "1px solid var(--rule)",
        }}
      >
        {/* my-auto, not the panel's justify-between: with the close mark lifted
            out into the pinned header there are only two children left, and
            spreading two of them parks the index right under the header. */}
        <nav className="my-auto flex flex-col gap-1">
          {ROOMS.map((r, i) => (
            <button
              key={r.href}
              data-item
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => scrollTo(r.href), 420);
              }}
              className="display flex items-baseline gap-4 py-2 text-left text-[10vw] leading-[1.05]"
            >
              <span className="label-sm opacity-35">
                {String(i + 1).padStart(2, "0")}
              </span>
              {r.label}
            </button>
          ))}
        </nav>

        <span data-item className="label-sm opacity-45">
          Augmented Objects — Set by Hand
        </span>
      </div>

      {/* Last, so it paints over the panel it shares an edge with. */}
      <DrawerHeader headerRef={header}>
        <DrawerClose onClose={onClose} label="Close menu" />
      </DrawerHeader>
    </div>
  );
}

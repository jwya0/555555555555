"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

/** Hairline ring cursor. Pointer-fine only, and it never replaces the native
 *  cursor on touch or reduced-motion. Grows over interactive elements; shows a
 *  cross over gallery pieces to signal the Flip expansion. */
export default function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const cross = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Requires a hovering pointer, not merely a fine one: a stylus reports
    // `pointer: fine` with no hover state, which strands the ring wherever it
    // was last tapped. Phones fail `hover: hover`, so this is enough to keep
    // it off mobile.
    //
    // Deliberately does NOT exclude `any-pointer: coarse` — plenty of laptops
    // have a touchscreen alongside the trackpad, and that test would drop the
    // cursor on a machine driven entirely by mouse.
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!mouse || reduced) return;

    const el = ring.current;
    const x = cross.current;
    if (!el || !x) return;

    document.documentElement.classList.add("cursor-none-fine");
    gsap.set([el, x], { xPercent: -50, yPercent: -50, opacity: 0 });

    // quickTo keeps the follow on GSAP's ticker rather than firing a tween per
    // mousemove — one interpolator, no allocation in the event handler.
    const toX = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
    const toY = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
    const cx = gsap.quickTo(x, "x", { duration: 0.5, ease: "power3" });
    const cy = gsap.quickTo(x, "y", { duration: 0.5, ease: "power3" });

    // Tracks what the ring is actually doing rather than whether it was ever
    // shown. Latching a one-shot `shown` flag means that after any hide —
    // leaving the window, a drawer opening, tabbing away — the next mousemove
    // sees "already shown" and never restores opacity, so the cursor is just
    // gone until reload. That is the intermittent disappearance.
    let visible = false;
    const reveal = () => {
      if (visible) return;
      visible = true;
      gsap.to(el, { opacity: 1, duration: 0.4, overwrite: "auto" });
    };
    const hide = () => {
      if (!visible) return;
      visible = false;
      gsap.to([el, x], { opacity: 0, duration: 0.3, overwrite: "auto" });
    };

    const move = (e: MouseEvent) => {
      toX(e.clientX);
      toY(e.clientY);
      cx(e.clientX);
      cy(e.clientY);
      reveal();
    };

    const over = (e: MouseEvent) => {
      const t = (e.target as HTMLElement)?.closest?.(
        "a, button, [data-cursor]",
      ) as HTMLElement | null;
      const mode = t?.dataset.cursor;
      // Only scale here. The colour is left to `var(--on-field)` on the
      // element itself, which FieldMorph rewrites continuously — so the
      // cursor inverts over the closing dark room on the same ramp as the
      // nav, with nothing here to keep in sync.
      gsap.to(el, {
        scale: t ? (mode === "piece" ? 2.4 : 1.9) : 1,
        duration: 0.5,
        ease: "expo.out",
      });
      gsap.to(x, {
        opacity: visible && mode === "piece" ? 1 : 0,
        duration: 0.35,
        overwrite: "auto",
      });
    };

    window.addEventListener("mousemove", move, { passive: true });
    window.addEventListener("mouseover", over, { passive: true });
    document.addEventListener("mouseleave", hide);
    window.addEventListener("blur", hide);

    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseover", over);
      document.removeEventListener("mouseleave", hide);
      window.removeEventListener("blur", hide);
      document.documentElement.classList.remove("cursor-none-fine");
    };
  }, []);

  return (
    /* .cursor-layer is display:none except on a fine pointer — the guard above
       returns early on touch but this markup does not, so without it every phone
       carried a fixed full-viewport layer above the grain whose two children
       read --on-field and were therefore invalidated by every write FieldMorph
       makes. The query lives next to the `cursor: none` rule in globals.css so
       the pair cannot drift apart. */
    <div aria-hidden className="cursor-layer pointer-events-none fixed inset-0 z-[60]">
      <div
        ref={ring}
        className="absolute left-0 top-0 h-8 w-8 rounded-full border opacity-0"
        style={{ borderColor: "var(--on-field)", opacity: 0 }}
      />
      <div
        ref={cross}
        className="absolute left-0 top-0 opacity-0"
        style={{ color: "var(--on-field)" }}
      >
        <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
          <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
}

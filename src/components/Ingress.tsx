"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap, Flip, ScrollTrigger, isTouchOnly } from "@/lib/gsap";

export const INGRESS_DONE = "ingress:done";

/** Room 00.
 *
 *  The overlay is the same colour as the hero field, so nothing about this is
 *  a "screen that goes away" — there is no fade from black, no flash. The only
 *  thing the eye tracks is the brand mark, and that mark is a single DOM node
 *  reparented into the nav by GSAP Flip. The loader logo and the nav logo are
 *  literally the same object, which is why the move reads as continuous. */
export default function Ingress() {
  const root = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const rule = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    const brand = mark.current;
    if (!el || !brand) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const land = () => {
      const slot = document.getElementById("logo-slot");
      if (!slot) return;
      const state = Flip.getState(brand);
      slot.appendChild(brand);
      // The mark carries its own display size while it is on the loader. Once
      // it is in the nav its size has to come from the slot instead, or Flip
      // moves a 144px logo into a 44px box and leaves it at 144px.
      brand.className = "relative block h-full w-full";
      Flip.from(state, {
        duration: reduced ? 0 : 1.15,
        ease: "expo.inOut",
        absolute: true,
        scale: true,
        onComplete: () => ScrollTrigger.refresh(),
      });
    };

    const release = () => {
      document.documentElement.style.overflow = "";
      window.dispatchEvent(new Event(INGRESS_DONE));
    };

    if (reduced) {
      gsap.set(el, { autoAlpha: 0 });
      land();
      release();
      return;
    }

    document.documentElement.style.overflow = "hidden";

    /* Half the length on a phone, and no blur.
     *
     * The intro is a one-time cost rather than a per-frame one, so it never
     * showed up as scroll jank — but it is 2.9 seconds during which the page
     * cannot be used, and an animated `filter: blur()` is among the more
     * expensive things a mobile GPU can be asked to do, arriving at exactly the
     * moment the device is also fetching and decoding everything else.
     *
     * The mark still fades up and still flies into the nav, because that move is
     * what ties the loader to the page. It simply stops taking three seconds to
     * say so. `k` scales every offset below from one place, so the sequence keeps
     * its proportions instead of needing a second set of hand-tuned timings. */
    const brief = isTouchOnly();
    const k = brief ? 0.48 : 1;
    const at = (t: number) => t * k;

    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });

    tl.fromTo(
      brand,
      { autoAlpha: 0, scale: 0.88, ...(brief ? null : { filter: "blur(14px)" }) },
      {
        autoAlpha: 1,
        scale: 1,
        ...(brief ? null : { filter: "blur(0px)" }),
        duration: at(1.5),
      },
    )
      .fromTo(
        rule.current,
        { scaleX: 0 },
        { scaleX: 1, duration: at(1.4), ease: "expo.inOut" },
        at(0.35),
      )
      .fromTo(
        caption.current,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: at(1.1) },
        at(0.6),
      )
      // Everything the mark sat with clears out first, so the mark is alone on
      // the field before it moves — the move then has nothing competing with it.
      .to([rule.current, caption.current], { autoAlpha: 0, duration: at(0.6) }, at(2.2))
      .to(rule.current, { scaleX: 0, duration: at(0.8), ease: "expo.inOut" }, at(2.2))
      .add(land, at(2.7))
      // Stop eating taps the instant the mark arrives in the nav, not when the
      // fade below finally reaches visibility:hidden. Those two moments are
      // ~0.85s apart, and for that whole window the logo was visible in the bar
      // with a full-screen overlay still in front of it — so tapping it did
      // nothing, with no feedback to say why. Blocking interaction *before* the
      // handover is deliberate, so this is set at the handover rather than up
      // front.
      .set(el, { pointerEvents: "none" }, at(2.7))
      // The overlay is the same colour as what is behind it, so this fade is
      // imperceptible; it exists only to stop the overlay eating pointer events.
      .to(el, { autoAlpha: 0, duration: at(0.8) }, at(2.75))
      .add(release, at(2.9))
      .set(el, { display: "none" });

    return () => {
      tl.kill();
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[55] flex flex-col items-center justify-center"
      style={{ backgroundColor: "#f2f2f2" }}
    >
      <div ref={mark} className="relative h-32 w-32 md:h-44 md:w-44">
        <Image
          src="/images/brand/logo.png"
          alt="55555 STUFF"
          fill
          priority
          sizes="(max-width: 768px) 144px, 176px"
          className="object-contain"
        />
      </div>

      <div
        ref={rule}
        className="mt-10 h-px w-[42vw] max-w-[420px] origin-left"
        style={{ background: "var(--rule-strong)" }}
      />

      <span ref={caption} className="label-sm mt-6 block text-center opacity-0">
        Augmented Objects — Set by Hand
      </span>
    </div>
  );
}

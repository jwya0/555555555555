"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/gsap";
import { useCart } from "@/context/CartContext";
import { lockScroll } from "./SmoothScroll";
import { DrawerHeader, DrawerClose } from "./Nav";

export default function CartDrawer() {
  const { items, count, remove, open, setOpen } = useCart();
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

    // display:none at rest, not just parked off-screen.
    //
    // A panel sitting at translateX(100%) still occupies layout. Clipping it
    // with overflow:hidden on the fixed root is not enough — the parked box
    // widens the initial containing block, and then every `fixed inset-0`
    // layer on the page (the field, the grain, the nav) resolves against that
    // wider box and overhangs the viewport. Taking it out of layout entirely
    // is the only version of this with no horizontal overflow.
    if (!mounted.current) {
      mounted.current = true;
      gsap.set(r, { display: "none" });
      gsap.set(p, { xPercent: 100 });
      gsap.set([s, h], { autoAlpha: 0 });
      return;
    }

    lockScroll(open);
    if (open) {
      gsap.set(r, { display: "block" });
      gsap.to(s, { autoAlpha: 1, duration: 0.5, ease: "power2.out" });
      gsap.to(p, { xPercent: 0, duration: 0.85, ease: "expo.out" });
      // Late enough that the panel is already under the label, overlapping the
      // bar's own fade so the two never both read as absent.
      gsap.to(h, { autoAlpha: 1, duration: 0.3, delay: 0.12, ease: "power2.out" });
    } else {
      gsap.to([s, h], { autoAlpha: 0, duration: 0.3 });
      gsap.to(p, {
        xPercent: 100,
        duration: 0.6,
        ease: "expo.inOut",
        onComplete: () => gsap.set(r, { display: "none" }),
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div
      ref={root}
      className={`fixed inset-0 z-[49] overflow-hidden ${
        open ? "" : "pointer-events-none"
      }`}
    >
      <div
        ref={scrim}
        onClick={() => setOpen(false)}
        className="absolute inset-0 opacity-0"
        style={{ background: "rgb(18 18 17 / 0.28)" }}
      />
      <div
        ref={panel}
        className="cart-panel absolute inset-y-0 right-0 flex flex-col px-7 pb-10"
        style={{
          background: "var(--field)",
          paddingTop: "var(--nav-row-h)",
          borderLeft: "1px solid var(--rule)",
        }}
      >
        <div className="no-scrollbar mt-4 flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <p className="text-sm leading-relaxed opacity-55">
              Nothing reserved yet. Each piece is a one-off — adding it here holds
              it while you enquire.
            </p>
          ) : (
            items.map((p) => (
              <div
                key={p.id}
                className="flex items-start gap-4 border-t py-5"
                style={{ borderColor: "var(--rule)" }}
              >
                <div className="relative h-20 w-16 shrink-0">
                  <Image
                    src={p.image}
                    alt=""
                    fill
                    sizes="64px"
                    className="feather-soft object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="label block">{p.ref}</span>
                  <span className="mt-1 block text-sm">{p.name}</span>
                  <span className="mt-1 block text-xs opacity-50">{p.edition}</span>
                </div>
                <button
                  type="button"
                  onClick={() => remove(p.id)}
                  className="label-sm link-underline h-11 shrink-0 opacity-50"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>

        <div className="border-t pt-6" style={{ borderColor: "var(--rule)" }}>
          {/* No checkout. Every piece is unique and made to commission, so the
              cart is a reservation list and the next step is a conversation. */}
          <a
            href="https://instagram.com/5a1ive"
            target="_blank"
            rel="noreferrer noopener"
            className="label flex h-14 w-full items-center justify-center transition-opacity duration-300 hover:opacity-80"
            style={{ background: "var(--ink)", color: "var(--field)" }}
          >
            Enquire via Instagram
          </a>
          <p className="mt-4 text-xs leading-relaxed opacity-45">
            Commissions are arranged directly. Nothing is charged here.
          </p>
        </div>
      </div>

      {/* The nav row, restated — but only as wide as the panel, so the close
          mark stays inside it (see .cart-panel). The label still lands on the
          bar's own pixels because the panel's right edge *is* the screen's.

          `label-sm` and no padding of its own is what puts that label exactly
          where the bar's cart label sits — same words, same size, same slot, so
          the crossfade between them is invisible. Using `label` here, a size up,
          was enough on its own to make the swap look like a jump. */}
      <DrawerHeader headerRef={header} className="cart-panel right-0">
        <DrawerClose onClose={() => setOpen(false)} label="Close cart" />
        <span className="nav-slot label-sm">Cart ({count})</span>
      </DrawerHeader>
    </div>
  );
}

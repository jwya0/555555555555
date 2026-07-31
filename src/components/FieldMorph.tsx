"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, isTouchOnly } from "@/lib/gsap";

export const FIELD_LAYER_ID = "field-layer";

/** The one surface colour. Kept in sync with --field in globals.css. */
export const FIELD: [number, number, number] = [235, 235, 235];

export function fieldLayer(): HTMLElement | null {
  return document.getElementById(FIELD_LAYER_ID);
}

type RGB = [number, number, number];

function parse(hex: string): RGB {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Drives the page surface.
 *
 *  The site sits on one colour throughout, so this has exactly one job: the fall
 *  to near-black under the closing room. Everything above it holds --field and
 *  never moves.
 *
 *  Two ways of doing that, split by input device.
 *
 *  **Pointer** interpolates continuously from scroll position, so the surface
 *  tracks the wheel exactly. A single writer rather than a set of scrubbed
 *  tweens: several gsap.to's animating the same backgroundColor on the same
 *  element overlap and fight — a room parked at progress 0 keeps writing its
 *  start value while another writes its end value, and whichever updated last
 *  wins. That is how the closing black previously leaked three screens up the
 *  page.
 *
 *  **Touch** does not interpolate at all. Computing a colour mix on every scroll
 *  frame across the whole document, to deliver an effect confined to the last
 *  two thirds of one screen, is most of a frame budget spent on nothing for the
 *  entire rest of the page. Crossing into the closing room instead flips one
 *  class and lets a CSS transition do the fade: same ending, one callback, and
 *  the surface costs nothing anywhere else. */
export default function FieldMorph() {
  useEffect(() => {
    const layer = fieldLayer();
    if (!layer) return;

    /* ---- touch: cross the threshold once ------------------------------- */
    if (isTouchOnly()) {
      const room = document.querySelector<HTMLElement>("[data-field]");
      if (!room) return;

      const to = parse(room.dataset.field!);
      // Derived the same way the continuous path derives it, so the two agree on
      // what "dark enough to invert the type" means.
      const lum = 0.2126 * to[0] + 0.7152 * to[1] + 0.0722 * to[2];
      const ink: RGB = lum < 150 ? [242, 242, 242] : [18, 18, 17];

      const root = document.documentElement.style;
      const apply = (dark: boolean) => {
        layer.style.backgroundColor = dark
          ? `rgb(${to[0]},${to[1]},${to[2]})`
          : `rgb(${FIELD[0]},${FIELD[1]},${FIELD[2]})`;
        root.setProperty(
          "--on-field",
          dark ? `rgb(${ink[0]},${ink[1]},${ink[2]})` : "rgb(18,18,17)",
        );
      };

      /* Bidirectional, so this cannot use lib/reveal — that helper is
         deliberately one-shot. Scrolling back up out of the closing room has to
         return the page to the light field, or the rest of the site is left dark.

         The margin is what gives the swap the same lead-in the scrubbed ramp
         has: it begins while the room is still most of a screen below, so the
         transition is finishing as the room arrives rather than starting then. */
      const io = new IntersectionObserver(
        ([entry]) => apply(entry.isIntersecting),
        { rootMargin: "0px 0px -15% 0px", threshold: 0 },
      );
      io.observe(room);

      // On <html>, not on the layer: the type that sits over the field has to
      // ease on the same curve as the field itself, and those consumers are not
      // inside it. See the .field-eased rules in globals.css.
      document.documentElement.classList.add("field-eased");
      return () => {
        io.disconnect();
        document.documentElement.classList.remove("field-eased");
      };
    }

    let stops: { start: number; end: number; from: RGB; to: RGB }[] = [];
    let painted = "";
    let onField = "";

    const measure = () => {
      const vh = window.innerHeight;
      let prev: RGB = FIELD;
      stops = gsap.utils
        .toArray<HTMLElement>("[data-field]")
        .map((room) => {
          const top = room.getBoundingClientRect().top + window.scrollY;
          const to = parse(room.dataset.field!);
          const seg = { start: top - vh * 0.85, end: top - vh * 0.15, from: prev, to };
          prev = to;
          return seg;
        });
    };

    const paint = () => {
      const y = window.scrollY;

      // Above the first ramp there is nothing to compute. Everything below —
      // the loop, an array-allocating mix(), a template string — used to run on
      // every scroll update across the entire document for an effect confined to
      // the last stretch of it, and only the DOM write was guarded.
      if (stops.length && y < stops[0].start) {
        if (painted !== "") {
          painted = "";
          layer.style.backgroundColor = `rgb(${FIELD[0]},${FIELD[1]},${FIELD[2]})`;
          onField = "";
          setOnField([18, 18, 17]);
        }
        return;
      }

      let rgb: RGB = stops.length ? stops[stops.length - 1].to : FIELD;
      for (const s of stops) {
        if (y < s.start) {
          rgb = s.from;
          break;
        }
        if (y <= s.end) {
          rgb = mix(s.from, s.to, (y - s.start) / (s.end - s.start));
          break;
        }
      }
      const c = `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`;
      if (c === painted) return;
      painted = c;
      layer.style.backgroundColor = c;

      // Anything sitting over the field — the nav, the burger, the cart count,
      // and the closing room's own type — has to invert with it, or it goes
      // dark-on-dark the moment the closing room arrives. Deriving it from the
      // colour actually painted, rather than toggling a class at a section
      // boundary, means it crosses over exactly when the background does and can
      // never disagree with it.
      const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
      const k = Math.min(1, Math.max(0, (150 - lum) / 55));
      setOnField(mix([18, 18, 17], [242, 242, 242], k));
    };

    /* Guarded separately from the field colour. A custom property on <html>
       invalidates every element that reads it, so it is worth not writing one
       that resolves to the value already there. */
    const setOnField = (on: RGB) => {
      const c = `rgb(${Math.round(on[0])},${Math.round(on[1])},${Math.round(on[2])})`;
      if (c === onField) return;
      onField = c;
      document.documentElement.style.setProperty("--on-field", c);
    };

    measure();
    paint();

    const st = ScrollTrigger.create({
      trigger: document.documentElement,
      start: 0,
      end: "max",
      onUpdate: paint,
      onRefresh: () => {
        measure();
        painted = "";
        paint();
      },
    });

    /* The closing room's type inversion is not tweened.
     *
     * It used to be a scrubbed `color` tween on the whole section — which is a
     * repaint of every glyph in a full-viewport subtree, on every frame, across a
     * 60vh span. And it was a second writer of the same idea: --on-field above
     * already crosses over from the luminance of the colour actually painted,
     * which is a stricter guarantee than a tween over its own scroll window can
     * give. The section now just reads that property (see RoomEnquiry), so there
     * is one writer, one property, and no per-frame text repaint. */

    return () => st.kill();
  }, []);

  return null;
}

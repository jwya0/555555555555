"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/gsap";
import SplitReveal from "./SplitReveal";

/** Room 08.
 *
 *  The only dark room on the site. It works because it is the only one — eight
 *  light rooms are what make this one land. Contrast is spent here or not at
 *  all, which is also why there is one link on it and nothing else. */
export default function RoomEnquiry() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.querySelector("[data-mark]"),
        { autoAlpha: 0, scale: 0.9 },
        {
          autoAlpha: 0.07,
          scale: 1,
          duration: 2.6,
          ease: "expo.out",
          scrollTrigger: { trigger: el, start: "top 65%", once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={root}
      id="enquiry"
      data-field="#121211"
      /* Type colour follows the field's own luminance crossover rather than a
         scrubbed tween of its own — see the note in FieldMorph. One writer, and
         it can never disagree with the background it sits on. */
      style={{ color: "var(--on-field)" }}
      /* overflow-hidden: the mark below is sized in vh and can exceed the
         viewport width on short landscape windows. Any overhang here widens
         the document, and since `position: fixed` sizes against the initial
         containing block, the field layer, grain, cursor and nav all inherit
         the wider box and hang past the viewport — one decorative element
         quietly breaking the layout of every fixed layer on the site. */
      className="relative flex min-h-[100dvh] flex-col justify-between overflow-hidden px-[var(--gutter)] pb-[6vh] pt-[max(24vh,calc(var(--nav-h)+3rem))]"
    >
      {/* The mark returns at scale, barely lit — the object the site opened
          with, closing it. On desktop it sits over the right-hand column, so
          it reads as sitting behind the contact rather than behind the page —
          centred on the handle itself rather than on the column it sits in.
          Centred on mobile, where that column becomes a full-width stack.
          Opacity is held low enough that a stamped metal patch never competes
          with the copy crossing it. */}
      <div
        data-mark
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[62vh] max-h-[86vw] w-[62vh] max-w-[86vw] -translate-x-1/2 -translate-y-1/2 opacity-0 lg:left-[66%] lg:top-[57%]"
      >
        <Image
          src="/images/brand/logo.png"
          alt=""
          fill
          sizes="62vh"
          className="object-contain"
        />
      </div>

      <div className="relative mx-auto w-full max-w-[1600px]">
        <SplitReveal className="label mb-[8vh] block opacity-50">08 — Enquiries</SplitReveal>

        <SplitReveal
          as="h2"
          className="display max-w-[14ch] text-[13vw] leading-[0.88] lg:text-[6.4vw]"
        >
          Commissions open.
        </SplitReveal>

        <div className="mt-[9vh] grid gap-10 lg:grid-cols-12">
          <SplitReveal as="p" className="max-w-[42ch] text-sm leading-relaxed opacity-65 lg:col-span-5">
            Send the case you want augmented, or ask for one to be sourced. Every
            commission starts with a conversation about which stones.
          </SplitReveal>

          <div className="lg:col-start-8 lg:col-end-13">
            <span className="label mb-4 block opacity-45">Instagram</span>
            <a
              href="https://instagram.com/5a1ive"
              target="_blank"
              rel="noreferrer noopener"
              className="display link-underline text-[11vw] leading-none lg:text-[3.8vw]"
            >
              @5a1ive
            </a>
          </div>
        </div>
      </div>

      <footer className="relative mx-auto mt-[14vh] w-full max-w-[1600px]">
        <div className="hairline mb-6" style={{ background: "rgb(242 242 242 / 0.16)" }} />
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <span className="label-sm opacity-45">55555 STUFF</span>
          {/* The @5a1ive handle is already set at display size directly above
              this rule; repeating it inside one viewport reads as a mistake. */}
          <span className="label-sm hidden opacity-45 md:inline">
            Augmented Objects — Set by Hand
          </span>
          <a
            href="https://instagram.com/jwyao_"
            target="_blank"
            rel="noreferrer noopener"
            className="label-sm link-underline opacity-45 transition-opacity duration-500 hover:opacity-90"
          >
            Site designed by @jwyao_
          </a>
          <span className="label-sm opacity-45">© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </section>
  );
}

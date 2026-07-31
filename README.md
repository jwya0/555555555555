# 55555 STUFF

An exhibition site for hand-augmented G-Shock watches.
Next.js 16 (App Router) · TypeScript · Tailwind v4 · GSAP · Lenis.

## Deploy to Vercel

No configuration needed — Vercel detects Next.js, runs `npm install && npm run
build`, and serves it.

**Drag and drop:** go to [vercel.com/new](https://vercel.com/new), drop this
folder in, deploy.

**Or from the CLI:**

```bash
npm i -g vercel && vercel
```

**Or via Git:** push this folder to a GitHub repo and import it at
`vercel.com/new`. Framework preset: Next.js. Leave build and output settings
at their defaults.

## Local development

```bash
npm install && npm run dev
```

## Notes

- `source-assets/` is **not** included in this bundle. It holds the 15MB video
  master and is only needed to re-run `scripts/compress-video.mjs`, which
  re-encodes the hero clip (all-intra so scroll-scrubbing stays smooth, and
  de-watermarked). The encoded output in `public/video/` is included, so the
  site builds and runs without it.
- `scripts/shoot.mjs` is a development tool that takes device-accurate
  screenshots over the Chrome DevTools Protocol. Not used at build time.
  `node scripts/shoot.mjs <url> <outDir> [desktop] [craft|ui]` — the last
  argument swaps the whole-site tour for a frame-per-assembly walk through Room
  03, or for the two drawer states.
- `public/images/brand/exploded-blueprint.png` is **generated**, by
  `scripts/make-blueprint.mjs`, from `exploded-diagram.png` sitting beside it.
  That master is no longer drawn by the site — it stays only because it is the
  script's input. Edit the script, not the PNG. `--measure` prints the plate
  geometry that Room 03's callout anchors are read off.
- The cart is client-side only and holds no payment step — every piece is a
  one-off, so it acts as a reservation list and hands off to Instagram.

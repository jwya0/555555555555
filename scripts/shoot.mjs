/**
 * Device-accurate screenshots over the Chrome DevTools Protocol.
 *
 * The in-app browser pane letterboxes a small mobile viewport inside a much
 * larger capture canvas, so mobile previews come out too low-resolution to
 * judge. This drives a real Chrome with device metrics overridden, which is
 * the only way to see the phone layout at the density it actually renders at.
 *
 *   node scripts/shoot.mjs <baseUrl> [outDir] [desktop] [craft]
 *
 * The 4th argument switches to a desktop viewport. The 5th replaces the tour
 * with a walk through Room 03 alone, one frame per assembly — the alignment of
 * the callout marker can only be judged one step at a time, and the tour's
 * single mid-room frame hides six of the seven.
 */
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "shots";
const PORT = 9333;

const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
].find(existsSync);
if (!CHROME) throw new Error("No Chrome binary found");

// iPhone 17 — 6.3in, 402x874pt at 3x. `desktop` as the 4th arg switches.
const DEVICE =
  process.argv[4] === "desktop"
    ? { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false }
    : { width: 402, height: 874, deviceScaleFactor: 3, mobile: true };

/* Room 03, one frame per assembly.
 *
 * The walk centres assembly i at timeline progress (i+1)/7 — the tween for it
 * starts at i/7 and takes a full step to land — so those are the only fractions
 * where the marker is supposed to be on a part. Sampling anywhere else says
 * nothing about whether it lines up. */
const CRAFT = [
  { name: "craft-00-whole", at: { section: "#craft", frac: 0.02 } },
  ...Array.from({ length: 7 }, (_, i) => ({
    name: `craft-${String(i + 1).padStart(2, "0")}`,
    at: { section: "#craft", frac: Math.min(0.995, (i + 1) / 7) },
  })),
];

const TOUR = [
  { name: "01-hero", at: { section: "#object", frac: 0 } },
  { name: "02-hero-opening", at: { section: "#object", frac: 0.35 } },
  { name: "03-hero-exploded", at: { section: "#object", frac: 0.82 } },
  { name: "04-hero-handover", at: { section: "#object", frac: 1 } },
  { name: "05-philosophy", at: { section: "#philosophy" } },
  { name: "06-craft", at: { section: "#craft", frac: 0.45 } },
  { name: "07-collection", at: { section: "#collection" } },
  { name: "08-collection-2", at: { section: "#collection", extra: 620 } },
  { name: "09-collection-3", at: { section: "#collection", extra: 1250 } },
  { name: "10-specifications", at: { section: "#specifications" } },
  { name: "11-enquiry", at: { section: "#enquiry" } },
  { name: "12-footer", at: { section: "#enquiry", extra: 4000 } },
];

/* The overlays. `act` runs before the capture, for states you have to reach by
 * pressing something rather than by scrolling. Both drawers restate the nav row,
 * so these frames exist to check that the restated row lands on the real one. */
const UI = [
  {
    name: "ui-1-bar",
    at: { section: "#collection" },
  },
  {
    name: "ui-2-cart",
    at: { section: "#collection" },
    act: `document.querySelector('header nav button:last-child').click()`,
  },
  {
    name: "ui-3-menu",
    at: { section: "#collection" },
    act: `document.querySelector('[aria-label="Close cart"]')?.click();
          await new Promise(r => setTimeout(r, 800));
          document.querySelector('[aria-label="Open menu"]').click()`,
  },
];

const SETS = { craft: CRAFT, ui: UI };
const SHOTS = SETS[process.argv[5]] ?? TOUR;

mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  "--hide-scrollbars",
  "--autoplay-policy=no-user-gesture-required",
  "--force-color-profile=srgb",
  "--user-data-dir=" + process.env.TEMP + "/shoot-profile",
  "about:blank",
], { stdio: "ignore" });

const cleanup = () => chrome.kill();
process.on("exit", cleanup);

// --- minimal CDP client (Node 22+ has a global WebSocket) -----------------
let wsUrl;
for (let i = 0; i < 40 && !wsUrl; i++) {
  await sleep(250);
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const targets = await r.json();
    wsUrl = targets.find((t) => t.type === "page")?.webSocketDebuggerUrl;
  } catch {}
}
if (!wsUrl) throw new Error("Chrome did not expose a debugging target");

const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
  }
};
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const n = ++id;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params }));
  });

const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", {
    expression, awaitPromise: true, returnByValue: true,
  });
  return r.result?.value;
};

// --- capture --------------------------------------------------------------
await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", DEVICE);
// Device metrics alone do not make `(hover: none)` or `(pointer: coarse)` match,
// so without this a "mobile" shot still renders every pointer-device branch —
// the grain's blend mode, the cursor layer, and the whole touch scroll path. The
// screenshots were quietly not showing the phone at all.
if (DEVICE.mobile) {
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
}
await send("Page.navigate", { url: BASE });
await sleep(7000); // load, fonts, and the full ingress sequence

for (const shot of SHOTS) {
  const { section, frac, extra } = shot.at;
  await evaluate(`(async () => {
    // A pinned section's own height is just the viewport — ScrollTrigger keeps
    // the scroll distance on a .pin-spacer wrapper it inserts around it. Ask
    // the element for its height and frac has nothing to walk through.
    const target = () => {
      const el = document.querySelector('${section}');
      const box = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el;
      const top = box.getBoundingClientRect().top + window.scrollY;
      const span = Math.max(0, box.offsetHeight - innerHeight);
      return Math.round(top + span * ${frac ?? 0} + ${extra ?? 0});
    };

    // Jump, re-measure, jump again until the answer stops moving.
    //
    // One jump is not enough: arriving somewhere makes lazy images below the fold
    // load and pinned spacers resolve, and both move the very section that was
    // just measured. A single shot therefore lands short by however much the page
    // grew on the way — which is how a desktop capture of Room 03 came out as an
    // empty field. Converging on it is the only way the framing is trustworthy.
    //
    // __jump goes through the app's own scrollTo, which knows whether Lenis or the
    // touch normalizer is installed. Setting scroll directly fights whichever one
    // is live and lands at the wrong offset.
    let y = target();
    for (let i = 0; i < 5; i++) {
      window.__jump ? window.__jump(y) : window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 350));
      const next = target();
      if (Math.abs(next - y) < 4) break;
      y = next;
    }
    await new Promise(r => setTimeout(r, 900));
    // make sure the compositor is holding a decoded frame, not a blank box
    const v = document.querySelector('video');
    if (v && v.readyState >= 2) { v.currentTime += 0.001; await new Promise(r => v.onseeked = r); }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    ${shot.act ? `${shot.act}; await new Promise(r => setTimeout(r, 1400));` : ""}
  })()`);
  await sleep(400);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${OUT}/${shot.name}.png`, Buffer.from(data, "base64"));
  console.log(`${shot.name}.png`);
}

ws.close();
chrome.kill();
console.log(`\n${SHOTS.length} shots → ${OUT}/`);

export type Piece = {
  id: string;
  ref: string;
  name: string;
  image: string;
  w: number;
  h: number;
  materials: string;
  base: string;
  stones: string;
  edition: string;
  /** Column span + offset on the 12-col exhibition grid (desktop). */
  grid: { col: string; scale: number; drift: number };
};

/** Six pieces, laid out asymmetrically. `drift` is the parallax multiplier —
 *  each piece moves at its own speed so the composition never reads as a grid. */
export const pieces: Piece[] = [
  {
    id: "rose-geode",
    ref: "No. 001",
    name: "Rose Geode",
    image: "/images/products/01-pink-bloom-macro.jpg",
    w: 880,
    h: 1168,
    materials: "Pink druzy quartz, resin bed",
    base: "Casio G-Shock, hexagonal case",
    stones: "≈ 420 hand-set",
    edition: "Unique",
    grid: { col: "col-start-1 col-end-6", scale: 1, drift: -60 },
  },
  {
    id: "petal-storm",
    ref: "No. 002",
    name: "Petal Storm",
    image: "/images/products/02-pink-bloom.jpg",
    w: 880,
    h: 1168,
    materials: "Rose quartz chip, pavé crystal",
    base: "Casio G-Shock GA-110",
    stones: "≈ 760 hand-set",
    edition: "Unique",
    grid: { col: "col-start-8 col-end-13", scale: 0.86, drift: 110 },
  },
  {
    id: "ember-strata",
    ref: "No. 003",
    name: "Ember Strata",
    image: "/images/products/03-ember-strata.jpg",
    w: 880,
    h: 1168,
    materials: "Amber and jet crystal, gold-tone hardware",
    base: "Casio G-Shock GA-110, chronograph",
    stones: "≈ 540 hand-set",
    edition: "Unique",
    grid: { col: "col-start-2 col-end-7", scale: 0.92, drift: -30 },
  },
  {
    id: "crimson-vein",
    ref: "No. 004",
    name: "Crimson Vein",
    image: "/images/products/04-crimson-vein.jpg",
    w: 896,
    h: 1152,
    materials: "Jet and garnet crystal, raw cluster",
    base: "Casio G-Shock GA-100",
    stones: "≈ 610 hand-set",
    edition: "Unique",
    grid: { col: "col-start-9 col-end-13", scale: 0.78, drift: 140 },
  },
  {
    id: "obsidian-thorn",
    ref: "No. 005",
    name: "Obsidian Thorn",
    image: "/images/products/05-obsidian-thorn.jpg",
    w: 880,
    h: 1168,
    materials: "Black and blush quartz, steel spike hardware",
    base: "Casio G-Shock GA-400",
    stones: "≈ 880 hand-set, 8 machined spikes",
    edition: "Unique",
    grid: { col: "col-start-1 col-end-7", scale: 1.04, drift: -90 },
  },
  {
    id: "nightfall-shard",
    ref: "No. 006",
    name: "Nightfall Shard",
    image: "/images/products/06-nightfall-shard.jpg",
    w: 880,
    h: 1168,
    materials: "Gunmetal and jet crystal, faceted shard",
    base: "Casio G-Shock DW-6900",
    stones: "≈ 700 hand-set",
    edition: "Unique",
    grid: { col: "col-start-8 col-end-13", scale: 0.9, drift: 40 },
  },
];

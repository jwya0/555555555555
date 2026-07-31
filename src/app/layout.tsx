import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Geist } from "next/font/google";
import "./globals.css";

import SmoothScroll from "@/components/SmoothScroll";
import Grain from "@/components/Grain";
import Cursor from "@/components/Cursor";
import FieldMorph from "@/components/FieldMorph";
import Ingress from "@/components/Ingress";
import Nav from "@/components/Nav";
import CartDrawer from "@/components/CartDrawer";
import { CartProvider } from "@/context/CartContext";
import { FIELD_LAYER_ID } from "@/components/FieldMorph";

const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

const grotesk = Geist({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "55555 STUFF — Augmented Objects",
  description:
    "An exhibition of hand-augmented G-Shock watches. Crystal clusters, druzy quartz and machined steel, set by hand onto production cases.",
};

export const viewport: Viewport = {
  themeColor: "#f2f2f2",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${instrument.variable} ${grotesk.variable}`}>
      <body>
        <CartProvider>
          <div id={FIELD_LAYER_ID} className="field-layer" aria-hidden />
          <Grain />
          <Cursor />
          <SmoothScroll />
          <FieldMorph />
          <Ingress />
          <Nav />
          <CartDrawer />
          <main>{children}</main>
        </CartProvider>
      </body>
    </html>
  );
}

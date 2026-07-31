/** Fixed paper/concrete grain over the whole surface.
 *
 *  A flat hex fill reads as a colour value; the same fill under a few percent
 *  of turbulence reads as a material. This one layer does most of the work of
 *  making the page feel matte and printed rather than screen-flat. Server
 *  rendered, no JS.
 *
 *  Which *representation* is live is decided in globals.css rather than here,
 *  because this component has no client JS to branch with and needs none. On a
 *  pointer device the viewport-sized filter below is rasterised and multiplied
 *  over the page. On touch the whole `<svg>` is switched off and a small tiled
 *  copy is composited normally instead — see the note on `.grain`. */
export default function Grain() {
  return (
    <div aria-hidden className="grain">
      <svg className="h-full w-full">
        <filter id="museum-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves={3}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#museum-grain)" />
      </svg>
    </div>
  );
}

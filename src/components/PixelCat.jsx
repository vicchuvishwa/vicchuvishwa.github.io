/**
 * Cute animated pixel-art cat logo batting a tiny cyan quantum orb.
 * Pure SVG with crispEdges — zero canvas overhead, pauses automatically on reduced-motion.
 */
export function PixelCat() {
  return (
    <svg
      className="pixel-cat"
      viewBox="0 0 22 16"
      width="34"
      height="25"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Swishing tail */}
      <g className="cat-tail">
        <rect x="1" y="9" width="2" height="1" fill="#f4f3ef" />
        <rect x="0" y="7" width="2" height="2" fill="#f4f3ef" />
        <rect x="1" y="5" width="1" height="2" fill="#f4f3ef" />
        <rect x="1" y="5" width="1" height="1" fill="#24d6ff" />
      </g>

      {/* Body */}
      <rect x="3" y="8" width="9" height="6" fill="#f4f3ef" />
      <rect x="4" y="7" width="7" height="1" fill="#f4f3ef" />
      {/* Tiny back foot & belly shadow */}
      <rect x="3" y="14" width="2" height="1" fill="#d5d3cd" />
      <rect x="6" y="14" width="2" height="1" fill="#f4f3ef" />
      <rect x="10" y="14" width="2" height="1" fill="#f4f3ef" />

      {/* Warm collar / tiny bell */}
      <rect x="5" y="8" width="6" height="1" fill="#8c63ff" />
      <rect x="8" y="9" width="1" height="1" fill="#ff9c42" />

      {/* Head & ears */}
      <g className="cat-head">
        {/* Left ear */}
        <rect x="4" y="1" width="1" height="2" fill="#f4f3ef" />
        <rect x="5" y="2" width="1" height="1" fill="#ff9c42" />
        <rect x="6" y="2" width="1" height="1" fill="#f4f3ef" />
        {/* Right ear */}
        <rect x="10" y="2" width="1" height="1" fill="#f4f3ef" />
        <rect x="11" y="2" width="1" height="1" fill="#ff9c42" />
        <rect x="12" y="1" width="1" height="2" fill="#f4f3ef" />
        {/* Face */}
        <rect x="4" y="3" width="9" height="4" fill="#f4f3ef" />
        <rect x="5" y="7" width="7" height="1" fill="#f4f3ef" />

        {/* Sparkling cyan pixel eyes (blink smoothly!) */}
        <g className="cat-eyes">
          <rect x="6" y="4" width="1" height="2" fill="#070709" />
          <rect x="10" y="4" width="1" height="2" fill="#070709" />
          <rect x="6" y="4" width="1" height="1" fill="#24d6ff" />
          <rect x="10" y="4" width="1" height="1" fill="#24d6ff" />
        </g>

        {/* Cute pink/amber pixel nose */}
        <rect x="8" y="6" width="1" height="1" fill="#ff9c42" />
      </g>

      {/* Playful front paw batting the orb */}
      <g className="cat-paw">
        <rect x="12" y="10" width="3" height="2" fill="#f4f3ef" />
        <rect x="14" y="11" width="1" height="1" fill="#d5d3cd" />
      </g>

      {/* Bouncing cyan quantum orb the cat plays with */}
      <g className="cat-orb">
        <rect x="17" y="9" width="3" height="3" fill="#24d6ff" />
        <rect x="18" y="8" width="1" height="1" fill="#24d6ff" />
        <rect x="18" y="12" width="1" height="1" fill="#24d6ff" />
        <rect x="17" y="9" width="1" height="1" fill="#ffffff" />
      </g>
    </svg>
  );
}

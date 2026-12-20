/**
 * Cute animated wrapper for the user's uploaded neon gradient sleepy pixel cat logo.
 * `mix-blend-mode: screen` melts the pure black backdrop seamlessly into any dark surface.
 * Animations: cozy breathing bob, gentle tail-tip sway/tilt, floating cyan "z" bubbles,
 * and a happy little bounce + brighten on hover.
 */
export function PixelCat() {
  return (
    <span className="cat-logo-wrap" aria-hidden="true">
      <img
        src="./cat-logo.png"
        alt=""
        width="48"
        height="48"
        className="cat-logo-img"
      />
      <span className="cat-zzz">
        <i className="cat-z z1">z</i>
        <i className="cat-z z2">z</i>
      </span>
    </span>
  );
}

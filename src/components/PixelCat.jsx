/**
 * Unmistakably cute, crystal-clear kawaii kitten head logo sized cleanly for the navbar.
 * Features pointed ears with pink inner triangles, glossy blinking eyes with white catchlights,
 * tiny button nose, sweet w-smile, whiskers, and gentle ear-wiggle/head-tilt animation.
 */
export function PixelCat() {
  return (
    <svg
      className="kitten-logo"
      viewBox="0 0 40 36"
      width="38"
      height="34"
      fill="none"
      aria-hidden="true"
    >
      <g className="kitten-head">
        {/* Left ear */}
        <path
          d="M7 18 L5.5 5.5 C5.4 4.2 6.8 3.6 7.8 4.4 L16 10.5 Z"
          fill="#f7f5f0"
          stroke="#101218"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M8.6 14.5 L7.8 7.5 L13.4 11.4 Z"
          fill="#ff9ebb"
        />

        {/* Right ear */}
        <path
          d="M33 18 L34.5 5.5 C34.6 4.2 33.2 3.6 32.2 4.4 L24 10.5 Z"
          fill="#f7f5f0"
          stroke="#101218"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M31.4 14.5 L32.2 7.5 L26.6 11.4 Z"
          fill="#ff9ebb"
        />

        {/* Plump rounded kitten face */}
        <ellipse
          cx="20"
          cy="21"
          rx="14.2"
          ry="11.6"
          fill="#f7f5f0"
          stroke="#101218"
          strokeWidth="1.6"
        />

        {/* Soft cute forehead tabby tufts */}
        <path
          d="M17.5 11.2 L18.2 13.8 M20 10.6 L20 14.2 M22.5 11.2 L21.8 13.8"
          stroke="#8c63ff"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.72"
        />

        {/* Rosy blush cheeks */}
        <ellipse cx="10.8" cy="23.2" rx="2.6" ry="1.5" fill="#ff8fab" opacity="0.55" />
        <ellipse cx="29.2" cy="23.2" rx="2.6" ry="1.5" fill="#ff8fab" opacity="0.55" />

        {/* Expressive glossy blinking eyes */}
        <g className="kitten-eyes">
          {/* Left eye */}
          <ellipse cx="14.2" cy="20" rx="2.7" ry="3.1" fill="#101218" />
          <circle cx="13.4" cy="18.9" r="1.05" fill="#ffffff" />
          <circle cx="15.1" cy="21.0" r="0.55" fill="#24d6ff" />
          {/* Right eye */}
          <ellipse cx="25.8" cy="20" rx="2.7" ry="3.1" fill="#101218" />
          <circle cx="25.0" cy="18.9" r="1.05" fill="#ffffff" />
          <circle cx="26.7" cy="21.0" r="0.55" fill="#24d6ff" />
        </g>

        {/* Tiny pink heart-triangle nose & cute w-smile */}
        <path d="M18.6 22.8 Q20 22.0 21.4 22.8 Q20 24.4 18.6 22.8 Z" fill="#ff7aa2" />
        <path
          d="M16.8 25.0 Q18.4 27.1 20 24.8 Q21.6 27.1 23.2 25.0"
          stroke="#101218"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crisp side whiskers */}
        <path
          d="M4.2 21.2 L8.8 21.8 M3.8 24.2 L8.6 23.6 M35.8 21.2 L31.2 21.8 M36.2 24.2 L31.4 23.6"
          stroke="#24d6ff"
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.88"
        />
      </g>

      {/* Tiny playful twinkling cyan star */}
      <path
        className="kitten-sparkle"
        d="M35.5 2 L36.3 4.2 L38.5 5 L36.3 5.8 L35.5 8 L34.7 5.8 L32.5 5 L34.7 4.2 Z"
        fill="#24d6ff"
      />
    </svg>
  );
}

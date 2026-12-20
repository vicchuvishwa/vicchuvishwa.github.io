const PALETTE = {
  o: '#1a1b24', // soft dark outline for crisp readability
  w: '#f7f5f0', // warm pearl cream fur
  s: '#dcd9d2', // soft belly/ear shadow
  p: '#ff8fab', // cute pink blush / inner ear / nose
  e: '#0b0c12', // crisp pupil
  c: '#24d6ff', // tiny cyan sparkle / eye glint
  g: '#ff9c42', // warm amber bell
};

// Hand-crafted 18×14 chonky sitting pixel cat (balanced, expressive, readable at 36px)
const FRAME_IDLE = [
  '..................',
  '..oo......oo......',
  '.opwo....owpo.....',
  '.owwooooowwwo.....',
  '.owwwwwwwwwwo...o.',
  'oowwwewwwewwwoo.o.',
  'owwepwepwepwwwo.o.',
  '.owwwwwwwwwwo..oo.',
  '..owwwwwwwwwo.oo..',
  '..oowwggwwwoo.o...',
  '.owwwwwwwwwwoo....',
  '.owwswwwwswwwo....',
  '..oowwoooowwo.....',
  '..................',
];

const FRAME_BLINK = [
  '..................',
  '..oo......oo......',
  '.opwo....owpo.....',
  '.owwooooowwwo.....',
  '.owwwwwwwwwwo..o..',
  'oowwwwwwwwwwwo.o..',
  'owwpoepoepoowwo.o.',
  '.owwwwwwwwwwo..oo.',
  '..owwwwwwwwwo.oo..',
  '..oowwggwwwoo.o...',
  '.owwwwwwwwwwoo....',
  '.owwswwwwswwwo....',
  '..oowwoooowwo.....',
  '..................',
];

function renderPixels(grid) {
  const rects = [];
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y];
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch !== '.' && PALETTE[ch]) {
        rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={PALETTE[ch]} />);
      }
    }
  }
  return rects;
}

/**
 * Adorable hand-drawn pixel-art cat logo with gentle breathing bob, blinking eyes,
 * and a twinkling cyan pixel sparkle on hover.
 */
export function PixelCat() {
  return (
    <svg
      className="pixel-cat"
      viewBox="0 0 18 14"
      width="36"
      height="28"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g className="cat-body-bob">
        <g className="cat-frame-idle">{renderPixels(FRAME_IDLE)}</g>
        <g className="cat-frame-blink">{renderPixels(FRAME_BLINK)}</g>
      </g>
      {/* Cute floating cyan pixel sparkle above the cat */}
      <g className="cat-sparkle">
        <rect x="15" y="1" width="1" height="3" fill="#24d6ff" />
        <rect x="14" y="2" width="3" height="1" fill="#24d6ff" />
        <rect x="15" y="2" width="1" height="1" fill="#ffffff" />
      </g>
    </svg>
  );
}

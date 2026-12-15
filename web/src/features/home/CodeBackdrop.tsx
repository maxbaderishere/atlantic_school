// The backdrop of the home page: pieces of real programs in many languages, scattered behind the cards.
// One SVG that covers the page (slice), coloured by the theme's syntax tokens, so it follows the light
// and the dark theme. Decoration only: no screen reader reads it and the mouse goes through it.
import type { JSX } from "react";

import { BACKDROP_HEIGHT, BACKDROP_WIDTH, SNIPPETS } from "./code-snippets.ts";

const LINE_HEIGHT = 1.5;
/** JetBrains Mono: every character is 0.6 em wide. Indents are offsets, as SVG collapses spaces. */
const CHAR_WIDTH = 0.6;
/** The code is fainter under the heading, so the heading stays easy to read. In px, as the heading. */
const HEADING_FADE = "radial-gradient(560px 190px at 50% 100px, rgb(0 0 0 / 0.25) 65%, black)";

export function CodeBackdrop(): JSX.Element {
  return (
    <svg
      data-testid="code-backdrop"
      aria-hidden="true"
      viewBox={`0 0 ${BACKDROP_WIDTH} ${BACKDROP_HEIGHT}`}
      preserveAspectRatio="xMidYMin slice"
      width="100%"
      height="100%"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: -1,
        pointerEvents: "none",
        userSelect: "none",
        maskImage: HEADING_FADE,
      }}
    >
      {/* No ligatures: a student types != and <=, not the signs the font makes of them. */}
      <g style={{ fontFamily: "var(--font-family-code)", fontVariantLigatures: "none" }}>
        {SNIPPETS.map(({ x, y, size, angle, opacity, color, code }) => (
          <text
            key={code}
            transform={`translate(${x} ${y}) rotate(${angle})`}
            fontSize={size}
            opacity={opacity}
            fill={color}
          >
            {code.split("\n").map((line, index) => (
              <tspan
                key={index}
                x={(line.length - line.trimStart().length) * CHAR_WIDTH * size}
                y={index * LINE_HEIGHT * size}
              >
                {line.trimStart()}
              </tspan>
            ))}
          </text>
        ))}
      </g>
    </svg>
  );
}

// The water behind the header of the student's home page: two waves, one over the other.
import { useId } from "react";
import type { JSX } from "react";

/** Fills the width of the nearest positioned parent, behind its content. */
export function Swell(): JSX.Element {
  const id = useId();
  const surf = `${id}surf`;
  const crest = `${id}crest`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1600 390"
      preserveAspectRatio="none"
      style={{
        position: "absolute",
        insetBlockStart: 0,
        insetInlineStart: 0,
        width: "100%",
        height: "clamp(14rem, 40vw, 20rem)",
        zIndex: -1,
        pointerEvents: "none",
        maskImage: "linear-gradient(black, rgb(0 0 0 / 0.55) 60%, transparent)",
      }}
    >
      <defs>
        <linearGradient id={surf} x1="0" y1="0" x2="0.94" y2="0.15">
          <stop stopColor="var(--school-swell-light)" />
          <stop offset="0.46" stopColor="var(--school-swell-mid)" />
          <stop offset="1" stopColor="var(--school-swell-deep)" />
        </linearGradient>
        <linearGradient id={crest} x1="0.05" y1="0" x2="0.82" y2="0.2">
          <stop stopColor="var(--school-swell-deep)" />
          <stop offset="0.56" stopColor="var(--school-swell-light)" />
          <stop offset="1" stopColor="var(--school-swell-light)" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d="M-80 -2H1680V62C1205 90 838 362 212 155Q42 98 -80 125Z" fill={`url(#${surf})`} />
      <path
        d="M-80 -2H1680V220C1142 -64 695 294 158 129Q-3 79 -80 37Z"
        fill={`url(#${crest})`}
        stroke="var(--school-swell-light)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

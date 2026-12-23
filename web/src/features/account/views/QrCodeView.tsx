// A QR code drawn as SVG: black on white in both themes, which is what a camera reads.
import { useMemo } from "react";
import type { JSX } from "react";
import { encode } from "uqr";

/** The white frame the standard asks for around a code, in modules. */
const QUIET_ZONE = 4;

export function QrCodeView({ value, label }: { value: string; label: string }): JSX.Element {
  const { size, path } = useMemo(() => {
    const code = encode(value, { border: QUIET_ZONE });
    const squares = code.data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")));
    return { size: code.size, path: squares.join("") };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      style={{ width: "100%", maxWidth: "16rem", alignSelf: "center" }}
    >
      <rect width={size} height={size} fill="white" />
      <path d={path} fill="black" />
    </svg>
  );
}

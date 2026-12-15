// The backdrop of the home page: pieces of real programs in several languages, faint behind the cards.
// One SVG that covers the page (slice), coloured by the theme's syntax tokens, so it follows the light
// and the dark theme. Decoration only: no screen reader reads it and the mouse goes through it.
import type { JSX } from "react";

interface Snippet {
  x: number;
  y: number;
  /** A syntax token of the theme. */
  color: string;
  code: string;
}

const WIDTH = 1920;
const HEIGHT = 1080;
const FONT_SIZE = 17;
const LINE_HEIGHT = 27;
/** JetBrains Mono: every character is 0.6 em wide. Indents are offsets, as SVG collapses spaces. */
const CHAR_WIDTH = FONT_SIZE * 0.6;
const OPACITY = 0.34;

const KEYWORD = "var(--color-syntax-keyword)";
const STRING = "var(--color-syntax-string)";
const NUMBER = "var(--color-syntax-number)";
const FUNCTION = "var(--color-syntax-function)";

const SNIPPETS: readonly Snippet[] = [
  {
    x: 48,
    y: 60,
    color: FUNCTION,
    code: `#include <iostream>
#include <vector>

int main() {
    std::vector<int> blocks = {1, 2, 3};
    for (int block : blocks) {
        std::cout << block << "\\n";
    }
    return 0;
}`,
  },
  {
    x: 48,
    y: 400,
    color: STRING,
    code: `def fibonacci(n):
    a, b = 0, 1
    while a < n:
        yield a
        a, b = b, a + b

print(list(fibonacci(100)))`,
  },
  {
    x: 48,
    y: 660,
    color: NUMBER,
    code: `SELECT name, score
FROM players
WHERE score > 100
ORDER BY score DESC;`,
  },
  {
    x: 48,
    y: 800,
    color: KEYWORD,
    code: `fn factorial(n: u64) -> u64 {
    match n {
        0 => 1,
        _ => n * factorial(n - 1),
    }
}`,
  },
  {
    x: 1490,
    y: 60,
    color: NUMBER,
    code: `const players = ["Alex", "Steve"];

players.forEach((name) => {
    console.log(\`Hi, \${name}!\`);
});`,
  },
  {
    x: 1490,
    y: 260,
    color: KEYWORD,
    code: `public class Main {
    public static void main(String[] a) {
        System.out.println("Hello!");
    }
}`,
  },
  {
    x: 1490,
    y: 460,
    color: FUNCTION,
    code: `def binary_search(items, target):
    low, high = 0, len(items) - 1
    while low <= high:
        mid = (low + high) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`,
  },
  {
    x: 1490,
    y: 790,
    color: STRING,
    code: `<!DOCTYPE html>
<html>
    <body>
        <h1>Hello, world!</h1>
    </body>
</html>`,
  },
  {
    x: 560,
    y: 765,
    color: STRING,
    code: `func gcd(a, b int) int {
    for b != 0 {
        a, b = b, a%b
    }
    return a
}`,
  },
  {
    x: 1030,
    y: 765,
    color: NUMBER,
    code: `const sum = (numbers) =>
    numbers.reduce((a, b) => a + b, 0);

console.log(sum([1, 2, 3])); // 6`,
  },
];

export function CodeBackdrop(): JSX.Element {
  return (
    <svg
      data-testid="code-backdrop"
      aria-hidden="true"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMin slice"
      width="100%"
      height="100%"
      style={{ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none", userSelect: "none" }}
    >
      {/* No ligatures: a student types != and <=, not the signs the font makes of them. */}
      <g
        fontSize={FONT_SIZE}
        opacity={OPACITY}
        style={{ fontFamily: "var(--font-family-code)", fontVariantLigatures: "none" }}
      >
        {SNIPPETS.map(({ x, y, color, code }) => (
          <text key={`${x}:${y}`} fill={color}>
            {code.split("\n").map((line, index) => (
              <tspan
                key={index}
                x={x + (line.length - line.trimStart().length) * CHAR_WIDTH}
                y={y + index * LINE_HEIGHT}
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

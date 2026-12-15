// The pieces of code of the home page's backdrop (CodeBackdrop.tsx) and their places, scattered so
// that no two overlap. Units are those of its viewBox, BACKDROP_WIDTH x BACKDROP_HEIGHT.

export const BACKDROP_WIDTH = 1920;
export const BACKDROP_HEIGHT = 1080;

export interface Snippet {
  /** The start of the first line's baseline. */
  x: number;
  y: number;
  /** The font size. */
  size: number;
  /** Degrees, clockwise. */
  angle: number;
  opacity: number;
  /** A syntax token of the theme. */
  color: string;
  code: string;
}

const KEYWORD = "var(--color-syntax-keyword)";
const STRING = "var(--color-syntax-string)";
const NUMBER = "var(--color-syntax-number)";
const FUNCTION = "var(--color-syntax-function)";

export const SNIPPETS: readonly Snippet[] = [
  {
    x: 1426,
    y: 707,
    size: 21,
    angle: -0.4,
    opacity: 0.4,
    color: KEYWORD,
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
    x: 1195,
    y: 252,
    size: 23,
    angle: -8.0,
    opacity: 0.21,
    color: STRING,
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
    x: 275,
    y: 307,
    size: 14,
    angle: 0.7,
    opacity: 0.4,
    color: FUNCTION,
    code: `def bubble_sort(items):
    for i in range(len(items)):
        for j in range(len(items) - 1 - i):
            if items[j] > items[j + 1]:
                items[j], items[j + 1] = items[j + 1], items[j]`,
  },
  {
    x: 440,
    y: 987,
    size: 16,
    angle: 9.1,
    opacity: 0.32,
    color: STRING,
    code: `bool isPrime(int n) {
    for (int i = 2; i * i <= n; i++) {
        if (n % i == 0) return false;
    }
    return n > 1;
}`,
  },
  {
    x: 589,
    y: 578,
    size: 18,
    angle: 3.1,
    opacity: 0.29,
    color: FUNCTION,
    code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello!");
    }
}`,
  },
  {
    x: 774,
    y: 782,
    size: 24,
    angle: -2.4,
    opacity: 0.22,
    color: NUMBER,
    code: `fn factorial(n: u64) -> u64 {
    match n {
        0 => 1,
        _ => n * factorial(n - 1),
    }
}`,
  },
  {
    x: 824,
    y: 385,
    size: 19,
    angle: 3.0,
    opacity: 0.23,
    color: STRING,
    code: `<!DOCTYPE html>
<html>
    <body>
        <h1>Hello, world!</h1>
    </body>
</html>`,
  },
  {
    x: 193,
    y: 730,
    size: 17,
    angle: 0.8,
    opacity: 0.42,
    color: STRING,
    code: `fun main() {
    val blocks = listOf("stone", "glass")
    blocks.forEach { println(it) }
}`,
  },
  {
    x: 44,
    y: 455,
    size: 19,
    angle: 2.1,
    opacity: 0.23,
    color: NUMBER,
    code: `async function load(url) {
    const response = await fetch(url);
    return response.json();
}`,
  },
  {
    x: 68,
    y: 157,
    size: 16,
    angle: -5.8,
    opacity: 0.27,
    color: KEYWORD,
    code: `func gcd(a, b int) int {
    for b != 0 {
        a, b = b, a%b
    }
    return a
}`,
  },
  {
    x: 551,
    y: 157,
    size: 17,
    angle: 3.6,
    opacity: 0.29,
    color: NUMBER,
    code: `const players = ["Alex", "Steve"];
players.forEach((name) => {
    console.log(\`Hi, \${name}!\`);
});`,
  },
  {
    x: 25,
    y: 959,
    size: 17,
    angle: 0.5,
    opacity: 0.28,
    color: KEYWORD,
    code: `try {
    server.start();
} catch (IOException e) {
    e.printStackTrace();
}`,
  },
  {
    x: 1659,
    y: 56,
    size: 15,
    angle: -1.2,
    opacity: 0.33,
    color: FUNCTION,
    code: `switch (key) {
    case "w": forward(); break;
    case "s": back(); break;
}`,
  },
  {
    x: 1425,
    y: 1049,
    size: 16,
    angle: -1.2,
    opacity: 0.37,
    color: STRING,
    code: `for x in range(10):
    for z in range(10):
        mc.world.place(x, 64, z, "stone")`,
  },
  {
    x: 974,
    y: 32,
    size: 15,
    angle: 7.0,
    opacity: 0.21,
    color: FUNCTION,
    code: `def fibonacci(n):
    a, b = 0, 1
    while a < n:
        yield a
        a, b = b, a + b`,
  },
  {
    x: 492,
    y: 861,
    size: 16,
    angle: 4.2,
    opacity: 0.22,
    color: FUNCTION,
    code: `.card {
    display: flex;
    border-radius: 12px;
}`,
  },
  {
    x: 1716,
    y: 212,
    size: 16,
    angle: 2.6,
    opacity: 0.33,
    color: NUMBER,
    code: `while True:
    guess = int(input())
    if guess == secret:
        break`,
  },
  {
    x: 1123,
    y: 1037,
    size: 15,
    angle: 4.1,
    opacity: 0.27,
    color: KEYWORD,
    code: `class Robot:
    def __init__(self, name):
        self.name = name`,
  },
  {
    x: 35,
    y: 626,
    size: 16,
    angle: -5.8,
    opacity: 0.32,
    color: FUNCTION,
    code: `enum Direction {
    North, South, East, West
}`,
  },
  {
    x: 1299,
    y: 65,
    size: 18,
    angle: -1.3,
    opacity: 0.4,
    color: NUMBER,
    code: `SELECT name, score
FROM players
WHERE score > 100
ORDER BY score DESC;`,
  },
  {
    x: 5,
    y: 857,
    size: 17,
    angle: 1.2,
    opacity: 0.36,
    color: STRING,
    code: `if (x > 0 && y > 0) {
    jump();
}`,
  },
  {
    x: 675,
    y: 51,
    size: 19,
    angle: 1.8,
    opacity: 0.28,
    color: STRING,
    code: `struct Point {
    double x, y, z;
};`,
  },
  {
    x: -6,
    y: 61,
    size: 20,
    angle: -2.3,
    opacity: 0.4,
    color: NUMBER,
    code: `def area(r):
    return 3.14 * r ** 2`,
  },
  {
    x: 936,
    y: 257,
    size: 19,
    angle: 1.9,
    opacity: 0.26,
    color: KEYWORD,
    code: `#!/bin/bash
echo "Hello, $USER"`,
  },
  {
    x: 1613,
    y: 601,
    size: 15,
    angle: 6.6,
    opacity: 0.39,
    color: NUMBER,
    code: `squares = [x ** 2 for x in range(10)]`,
  },
  {
    x: 1167,
    y: 665,
    size: 15,
    angle: -5.2,
    opacity: 0.32,
    color: FUNCTION,
    code: `UPDATE players SET score = score + 1;`,
  },
  {
    x: 340,
    y: 76,
    size: 13,
    angle: 3.8,
    opacity: 0.38,
    color: FUNCTION,
    code: `<button type="submit">Start</button>`,
  },
  {
    x: 529,
    y: 496,
    size: 13,
    angle: -1.3,
    opacity: 0.25,
    color: FUNCTION,
    code: `document.querySelector("#start")`,
  },
  {
    x: -32,
    y: 321,
    size: 15,
    angle: 4.6,
    opacity: 0.35,
    color: KEYWORD,
    code: `{ "name": "Steve", "level": 7 }`,
  },
  {
    x: 823,
    y: 1027,
    size: 15,
    angle: -2.4,
    opacity: 0.22,
    color: STRING,
    code: `for (let i = 0; i < 10; i++) {}`,
  },
  {
    x: 1712,
    y: 350,
    size: 13,
    angle: 5.1,
    opacity: 0.2,
    color: FUNCTION,
    code: `void jump() { velocity.y = 5; }`,
  },
  {
    x: 877,
    y: 339,
    size: 14,
    angle: -1.1,
    opacity: 0.21,
    color: STRING,
    code: `git commit -m "Build a castle"`,
  },
  {
    x: 826,
    y: 1083,
    size: 14,
    angle: -0.3,
    opacity: 0.22,
    color: FUNCTION,
    code: `std::sort(v.begin(), v.end());`,
  },
  {
    x: 1724,
    y: 516,
    size: 14,
    angle: 1.5,
    opacity: 0.23,
    color: STRING,
    code: `d = {"stone": 64, "wood": 12}`,
  },
  {
    x: 1730,
    y: 454,
    size: 14,
    angle: 0.9,
    opacity: 0.35,
    color: NUMBER,
    code: `const sum = (a, b) => a + b;`,
  },
  {
    x: 939,
    y: 193,
    size: 15,
    angle: 0.3,
    opacity: 0.34,
    color: FUNCTION,
    code: `SELECT COUNT(*) FROM blocks;`,
  },
  { x: 498, y: 451, size: 19, angle: -1.5, opacity: 0.39, color: STRING, code: `System.out.println(level);` },
  {
    x: 424,
    y: 616,
    size: 16,
    angle: 0.5,
    opacity: 0.36,
    color: NUMBER,
    code: `10 PRINT "HI"
20 GOTO 10`,
  },
  { x: 265, y: 906, size: 13, angle: -0.3, opacity: 0.36, color: FUNCTION, code: `const [a, b] = [b0, a0];` },
  { x: -24, y: 378, size: 17, angle: 1.8, opacity: 0.28, color: STRING, code: `sudo apt install python3` },
  { x: 364, y: 30, size: 15, angle: 4.0, opacity: 0.22, color: NUMBER, code: `elif choice == "house":` },
  { x: 354, y: 231, size: 13, angle: 1.4, opacity: 0.27, color: KEYWORD, code: `print("Hello, world!")` },
  { x: 375, y: 680, size: 14, angle: 1.6, opacity: 0.33, color: KEYWORD, code: `#define MAX_PLAYERS 20` },
  { x: 324, y: 143, size: 14, angle: -0.5, opacity: 0.27, color: STRING, code: `printf("%d\\n", score);` },
  { x: 1738, y: 564, size: 17, angle: 2.0, opacity: 0.21, color: KEYWORD, code: `assert len(stack) == 0` },
  { x: 1786, y: 172, size: 12, angle: 2.7, opacity: 0.4, color: STRING, code: `println!("{}", score);` },
  { x: 15, y: 777, size: 12, angle: 5.2, opacity: 0.38, color: KEYWORD, code: `name = input("Name? ")` },
  { x: 1784, y: 412, size: 13, angle: 1.8, opacity: 0.36, color: FUNCTION, code: `from math import sqrt` },
  { x: 1173, y: 703, size: 11, angle: -2.2, opacity: 0.33, color: STRING, code: `return left + right;` },
  { x: 1257, y: 988, size: 12, angle: -0.0, opacity: 0.23, color: KEYWORD, code: `let mut health = 20;` },
  { x: 1590, y: 643, size: 11, angle: 5.2, opacity: 0.41, color: STRING, code: `words = text.split()` },
  { x: 311, y: 867, size: 13, angle: 0.2, opacity: 0.21, color: STRING, code: `git push origin main` },
  { x: 375, y: 193, size: 11, angle: -4.1, opacity: 0.28, color: NUMBER, code: `fmt.Println("Done")` },
  { x: 9, y: 718, size: 15, angle: 1.1, opacity: 0.28, color: NUMBER, code: `int* ptr = &value;` },
  { x: 1297, y: 839, size: 9, angle: 1.8, opacity: 0.3, color: NUMBER, code: `queue.append(node)` },
  { x: 1122, y: 991, size: 10, angle: 0.2, opacity: 0.38, color: STRING, code: `01001000 01101001` },
  { x: 645, y: 537, size: 11, angle: -2.8, opacity: 0.3, color: FUNCTION, code: `visited.add(cell)` },
  { x: 634, y: 752, size: 10, angle: 3.1, opacity: 0.35, color: NUMBER, code: `x = (a + b) // 2` },
  { x: 1087, y: 602, size: 13, angle: -5.0, opacity: 0.36, color: FUNCTION, code: `lambda x: x * 2` },
  { x: 306, y: 992, size: 12, angle: -1.1, opacity: 0.33, color: FUNCTION, code: `let total = 0;` },
  { x: 1293, y: 879, size: 11, angle: -0.7, opacity: 0.37, color: FUNCTION, code: `import random` },
  { x: 635, y: 821, size: 13, angle: 0.7, opacity: 0.31, color: STRING, code: `npm run build` },
  { x: 1285, y: 773, size: 15, angle: 2.3, opacity: 0.35, color: KEYWORD, code: `"use strict";` },
  { x: 303, y: 1054, size: 11, angle: 0.4, opacity: 0.32, color: KEYWORD, code: `p && !q || r` },
  { x: 1300, y: 936, size: 13, angle: -4.3, opacity: 0.39, color: STRING, code: `return true;` },
  { x: 1542, y: 98, size: 14, angle: -4.6, opacity: 0.24, color: KEYWORD, code: `stack.pop()` },
  { x: 333, y: 948, size: 11, angle: 1.9, opacity: 0.41, color: FUNCTION, code: `max(scores)` },
  { x: 1847, y: 1075, size: 13, angle: 6.0, opacity: 0.25, color: KEYWORD, code: `O(n log n)` },
  { x: 1540, y: 140, size: 14, angle: -1.0, opacity: 0.33, color: NUMBER, code: `cin >> n;` },
  { x: 1203, y: 111, size: 14, angle: 0.8, opacity: 0.25, color: STRING, code: `x = x ^ y` },
  { x: 1328, y: 713, size: 14, angle: 2.5, opacity: 0.31, color: FUNCTION, code: `0xFF00AA` },
  { x: 1211, y: 183, size: 15, angle: -1.9, opacity: 0.35, color: FUNCTION, code: `i += 1` },
];

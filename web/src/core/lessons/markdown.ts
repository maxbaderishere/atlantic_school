// Markdown of a lesson: hint blocks and image paths.

// Alt text may hold one level of brackets: `![a [b]](x.png)`.
const ALT = String.raw`\[(?:[^\[\]]|\[[^\[\]]*\])*\]`;
const IMAGE = new RegExp(String.raw`(!${ALT}\(\s*)([^\s)"]+)((?:\s+"[^"]*")?\s*\))`, "g");
const CODE_OR_ESCAPE = /(`{3,}|~{3,})[\s\S]*?(?:\1|$)|(`+)(?:(?!\n[ \t]*\n)[\s\S])*?\2(?!`)|\\[\s\S]/g;

/**
 * Splits a task text into the text itself and its hints.
 * A line `:::hint` opens a hint, a line `:::` closes it.
 * @throws Error with the line number when the blocks are broken.
 */
export function splitHints(markdown: string): { body: string; hints: string[] } {
  const body: string[] = [];
  const hints: string[] = [];
  let current: string[] | null = null;
  let openedAt = 0;
  const lines = markdown.split(/\r?\n/);
  lines.forEach((line, index) => {
    const number = index + 1;
    const mark = line.trim();
    if (mark === ":::hint") {
      if (current !== null) throw new Error(`line ${number}: ":::hint" inside a hint`);
      current = [];
      openedAt = number;
    } else if (mark === ":::") {
      if (current === null) throw new Error(`line ${number}: ":::" without an open hint`);
      const text = current.join("\n").trim();
      if (text === "") throw new Error(`line ${openedAt}: empty hint`);
      hints.push(text);
      current = null;
    } else if (mark.startsWith(":::")) {
      throw new Error(`line ${number}: unknown block "${mark}"`);
    } else if (current !== null) {
      current.push(line);
    } else {
      body.push(line);
    }
  });
  if (current !== null) throw new Error(`line ${openedAt}: hint is not closed`);
  return { body: body.join("\n").trim(), hints };
}

/**
 * Checks that every image is written as `![alt](path)`: reference images
 * (`![a][t]`, `![a][]`, `![a]`) and paths in angle brackets would skip path checks.
 * @throws Error when an image is written another way.
 */
export function assertPlainImages(markdown: string): void {
  const masked = maskCode(markdown);
  const reference = new RegExp(`!${ALT}(?!\\()`).exec(masked);
  if (reference !== null) {
    throw new Error(`image "${reference[0]}" is a reference: write images as ![alt](images/<file>)`);
  }
  const angle = new RegExp(`!${ALT}\\(\\s*<`).exec(masked);
  if (angle !== null) {
    throw new Error(`image path in <...> is not allowed: write images as ![alt](images/<file>)`);
  }
}

/** Paths of all images `![alt](path)` and `![alt](path "title")`, in order; code and escapes are skipped. */
export function imagePaths(markdown: string): string[] {
  return Array.from(maskCode(markdown).matchAll(IMAGE), (match) =>
    markdown.slice(
      match.index + (match[1] ?? "").length,
      match.index + (match[1] ?? "").length + (match[2] ?? "").length,
    ),
  );
}

/**
 * Replaces the path of every image with its URL; code and escapes are skipped.
 * @throws Error when a path has no URL.
 */
export function resolveImages(markdown: string, urls: Readonly<Record<string, string>>): string {
  let result = "";
  let last = 0;
  for (const match of maskCode(markdown).matchAll(IMAGE)) {
    const head = match[1] ?? "";
    const pathStart = match.index + head.length;
    const path = markdown.slice(pathStart, pathStart + (match[2] ?? "").length);
    const url = urls[path];
    if (url === undefined) throw new Error(`image "${path}" is not found`);
    result += markdown.slice(last, pathStart) + url;
    last = pathStart + path.length;
  }
  return result + markdown.slice(last);
}

/**
 * Blanks code (fenced and inline) and turns backslash escapes into "_" (an escaped character
 * stays part of an image path but is no markup), keeping every offset and newline.
 */
function maskCode(markdown: string): string {
  return markdown.replace(CODE_OR_ESCAPE, (part) =>
    part.replace(/[^\n]/g, part.startsWith("\\") ? "_" : " "),
  );
}

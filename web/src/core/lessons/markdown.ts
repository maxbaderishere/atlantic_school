// Markdown of a lesson: hint blocks and image paths.

const IMAGE = /(!\[[^\]]*\]\(\s*)([^\s)"]+)((?:\s+"[^"]*")?\s*\))/g;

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
  const reference = /!\[[^\]]*\](?!\()/.exec(markdown);
  if (reference !== null) {
    throw new Error(`image "${reference[0]}" is a reference: write images as ![alt](images/<file>)`);
  }
  const angle = /!\[[^\]]*\]\(\s*</.exec(markdown);
  if (angle !== null) {
    throw new Error(`image path in <...> is not allowed: write images as ![alt](images/<file>)`);
  }
}

/** Paths of all images `![alt](path)` and `![alt](path "title")`, in order. */
export function imagePaths(markdown: string): string[] {
  return Array.from(markdown.matchAll(IMAGE), (match) => match[2] ?? "");
}

/**
 * Replaces the path of every image with its URL.
 * @throws Error when a path has no URL.
 */
export function resolveImages(markdown: string, urls: Readonly<Record<string, string>>): string {
  return markdown.replace(IMAGE, (_all, head: string, path: string, tail: string) => {
    const url = urls[path];
    if (url === undefined) throw new Error(`image "${path}" is not found`);
    return `${head}${url}${tail}`;
  });
}

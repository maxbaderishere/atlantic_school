import fs from "node:fs";

/**
 * Reads a snapshot file written by the old `node:test` runner.
 *
 * @param file Path to the `.snapshot` file.
 * @returns Snapshot text by snapshot name.
 */
export function readOldSnapshots(file: string): Map<string, string> {
  const source = fs.readFileSync(file, "utf-8").replace(/\r\n/g, "\n");
  const unescape = (text: string): string =>
    text
      .replace(/\\\\/g, "\\")
      .replace(/\\`/g, "`")
      .replace(/\\\$\{/g, "${");
  const snapshots = new Map<string, string>();
  for (const match of source.matchAll(/^exports\[`(.+?)`\] = `([\s\S]*?)`;$/gm)) {
    snapshots.set(unescape(match[1]!), unescape(match[2]!));
  }
  return snapshots;
}

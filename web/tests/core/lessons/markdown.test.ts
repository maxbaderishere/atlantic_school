import { describe, expect, it } from "vitest";

import {
  assertPlainImages,
  imagePaths,
  resolveImages,
  splitHints,
} from "../../../src/core/lessons/markdown.ts";

describe("splitHints", () => {
  it("takes two hints out of the text", () => {
    const result = splitHints(
      "Build a tower.\n:::hint\nUse a loop.\n:::\nThen jump.\n  :::hint  \nLook up.\n:::\n",
    );
    expect(result.body).toBe("Build a tower.\nThen jump.");
    expect(result.hints).toEqual(["Use a loop.", "Look up."]);
  });

  it("keeps a text without hints", () => {
    expect(splitHints("  Just text.\n")).toEqual({ body: "Just text.", hints: [] });
  });

  it("rejects a hint inside a hint", () => {
    expect(() => splitHints("a\n:::hint\n:::hint\n:::")).toThrow(/line 3.*inside a hint/);
  });

  it("rejects a closing line without an opening one", () => {
    expect(() => splitHints("a\n:::")).toThrow(/line 2.*without an open hint/);
  });

  it("rejects a hint that is not closed", () => {
    expect(() => splitHints("a\n:::hint\ntext")).toThrow(/line 2.*not closed/);
  });

  it("rejects an empty hint", () => {
    expect(() => splitHints(":::hint\n  \n:::")).toThrow(/line 1.*empty hint/);
  });

  it("rejects an unknown block", () => {
    expect(() => splitHints("a\n:::tip")).toThrow(/line 2.*unknown block ":::tip"/);
  });
});

describe("images", () => {
  const text = 'One ![a](images/one.png) and ![b](images/two.png "Two") end.';

  it("lists the paths in order", () => {
    expect(imagePaths(text)).toEqual(["images/one.png", "images/two.png"]);
  });

  it("replaces the paths with URLs", () => {
    const urls = { "images/one.png": "/a/1.png", "images/two.png": "/a/2.png" };
    expect(resolveImages(text, urls)).toBe('One ![a](/a/1.png) and ![b](/a/2.png "Two") end.');
  });

  it("accepts plain images and ordinary links", () => {
    expect(() => assertPlainImages(`${text} [site](https://example.com)`)).not.toThrow();
  });

  it.each(["![a][t]", "![a][]", "![a]", "![a](<images/one.png>)"])("rejects %s", (source) => {
    expect(() => assertPlainImages(source)).toThrow(/write images as !\[alt\]\(images\/<file>\)/);
  });

  it.each(["Use `![a]` here", "```md\n![a][t]\n```", "~~~\n![a](<x.png>)\n~~~", "Write \\![a] to show it"])(
    "skips code and escapes in %j",
    (source) => {
      expect(() => assertPlainImages(source)).not.toThrow();
      expect(imagePaths(source)).toEqual([]);
      expect(resolveImages(source, {})).toBe(source);
    },
  );

  it("still finds an image next to code", () => {
    const source = "`![a]` ![b](images/one.png)\n```\n![c](images/none.png)\n```";
    expect(imagePaths(source)).toEqual(["images/one.png"]);
    expect(resolveImages(source, { "images/one.png": "/1.png" })).toBe(
      "`![a]` ![b](/1.png)\n```\n![c](images/none.png)\n```",
    );
  });

  it("treats brackets inside the alt as an ordinary image", () => {
    const source = "![a [b]](images/one.png)";
    expect(() => assertPlainImages(source)).not.toThrow();
    expect(imagePaths(source)).toEqual(["images/one.png"]);
    expect(resolveImages(source, { "images/one.png": "/1.png" })).toBe("![a [b]](/1.png)");
  });

  it("does not let a lone backtick hide images of later paragraphs", () => {
    const source = "Press the ` key.\n\n![pic](images/a.png)\n\nThen run `x`.";
    expect(imagePaths(source)).toEqual(["images/a.png"]);
    expect(() => assertPlainImages(`${source}\n\n![x][ref]`)).toThrow(/reference/);
  });

  it("keeps an escape inside an image path", () => {
    const path = String.raw`images/x\_y.png`;
    const source = `![a](${path})`;
    expect(imagePaths(source)).toEqual([path]);
    expect(resolveImages(source, { [path]: "/1.png" })).toBe("![a](/1.png)");
  });

  it("fails on a path without a URL", () => {
    expect(() => resolveImages(text, { "images/one.png": "/a/1.png" })).toThrow(/images\/two\.png/);
  });
});

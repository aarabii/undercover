import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";

// Keeps the website inside the design system described in docs/design-system.md. Every list of
// allowed names is read from tokens.css, so a new token is allowed as soon as it exists.

const SRC = `${import.meta.dir}/../../apps/web/src`;
const tokens = readFileSync(`${SRC}/styles/tokens.css`, "utf8");

/** The names in one group of tokens: named("shadow") is brutal, brutal-sm and so on. */
const named = (group: string) => [
  ...new Set([...tokens.matchAll(new RegExp(`^\\s+--${group}-([a-z0-9]+(?:-[a-z0-9]+)*):`, "gm"))].map((match) => match[1])),
];

const SPACE = "[pm][xytrblse]?|gap(?:-[xy])?|space-[xy]|scroll-[pm][xytrbl]?";
const SIZE = "size|basis|(?:min-|max-)?[wh]|top|right|bottom|left|inset(?:-[xy])?";
const WIDTHS = ["0", ...named("border-width")];

/** What may follow each prefix. Anything else with that prefix is outside the system. */
const ALLOWED: [prefix: string, names: string[]][] = [
  ["bg", [...named("color"), "transparent", "none"]],
  ["text", [...named("color"), ...named("text"), "left", "center", "right", "balance"]],
  ["border(?!-[xytrbl]-)", [...named("color"), ...WIDTHS, "dashed", "transparent"]],
  ["border-[xytrbl]", WIDTHS],
  ["(?:fill|stroke|outline|ring|decoration|accent|caret)", [...named("color"), "none"]],
  ["shadow", [...named("shadow"), "none"]],
  ["(?:inset-shadow|drop-shadow|text-shadow)", []],
  ["rounded(?:-(?:[trblse]|[tb][lr]|[se][se]))?", [...named("radius"), "full", "none"]],
  ["(?:backdrop-)?blur", [...named("blur"), "none"]],
  ["z", named("z-index")],
  ["tracking", named("tracking")],
  ["font", [...named("font"), "normal", "bold", "black"]],
  ["duration", []],
];

const START = String.raw`(?<![\w./-])-?`;
const allowLists = ALLOWED.map(([prefix, names]) => ({
  pattern: new RegExp(`${START}${prefix}-([a-z0-9]+(?:-[a-z0-9]+)*)(?![\\w-]*[:=(])`, "g"),
  isFine: (name: string) => names.includes(name),
}));
const onGrid = (step: string) => step === "1" || (/^\d+$/.test(step) && Number(step) % 2 === 0);

/** Everything in one line of code that is outside the system. */
function violations(line: string): string[] {
  const found: string[] = [];
  const check = (pattern: RegExp, isFine: (name: string) => boolean = () => false) => {
    for (const match of line.matchAll(pattern)) if (!isFine(match[1])) found.push(match[0]);
  };
  for (const { pattern, isFine } of allowLists) check(pattern, isFine);
  // Whole steps of 8 px, or the one of 4 px
  check(new RegExp(`${START}(?:${SPACE}|${SIZE})-(\\d+(?:\\.\\d+)?|px)(?![\\w/%-])`, "g"), onGrid);
  // A bare length in brackets belongs in tokens.css. Sums of several, and shares of the screen, may stay.
  check(/[\w-]+-\[(?:length:)?-?[\d.]+(?:px|rem|em|pt)?\]/g);
  check(/(?<![\w-])(?:bg|text|border|fill|stroke|shadow|outline|ring)-\[(?!&)[^\]]+\]/g);
  // Colours and sizes written out by hand
  check(/#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b(?=["'`\s;,)])/gi);
  check(/\b(?:rgba?|hsla?|oklch)\(/g);
  check(/\b(?:color|background|backgroundColor|fontSize|font-size):\s*["']?(?:[a-z]+["']|[\d.])/g);
  return found;
}

const files = [...new Glob("**/*.{tsx,ts,astro}").scanSync(SRC), "styles/global.css"]
  // Not styling: avatar pictures, the release notes and the list of class names for tailwind-merge
  .filter((file) => !["lib/avatar.ts", "lib/patchNotes.ts", "lib/utils.ts"].includes(file));

describe("design system", () => {
  test("the whole website stays inside it", () => {
    const found = files.flatMap((file) =>
      readFileSync(`${SRC}/${file}`, "utf8")
        .split("\n")
        // The browser's own bar takes its colour from a meta tag, which cannot read a variable
        .flatMap((line, index) => (line.includes("theme-color") ? [] : violations(line).map((name) => `${file}:${index + 1} ${name}`)))
    );
    expect(found).toEqual([]);
  });

  test("there are four text sizes and three colour families", () => {
    expect(named("text")).toEqual(["caption", "body", "title", "display"]);
    const extras = ["paper", "line", "ink", "ink-muted", "danger", "on-danger", "scrim"];
    const families = named("color").filter((name) => !extras.includes(name)).map((name) => name.split("-")[0]);
    expect([...new Set(families)].sort()).toEqual(["amber", "canvas", "sky"]);
  });

  test("the checks above catch what they are for", () => {
    const outside = [
      "bg-amber-500", "text-sky-700", "bg-red-500!", "hover:bg-lime-base", "text-white", "bg-[rgb(255,0,0)]", "text-[red]",
      "text-sm", "sm:text-2xl", "text-[13px]", "text-[clamp(1rem,2vw,2rem)]", "font-medium", "font-semibold",
      "p-3", "gap-1.5", "ps-3", "me-5", "basis-3", "-mt-5", "size-[13px]", "top-[3px]", "px-[10px]",
      "shadow-lg", "drop-shadow-lg", "rounded-md", "rounded-t-lg", "backdrop-blur-sm", "z-10", "z-50",
      "border-3", "border-b-2", "border-[5px]", "tracking-widest", "duration-300",
      'style={{ color: "red" }}', 'style={{ fontSize: "13px" }}', "#ff0000;",
    ];
    expect(outside.filter((sample) => violations(` ${sample} `).length === 0)).toEqual([]);

    const inside =
      "bg-amber-base hover:bg-danger/80 text-title text-ink-muted text-center border-b-thin border-dashed p-4 gap-1 -mx-4 w-full w-[calc(100%-2rem)] max-h-[90dvh] rounded-b-none max-lg:z-bar shadow-brutal-sm font-bold max-2xs:px-2";
    expect(violations(inside)).toEqual([]);
  });
});

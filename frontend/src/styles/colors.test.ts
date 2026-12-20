import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Every color lives in tokens.css, so both modes are defined in one place.
const SRC = join(import.meta.dirname, "..");
const sources: Record<string, string> = Object.fromEntries(
  readdirSync(SRC, { recursive: true, encoding: "utf8" })
    // Forward slashes on every system: readdirSync gives backslashes on Windows.
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.(ts|tsx|css)$/.test(file))
    .filter((file) => !/\.test\.tsx?$/.test(file) && !file.startsWith("test/"))
    .map((file) => [file, readFileSync(join(SRC, file), "utf8")]),
);

const NAMED =
  "aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen";

const COLOR_PATTERNS: [string, RegExp][] = [
  // A hex color, also when URL-encoded (%23) inside a data URL.
  ["hex", /(#|%23)([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])/i],
  ["function", /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i],
];
// In CSS, a named color as a whole value word. In TypeScript, a string that is only a color name.
const NAMED_IN_CSS = new RegExp(`:[^;{}]*(?<![\\w-])(${NAMED})(?![\\w-])`, "i");
const NAMED_IN_TS = new RegExp(`["'\`](${NAMED})["'\`]`, "i");

/** The text without comments, keeping line breaks so line numbers stay right. */
function withoutComments(text: string): string {
  return (
    text
      .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ""))
      // A line comment, but not the // in a URL such as http://
      .replace(/(?<!:)\/\/.*$/gm, "")
  );
}

function findColors(file: string, text: string): string[] {
  const found: string[] = [];
  withoutComments(text)
    .split("\n")
    .forEach((code, i) => {
      const named = file.endsWith(".css") ? NAMED_IN_CSS : NAMED_IN_TS;
      for (const [, pattern] of [...COLOR_PATTERNS, ["named", named] as const]) {
        const match = code.match(pattern);
        if (match) found.push(`${file}:${i + 1}: ${match[0]}`);
      }
    });
  return found;
}

it("reads the source files", () => {
  const files = Object.keys(sources);
  expect(files).toContain("App.tsx");
  expect(files).toContain("components/ui/ui.module.css");
  expect(files).toContain("styles/tokens.css");
  expect(files).not.toContain("styles/colors.test.ts");
});

it("finds a color written in any form", () => {
  expect(findColors("a.css", "a { color: #fff; }")).toHaveLength(1);
  expect(findColors("a.css", "a { background: url('x%234c727e'); }")).toHaveLength(1);
  expect(findColors("a.css", "a { color: rgba(0, 0, 0, 0.1); }")).toHaveLength(1);
  expect(findColors("a.css", "a { border: 1px solid white; }")).toHaveLength(1);
  expect(findColors("a.tsx", 'const c = "#06D6A0";')).toHaveLength(1);
  expect(findColors("a.tsx", 'fill="white"')).toHaveLength(1);
  expect(findColors("a.css", "a { white-space: nowrap; color: var(--ink); }")).toEqual([]);
  expect(findColors("a.tsx", "<div id='root' />")).toEqual([]);
  expect(findColors("a.css", 'a { background: url("http://x"); color: #fff; }')).toHaveLength(1);
  expect(findColors("a.css", "/* a\n#fff\n*/ a { color: var(--ink); }")).toEqual([]);
  expect(findColors("a.css", "/*\n*/\na { color: #fff; }")).toEqual(["a.css:3: #fff"]);
  expect(findColors("a.tsx", 'const c = 1; // "#fff"')).toEqual([]);
});

it("has no color values outside tokens.css", () => {
  const found = Object.entries(sources)
    .filter(([file]) => file !== "styles/tokens.css")
    .flatMap(([file, text]) => findColors(file, text));
  expect(found).toEqual([]);
});

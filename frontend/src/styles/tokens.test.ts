import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(import.meta.dirname, "tokens.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`);
  const body = css.slice(start, css.indexOf("\n}", start)).replace(/\/\*[\s\S]*?\*\//g, "");
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

const light = block(":root");
const dark = { ...light, ...block('[data-theme="dark"]') };

/** A token's value in a mode, following var() references. */
function value(mode: Record<string, string>, name: string): string {
  const raw = mode[name];
  if (raw === undefined) throw new Error(`No token ${name}`);
  const ref = raw.match(/^var\((--[\w-]+)\)$/);
  return ref ? value(mode, ref[1]) : raw.toLowerCase();
}

function luminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/../g)!
    .map((c) => parseInt(c, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Every token used for text on panels. --ink-faint is left out: it's only for placeholders. */
const TEXT = [
  "--ink",
  "--ink-soft",
  "--sea-ink",
  "--marigold-ink",
  "--coral-ink",
  "--cerulean-ink",
  "--raspberry-ink",
  "--swatch-midnight-ink",
];
const HUES = ["--sea", "--marigold", "--coral", "--cerulean", "--raspberry", "--swatch-midnight"];

function failures(mode: Record<string, string>, pairs: [string, string][]): string[] {
  return pairs
    .map(([text, surface]) => [text, surface, contrast(value(mode, text), value(mode, surface))])
    .filter(([, , ratio]) => (ratio as number) < 4.5)
    .map(([text, surface, ratio]) => `${text} on ${surface}: ${(ratio as number).toFixed(2)}:1`);
}

it("defines every dark token in light mode too, so there are no dark-only names", () => {
  const darkOnly = Object.keys(block('[data-theme="dark"]')).filter((name) => !(name in light));
  expect(darkOnly).toEqual([]);
});

it("keeps text at 4.5:1 on white in light mode", () => {
  expect(
    failures(
      light,
      TEXT.map((t) => [t, "--panel"]),
    ),
  ).toEqual([]);
  expect(value(light, "--panel")).toBe("#ffffff");
});

it("keeps text at 4.5:1 on the page, on black and on the raised surface in dark mode", () => {
  const surfaces = ["--page", "--panel", "--raised"];
  expect(
    failures(
      dark,
      TEXT.flatMap((t) => surfaces.map((s): [string, string] => [t, s])),
    ),
  ).toEqual([]);
  expect(surfaces.map((s) => value(dark, s))).toEqual(["#04232e", "#000000", "#0b2b36"]);
});

it("keeps faint text in dark mode at least as clear as in light mode (spec, Colors)", () => {
  const lightRatio = contrast(value(light, "--ink-faint"), value(light, "--panel"));
  const darkRatios = ["--page", "--panel", "--raised"].map((s) =>
    contrast(value(dark, "--ink-faint"), value(dark, s)),
  );
  expect(Math.min(...darkRatios)).toBeGreaterThanOrEqual(lightRatio);
});

it("keeps badge text at 4.5:1 on its tint in both modes", () => {
  const pairs = HUES.map((h): [string, string] => [`${h}-ink`, `${h}-pale`]);
  expect(failures(light, pairs)).toEqual([]);
  expect(failures(dark, pairs)).toEqual([]);
});

it("keeps Midnight text at 4.5:1 on the Sea Mist Negotiation header in dark mode", () => {
  expect(value(dark, "--swatch-midnight")).toBe("#cdd8db");
  expect(value(dark, "--on-swatch-midnight")).toBe("#073b4c");
  expect(failures(dark, [["--on-swatch-midnight", "--swatch-midnight"]])).toEqual([]);
});

it("keeps the light values of the spec's Colors table, so light mode looks as before", () => {
  const spec: Record<string, string> = {
    "--page": "#f0f4f5",
    "--panel": "#ffffff",
    "--raised": "#ffffff",
    "--card": "#f6f9f9",
    "--card-dragging": "#ffffff",
    "--sea": "#06d6a0",
    "--marigold": "#ffc145",
    "--coral": "#f78c6b",
    "--cerulean": "#118ab2",
    "--raspberry": "#ef476f",
    "--swatch-midnight": "#073b4c",
    "--mark": "#073b4c",
    "--mark-tick": "#06d6a0",
    "--sea-pale": "#e0f8f1",
    "--ink": "#073b4c",
    "--ink-soft": "#4c727e",
    "--on-bright": "#073b4c",
    "--on-strong": "#ffffff",
    "--sea-ink": "#057a5b",
    "--marigold-ink": "#8a5a00",
    "--coral-ink": "#b4482a",
    "--cerulean-ink": "#0e7194",
    "--raspberry-ink": "#c42850",
  };
  expect(Object.fromEntries(Object.keys(spec).map((n) => [n, value(light, n)]))).toEqual(spec);
});

it("uses the dark values of the spec's Colors table", () => {
  const spec: Record<string, string> = {
    "--page": "#04232e",
    "--panel": "#000000",
    "--raised": "#0b2b36",
    "--card": "#0b2b36",
    "--card-dragging": "#252727",
    "--sea": "#06d6a0",
    "--marigold": "#ffc145",
    "--coral": "#f78c6b",
    "--cerulean": "#118ab2",
    "--raspberry": "#ef476f",
    "--swatch-midnight": "#cdd8db",
    "--mark": "#cdd8db",
    "--mark-tick": "#057a5b",
    "--ink": "#cdd8db",
    "--ink-soft": "#8fa9b1",
    "--on-bright": "#073b4c",
    "--on-strong": "#ffffff",
    "--sea-ink": "#3de3b6",
    "--marigold-ink": "#ffd27a",
    "--coral-ink": "#faa58a",
    "--cerulean-ink": "#5cc0e3",
    "--raspberry-ink": "#f57d9a",
    "--sea-pale": "#01271d",
    "--marigold-pale": "#2e230c",
    "--coral-pale": "#2c1913",
    "--cerulean-pale": "#031920",
    "--raspberry-pale": "#2b0d14",
    "--swatch-midnight-pale": "#252727",
  };
  expect(Object.fromEntries(Object.keys(spec).map((n) => [n, value(dark, n)]))).toEqual(spec);
});

it("turns off the panel shadow in dark mode with a value that still works in a list", () => {
  expect(value(dark, "--shadow-panel")).not.toBe("none");
  expect(value(dark, "--shadow-panel")).toContain("transparent");
});

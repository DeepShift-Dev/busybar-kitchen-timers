// Text widths from busy-lib's own font maps, for the tests: what fits where on the displays.
import { readFileSync } from "node:fs";

type Font = "small" | "normal" | "bold" | "tiny";

const cache = new Map<Font, Map<string, number>>();

function advances(font: Font): Map<string, number> {
  const known = cache.get(font);
  if (known !== undefined) return known;
  const url = new URL(`../node_modules/@busy-app/busy-lib/dist/Utils/font/maps/${font}.json`, import.meta.url);
  const raw = JSON.parse(readFileSync(url, "utf8")).fonts[font] as { runs: number[]; firstCode: number; fallback: number[] };
  const table = new Map<string, number>();
  let prev = raw.firstCode;
  const runs: [number, number, number][] = [];
  for (let i = 0; i < raw.runs.length; i += 5) {
    const first = prev + raw.runs[i];
    const last = first + raw.runs[i + 1];
    runs.push([first, last, raw.runs[i + 2]]);
    prev = last;
  }
  for (let code = 32; code < 127; code += 1) {
    const run = runs.find(([a, b]) => a <= code && code <= b);
    table.set(String.fromCharCode(code), run === undefined ? raw.fallback[0] : run[2]);
  }
  cache.set(font, table);
  return table;
}

function width(font: Font, text: string): number {
  const table = advances(font);
  let sum = 0;
  for (const letter of text) sum += table.get(letter) ?? 0;
  return text === "" ? 0 : sum - 1;
}

export const smallWidth = (text: string): number => width("small", text);
export const boldWidth = (text: string): number => width("bold", text);
export const normalWidth = (text: string): number => width("normal", text);

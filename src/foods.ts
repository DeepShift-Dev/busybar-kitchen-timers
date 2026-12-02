// The foods a timer can be: the app's own, and the names typed in the BUSY Bar's web page. Pure, so it can be tested
// away from the bar.
import type { Picture } from "./art.ts";
import { MINUTE } from "./time.ts";

export interface Food {
  readonly name: string;
  readonly picture: Picture;
  /** The time a timer takes when this food is chosen, in seconds. */
  readonly seconds: number;
}

/** The catch-all at the end of the list, for anything else: a clock, and the time a typed name gets. */
export const OTHER = "Other";

/** The app's own foods, A to Z, and Other last. */
export const PRESETS: readonly Food[] = [
  { name: "Baked potato", picture: "potatoes", seconds: 60 * MINUTE },
  { name: "Bread", picture: "bread", seconds: 35 * MINUTE },
  { name: "Chicken", picture: "roast", seconds: 25 * MINUTE },
  { name: "Cookies", picture: "cookies", seconds: 11 * MINUTE },
  { name: "Eggs", picture: "eggs", seconds: 7 * MINUTE },
  { name: "Fish", picture: "fish", seconds: 12 * MINUTE },
  { name: "Garlic bread", picture: "bread", seconds: 12 * MINUTE },
  { name: "Oatmeal", picture: "rice", seconds: 5 * MINUTE },
  { name: "Oven", picture: "oven", seconds: 25 * MINUTE },
  { name: "Pasta", picture: "pasta", seconds: 10 * MINUTE },
  { name: "Pizza", picture: "pizza", seconds: 12 * MINUTE },
  { name: "Potatoes", picture: "potatoes", seconds: 20 * MINUTE },
  { name: "Rice", picture: "rice", seconds: 18 * MINUTE },
  { name: "Roast", picture: "roast", seconds: 90 * MINUTE },
  { name: "Sauce", picture: "sauce", seconds: 20 * MINUTE },
  { name: "Soup", picture: "soup", seconds: 20 * MINUTE },
  { name: "Tea", picture: "tea", seconds: 4 * MINUTE },
  { name: "Veg", picture: "veg", seconds: 6 * MINUTE },
  { name: OTHER, picture: "timer", seconds: 10 * MINUTE },
];

/** The four timers of a first launch: one pasta dinner, to show what several timers at once are for. */
export const FIRST_FOODS: readonly string[] = ["Pasta", "Sauce", "Garlic bread", "Veg"];

/** A typed name finds its picture by the first of these that begins one of its words; anything else is a plain timer. */
const KEYWORDS: readonly (readonly [Picture, readonly string[]])[] = [
  ["eggs", ["egg"]],
  // Before the chips, pies and soups a fish can come with.
  ["fish", ["fish", "salmon", "cod", "tuna", "trout", "haddock", "prawn", "shrimp", "seafood"]],
  ["pasta", ["pasta", "spaghetti", "noodle", "macaroni", "penne", "ravioli", "lasagn", "gnocchi"]],
  ["rice", ["rice", "risotto", "quinoa", "couscous", "porridge", "oat"]],
  ["tea", ["tea", "coffee", "brew", "cocoa"]],
  ["pizza", ["pizza", "flatbread"]],
  ["potatoes", ["potato", "chips", "fries", "wedges", "mash"]],
  ["veg", ["veg", "broccoli", "carrot", "peas", "bean", "greens", "corn", "sprout", "spinach", "asparagus"]],
  ["roast", ["roast", "chicken", "turkey", "lamb", "beef", "pork", "ham", "steak", "meat", "ribs", "wing", "sausage"]],
  ["bread", ["bread", "loaf", "dough", "roll", "bun", "bagel", "toast"]],
  ["cookies", ["cookie", "biscuit", "cake", "muffin", "brownie", "scone", "pie", "tart", "crumble"]],
  ["sauce", ["sauce", "gravy", "ragu", "bolognese", "marinara"]],
  ["soup", ["soup", "stew", "curry", "chili", "chilli", "broth", "stock"]],
  ["oven", ["oven", "bake", "casserole", "gratin", "grill"]],
];

/** The longest name kept from the web page, and the most names. */
export const NAME_MAX = 16;
export const NAMES_MAX = 8;
/** A typed name with no minutes gets this time, as Other has. */
const TYPED_SECONDS = 10 * MINUTE;
/** Typed minutes are kept within the timers' own range. */
const TYPED_MINUTES_MAX = 12 * 60;

export function pictureFor(name: string): Picture {
  // Word by word, so that "Steak" is not tea.
  const words = name.toLowerCase().split(/[^a-z]+/);
  for (const [picture, keys] of KEYWORDS) {
    if (keys.some((key) => words.some((word) => word.startsWith(key)))) return picture;
  }
  return "timer";
}

/** Accented letters as the bar's fonts can draw them: "Crème brûlée" is written "Creme brulee". */
const PLAIN: Record<string, string> = {
  a: "àáâãäåā", c: "çč", e: "èéêëē", i: "ìíîïī", n: "ñ", o: "òóôõöøō", u: "ùúûüū", y: "ýÿ", s: "š", z: "ž",
  A: "ÀÁÂÃÄÅĀ", C: "ÇČ", E: "ÈÉÊËĒ", I: "ÌÍÎÏĪ", N: "Ñ", O: "ÒÓÔÕÖØŌ", U: "ÙÚÛÜŪ", Y: "Ý", S: "Š", Z: "Ž",
  ss: "ß", ae: "æ", oe: "œ", AE: "Æ", OE: "Œ",
};
const PLAIN_OF = new Map<string, string>();
for (const plain of Object.keys(PLAIN)) for (const letter of PLAIN[plain]) PLAIN_OF.set(letter, plain);

/** A text in printable ASCII, accents taken off and other letters dropped, its spaces squeezed. */
function printable(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 32 && code < 127) out += text[i];
    else out += PLAIN_OF.get(text[i]) ?? "";
  }
  return out.replace(/\s+/g, " ").trim();
}

/** One entry of the web page's list: "Lasagne 45" is a name and its minutes, "Lasagne" a name alone. */
function parseEntry(entry: string): { name: string; minutes: number | null } | null {
  const clean = printable(entry);
  const match = /^(.*\S)\s+(\d+)\s*(?:m|min|mins|minutes)?$/i.exec(clean);
  const name = (match !== null ? match[1] : clean).slice(0, NAME_MAX).trim();
  if (name === "" || /^\d+$/.test(name)) return null;
  const minutes = match !== null ? Number(match[2]) : null;
  return { name, minutes: minutes !== null && minutes >= 1 ? Math.min(minutes, TYPED_MINUTES_MAX) : null };
}

/** A to Z by name, whatever the case, with Other last. */
function byName(a: Food, b: Food): number {
  if ((a.name === OTHER) !== (b.name === OTHER)) return a.name === OTHER ? 1 : -1;
  const x = a.name.toLowerCase();
  const y = b.name.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * Every food the picker offers, A to Z: the app's own and the names typed in the web page together, and Other last. A
 * typed name that is one of the app's own ("Eggs 6") only changes that food's time.
 */
export function foodList(typed: string): Food[] {
  const presets = PRESETS.map((food) => ({ ...food }));
  const own: Food[] = [];
  const seen = new Set<string>();
  for (const entry of typed.split(",")) {
    const parsed = parseEntry(entry);
    if (parsed === null) continue;
    const key = parsed.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const preset = presets.findIndex((food) => food.name.toLowerCase() === key);
    if (preset >= 0) {
      if (parsed.minutes !== null) presets[preset] = { ...presets[preset], seconds: parsed.minutes * MINUTE };
      continue;
    }
    if (own.length >= NAMES_MAX) continue;
    const seconds = parsed.minutes !== null ? parsed.minutes * MINUTE : TYPED_SECONDS;
    own.push({ name: parsed.name, picture: pictureFor(parsed.name), seconds });
  }
  return [...own, ...presets].sort(byName);
}

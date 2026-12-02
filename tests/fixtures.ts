// The app's own foods by name, for the tests: the list is A to Z, so a place in it says little.
import { PRESETS, type Food } from "../src/foods.ts";

export function food(name: string): Food {
  const found = PRESETS.find((f) => f.name === name);
  if (found === undefined) throw new Error(`no food ${name}`);
  return found;
}

/** Four timers that end at different times: Pasta 10 min, Eggs 7, Rice 18, Tea 4. */
export const FOUR: readonly Food[] = ["Pasta", "Eggs", "Rice", "Tea"].map(food);

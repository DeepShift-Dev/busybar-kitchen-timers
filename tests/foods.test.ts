// The foods, and the names typed in the web page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { NAMES_MAX, OTHER, PRESETS, foodList, pictureFor } from "../src/foods.ts";

test("with nothing typed, the list is the app's own foods, A to Z, with Other last", () => {
  const list = foodList("");
  assert.deepEqual(list, PRESETS);
  const names = list.map((food) => food.name);
  assert.equal(names.at(-1), OTHER);
  assert.deepEqual(names.slice(0, -1), [...names.slice(0, -1)].sort((a, b) => a.localeCompare(b)));
  assert.equal(list.find((food) => food.name === OTHER)?.picture, "timer", "Other is a clock");
});

test("the staples are there, with their pictures and times", () => {
  const list = foodList("");
  const of = (name: string) => list.find((food) => food.name === name);
  assert.deepEqual(of("Chicken"), { name: "Chicken", picture: "roast", seconds: 25 * 60 });
  assert.deepEqual(of("Fish"), { name: "Fish", picture: "fish", seconds: 12 * 60 });
  assert.deepEqual(of("Baked potato"), { name: "Baked potato", picture: "potatoes", seconds: 60 * 60 });
  assert.deepEqual(of("Oatmeal"), { name: "Oatmeal", picture: "rice", seconds: 5 * 60 });
});

test("typed names go into the list A to Z, with their minutes, and find their pictures", () => {
  const list = foodList(" Lasagne 45, Soup 20 min , porridge,Steak 4");
  const of = (name: string) => list.find((food) => food.name === name);
  assert.deepEqual(of("Lasagne"), { name: "Lasagne", picture: "pasta", seconds: 2700 });
  assert.deepEqual(of("porridge"), { name: "porridge", picture: "rice", seconds: 600 });
  assert.deepEqual(of("Steak"), { name: "Steak", picture: "roast", seconds: 240 });
  // Soup is one of the app's own: only its time changes.
  assert.equal(of("Soup")?.seconds, 1200);
  assert.equal(list.length, PRESETS.length + 3);
  const names = list.map((food) => food.name);
  // A to Z whatever the case: porridge between Pizza and Potatoes; Other still last.
  assert.deepEqual(names.slice(names.indexOf("Pizza"), names.indexOf("Potatoes") + 1), ["Pizza", "porridge", "Potatoes"]);
  assert.ok(names.indexOf("Garlic bread") < names.indexOf("Lasagne") && names.indexOf("Lasagne") < names.indexOf("Oatmeal"));
  assert.equal(names.at(-1), OTHER);
});

test("a name of the app's own changes its time and adds nothing", () => {
  const list = foodList("eggs 6");
  assert.equal(list.length, PRESETS.length);
  assert.equal(list.find((food) => food.name === "Eggs")?.seconds, 360);
});

test("odd entries are skipped or trimmed", () => {
  const list = foodList(",, 45, Banana bread for the school fair 50, Café 3, Dumplings 9999");
  const own = list.filter((food) => !PRESETS.some((preset) => preset.name === food.name));
  assert.deepEqual(own.map((food) => [food.name, food.seconds]), [
    ["Banana bread for", 3000],
    ["Cafe", 180],
    ["Dumplings", 720 * 60],
  ]);
});

test("at most eight names of your own, duplicates once", () => {
  const typed = Array.from({ length: 12 }, (_, i) => `Dish${String.fromCharCode(65 + i)}`).join(",") + ",DishA";
  assert.equal(foodList(typed).length, PRESETS.length + NAMES_MAX);
});

test("accents are taken off, as the bar's fonts have none", () => {
  assert.ok(foodList("Cr\u00e8me br\u00fbl\u00e9e 40").some((food) => food.name === "Creme brulee"));
});

test("pictures by keyword, a plain timer otherwise", () => {
  assert.equal(pictureFor("Boiled eggs"), "eggs");
  assert.equal(pictureFor("Chicken curry"), "roast");
  assert.equal(pictureFor("Chocolate cake"), "cookies");
  assert.equal(pictureFor("Tomato sauce"), "sauce");
  assert.equal(pictureFor("Gravy"), "sauce");
  assert.equal(pictureFor("Garlic bread"), "bread");
  assert.equal(pictureFor("Grilled salmon"), "fish");
  // A fish wins over the chips and the pie it comes with.
  assert.equal(pictureFor("Fish and chips"), "fish");
  assert.equal(pictureFor("Fish pie"), "fish");
  assert.equal(pictureFor("Laundry"), "timer");
});

// What the app saves, and what it makes of saved data that is wrong.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { press, readyTimer } from "../src/kitchen.ts";
import { firstTimers, fromRow, loadKitchen, saveKitchen, toRow } from "../src/store.ts";
import { food } from "./fixtures.ts";

/** Storage never fails here: a report would fail the test. */
const fail = (err: unknown): never => {
  throw err;
};

const memory = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
  },
});
beforeEach(() => memory.clear());

const T0 = 1_764_400_000_000;

test("a first launch has a pasta dinner: Pasta, Sauce, Garlic bread and Veg, ready", () => {
  const { timers, focus } = loadKitchen(fail);
  assert.deepEqual(timers.map((t) => [t.food.name, t.food.picture, t.set, t.phase]), [
    ["Pasta", "pasta", 600, "ready"],
    ["Sauce", "sauce", 1200, "ready"],
    ["Garlic bread", "bread", 720, "ready"],
    ["Veg", "veg", 360, "ready"],
  ]);
  assert.equal(focus, 0);
});

test("timers come back as they were saved", () => {
  const running = press(readyTimer(food("Pasta")), T0);
  const paused = press(press(readyTimer(food("Eggs")), T0), T0 + 5000);
  const done = { ...press(readyTimer(food("Tea")), T0), phase: "done" as const, ringing: true };
  const timers = [running, paused, readyTimer({ name: "Lasagne", picture: "pasta", seconds: 2700 }, 3000), done];
  saveKitchen({ timers, focus: 2 }, fail);
  const back = loadKitchen(fail);
  assert.equal(back.focus, 2);
  assert.deepEqual(back.timers.map(toRow), timers.map(toRow));
});

test("a saved timer that does not make sense starts afresh; the others stay", () => {
  const good = toRow(press(readyTimer(food("Pasta")), T0));
  memory.set("kitchen", JSON.stringify({ v: 1, f: 9, t: [good, { ...good, p: "dragon" }, { ...good, s: -5 }, "nonsense"] }));
  const { timers, focus } = loadKitchen(fail);
  assert.equal(timers[0].phase, "running");
  assert.deepEqual(timers.slice(1), firstTimers().slice(1));
  assert.equal(focus, 0);
});

test("unreadable or old saved data gives a first launch's timers", () => {
  // Data that cannot be read is told to main's reporter, once; old data is simply set aside.
  const told: unknown[] = [];
  memory.set("kitchen", "{not json");
  assert.deepEqual(loadKitchen((err) => told.push(err)).timers, firstTimers());
  assert.equal(told.length, 1);
  memory.set("kitchen", JSON.stringify({ v: 99, t: [] }));
  assert.deepEqual(loadKitchen(fail).timers, firstTimers());
});

test("each field is checked", () => {
  const row = toRow(readyTimer(food("Rice")));
  assert.notEqual(fromRow(row), null);
  assert.equal(fromRow({ ...row, n: "" }), null);
  assert.equal(fromRow({ ...row, ph: "x" }), null);
  assert.equal(fromRow({ ...row, s: 13 * 3600 }), null);
  assert.equal(fromRow({ ...row, ph: "r", d: 0 }), null);
  assert.equal(fromRow({ ...row, ph: "p", l: -1 }), null);
});

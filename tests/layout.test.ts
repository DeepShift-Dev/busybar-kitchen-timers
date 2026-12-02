// Every screen of the app, drawn from made-up states: what shows when, and that every text fits its room.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HELP, RIGHT, WIDEST_COUNTDOWN, WORD_X, pickHelp } from "../src/back.ts";
import { PRESETS, foodList } from "../src/foods.ts";
import { compose, nextRedraw, type AppState } from "../src/frame.ts";
import { CARDS } from "../src/hints.ts";
import { RING_FOR_MS, expire, hush, msLeft, press, readyTimer, type Timer } from "../src/kitchen.ts";
import { keepsGoing, markLit, untilMarkChange } from "../src/front.ts";
import { CHUNK, type Element } from "../src/screen.ts";
import { BUTTON_BLUE } from "../src/buttons.ts";
import { AMBER, GREEN_DARK, SOFT } from "../src/elements.ts";
import { boldWidth, normalWidth, smallWidth } from "./fonts.ts";
import { FOUR, food } from "./fixtures.ts";

const T0 = 1_764_400_000_000;
const four = (): Timer[] => FOUR.map((food) => readyTimer(food));

function state(over: Partial<AppState> = {}): AppState {
  return { timers: four(), focus: 0, now: T0, mode: "timers", foods: foodList(""), choice: 0, holdStep: 0, card: null, ring: 0, nudge: false, edge: 0, undo: null, address: null, ...over };
}

const front = (frame: Element[]): Element[] => frame.filter((e) => (e.display ?? "front") === "front");
const byId = (frame: Element[], id: string): Element | undefined => frame.find((e) => e.id === id);
const textOf = (frame: Element[], id: string): string | undefined => {
  const e = byId(frame, id);
  return e?.type === "text" ? e.text : undefined;
};
/** A line drawn in parts (a control's name in its own colour): its words in order, each with its colour. */
const partsOf = (frame: Element[], id: string): [string, string][] =>
  frame
    .filter((e) => e.type === "text" && (e.id === id || e.id.startsWith(`${id}_`)))
    .sort((a, b) => Number(a.x) - Number(b.x))
    .map((e) => (e.type === "text" ? [e.text, String(e.color)] : ["", ""]));

/** A spread of states covering every screen. */
function states(): AppState[] {
  const running = four().map((t, i) => (i % 2 === 0 ? press(t, T0) : t));
  const paused = running.map((t, i) => (i === 0 ? press(t, T0 + 30_000) : t));
  const ended = expire(running, T0 + 3600_000 * 13);
  return [
    state(),
    state({ timers: running }),
    state({ timers: paused }),
    state({ timers: ended.timers, ring: 3 }),
    state({ timers: ended.timers, ring: 2, nudge: true }),
    state({ timers: hush(ended.timers) }),
    state({ timers: hush(ended.timers), now: T0 + 3600_000 * 20 }),
    state({ timers: running, holdStep: 2 }),
    state({ timers: running, mode: "leave" }),
    state({ timers: paused.map((t, i) => (i === 0 ? t : readyTimer(t.food))), mode: "leave" }),
    state({ timers: ended.timers, now: T0 + 3600_000 * 13 + RING_FOR_MS }),
    state({ timers: running, undo: { index: 0, timer: running[0] }, edge: 0 }),
    state({ edge: 1 }),
    state({ mode: "food", choice: 5 }),
    state({ mode: "food", choice: 11, address: "192.168.100.100" }),
    ...CARDS.map((card) => state({ card })),
  ];
}

test("from any screen to any other, what goes leaves in the first request", () => {
  // The screen helper sends what went off the display first in the request that draws the next screen: if it all fits
  // one request, the old screen is gone at once.
  const frames = states().map((s) => compose(s));
  let most = 0;
  for (const from of frames) {
    for (const to of frames) {
      const kept = new Set(to.map((e) => e.id));
      most = Math.max(most, from.filter((e) => !kept.has(e.id)).length);
    }
  }
  assert.ok(most <= CHUNK, `${most} elements go at once`);
});

test("every screen draws both displays, with few enough elements", () => {
  for (const s of states()) {
    const frame = compose(s);
    assert.ok(front(frame).length >= 2, "something on the front");
    assert.ok(frame.length - front(frame).length >= 5, "something on the back");
    assert.ok(frame.length <= 32, `${frame.length} elements`);
    assert.equal(new Set(frame.map((e) => e.id)).size, frame.length, "ids are unique");
  }
});

test("an element id keeps its type on every screen", () => {
  const types = new Map<string, string>();
  for (const s of states()) {
    for (const e of compose(s)) {
      const known = types.get(e.id.replace(/-[01]$/, ""));
      if (known !== undefined) assert.equal(e.type, known, e.id);
      types.set(e.id.replace(/-[01]$/, ""), e.type);
    }
  }
});

test("the alarm names every timer that is done and takes the front", () => {
  const running = four().map((t) => press(t, T0));
  // Tea (4 min) and Eggs (7 min) end; Pasta and Rice still run.
  const ended = expire(running, T0 + 7 * 60_000).timers;
  const frame = compose(state({ timers: ended }));
  assert.equal(textOf(frame, "name"), "Eggs, Tea");
  assert.equal(textOf(frame, "time"), "Done");
  // Nothing counts on the alarm's front but the marks of the timers still running: Pasta's starts blinking first.
  assert.equal(nextRedraw(state({ timers: ended })), untilMarkChange(msLeft(ended[0], T0)));
  const nudged = compose(state({ timers: ended, nudge: true }));
  assert.deepEqual(partsOf(nudged, "name"), [["Press", AMBER], ["Start", BUTTON_BLUE]]);
});

test("the focused timer shows its time, its picture moving only while it runs", () => {
  const running = [press(readyTimer(food("Pasta")), T0), ...four().slice(1)];
  const frame = compose(state({ timers: running, now: T0 + 77_500 }));
  assert.equal(textOf(frame, "time"), "08:43");
  const pic = byId(frame, "pic");
  assert.ok(pic?.type === "animation" && pic.section === "cook");
  const ready = compose(state());
  const still = byId(ready, "pic");
  assert.ok(still?.type === "animation" && still.section === "still");
  assert.equal(textOf(ready, "time"), "10:00");
});

test("the front redraws on the second, and is still when nothing counts there", () => {
  const running = [press(readyTimer(food("Pasta")), T0), ...four().slice(1)];
  assert.equal(nextRedraw(state({ timers: running, now: running[0].due * 1000 - 61_250 })), 250);
  assert.equal(nextRedraw(state()), null);
  // In the chooser only the marks count: Pasta's begins to blink 59 s before its end.
  assert.equal(nextRedraw(state({ timers: running, mode: "food" })), 600_000 - 59_000);
  assert.equal(nextRedraw(state({ timers: running, mode: "leave" })), null, "no marks on the leave card");
});

test("a running timer's mark blinks near its end: steady, then slowly in the last minute, fast in the last ten seconds", () => {
  const lit = (ms: number): boolean => markLit(ms);
  assert.ok(lit(61_000) && lit(60_000), "steady to the last minute");
  // A second lit, a second dark, in step with the digits (59 dark, 58 lit).
  assert.deepEqual([59_000, 58_000, 57_000, 11_000].map(lit), [false, true, false, false]);
  // Half a second each in the last ten seconds.
  assert.deepEqual([10_000, 9_500, 9_000, 600, 400].map(lit), [true, false, true, true, false]);
  // The next change comes exactly when the light does.
  for (let ms = 70_000; ms > 0; ms -= 125) {
    const wait = untilMarkChange(ms);
    assert.ok(wait > 0, `${ms}: waits`);
    if (ms - wait > 0) assert.notEqual(lit(ms - wait), lit(ms - wait + 1), `${ms}: changes after ${wait}`);
  }
  // In the last minute the front redraws for the digits or the mark, whichever is first.
  const running = [press(readyTimer(food("Pasta")), T0), ...four().slice(1)];
  const due = running[0].due * 1000;
  assert.equal(nextRedraw(state({ timers: running, now: due - 9_700 })), 200);
  // The mark is drawn dark green on its off beats, so it never leaves its place.
  const dotsAt = (now: number): string => {
    const e = compose(state({ timers: running, now })).find((x) => x.id === "dots");
    return e?.type === "xpmbitmap" ? String(e.data) : "";
  };
  // 58.5 s left: the digits say 00:59, a dark beat; 57.5 s left (00:58): lit.
  assert.match(dotsAt(due - 58_500), new RegExp(`k c ${GREEN_DARK}`));
  assert.ok(dotsAt(due - 58_500).includes("\nkkkk\nkkkk"), "the focused mark is dark, as wide as ever");
  assert.ok(dotsAt(due - 57_500).includes("\nrrrr\nrrrr"), "then lit again");
});

/** Every help line the app can show. */
const allHelp = (): (readonly string[])[] => [...Object.values(HELP), pickHelp("Potatoes", null), pickHelp("Mmmmmmmmmmmmmmmm", "192.168.100.100")];

test("help lines: capitals, pairs three spaces apart, Start/Pause first, holds after presses, Back always named", () => {
  for (const lines of allHelp()) {
    assert.ok(lines.length >= 1 && lines.length <= 3, lines.join(" / "));
    const all = lines.join("   ");
    assert.equal(all, all.toUpperCase());
    assert.ok(/\bBACK\b|ANY BUTTON/.test(all), `${all}: Back is named`);
    const pairs = all.split("   ").filter((pair) => pair.includes(": "));
    assert.ok(pairs.length >= 1, all);
    const order = pairs.map((pair) => pair.split(": ")[0]);
    const startAt = order.indexOf("START");
    if (startAt >= 0) assert.equal(startAt, 0, `${all}: Start/Pause first`);
    const firstHold = order.findIndex((control) => control.startsWith("HOLD"));
    if (firstHold >= 0) assert.ok(order.slice(firstHold).every((control) => control.startsWith("HOLD") || control === "BACK"), `${all}: holds after presses`);
    for (const text of lines) assert.ok(!/ {4}/.test(text) && !/[^ ] {2}[^ ]/.test(text), `${text}: pairs three spaces apart`);
  }
  for (const phase of ["ready", "running", "paused", "done"] as const) {
    assert.ok(HELP[phase].join(" ").includes("HOLD START: RESET"), `${phase}: hold Start is named`);
    assert.ok(HELP[phase].join(" ").includes("HOLD OK: FOOD"), `${phase}: hold OK is named`);
  }
  assert.ok(HELP.alarm[0].includes("START: STOP") && HELP.alarm[0].includes("BACK: STOP"));
});

test("fixed texts fit their room", () => {
  for (const lines of allHelp()) {
    for (const text of lines) assert.ok(smallWidth(text) <= 146, `${text}: ${smallWidth(text)} px`);
  }
  for (const card of CARDS) {
    assert.ok(smallWidth(card.control) <= 56 && smallWidth(card.does) <= 56, card.control);
  }
  for (const text of ["Back again: leave", "OK: undo", "Pasta keeps timing", "4 timers keep timing", "4 timers are paused", "Pasta is paused", "Pasta reset"]) {
    assert.ok(smallWidth(text) <= 70, text);
  }
  for (const text of ["Choose food", "Hold: reset", "Press Start", "Eggs, Tea", "Time was up", "at 12:58pm"]) assert.ok(smallWidth(text) <= 48, text);
  // Every name of the app's own fits still: small on the front's name line; on the back's list in bold, or else in
  // normal; in the food chooser in bold, or else small.
  for (const preset of PRESETS) {
    assert.ok(smallWidth(preset.name) <= 48, preset.name);
    assert.ok(boldWidth(preset.name) <= 60 || normalWidth(preset.name) <= 60, `${preset.name} on the back`);
  }
  for (const word of ["Ready", "Running", "Paused", "Done", "Ringing"]) {
    assert.ok(WORD_X + smallWidth(word) + 4 <= RIGHT - WIDEST_COUNTDOWN, `${word} leaves room for the time`);
  }
});

test("a sign after the time is left out when the time leaves it no room before the dots", () => {
  const long = [readyTimer(food("Roast"), 12 * 3600), ...four().slice(1)];
  const frame = compose(state({ timers: long }));
  assert.equal(textOf(frame, "time"), "12h 00m");
  assert.equal(byId(frame, "sign"), undefined);
  assert.ok(byId(compose(state()), "sign") !== undefined, "a ten-minute timer has its Start picture");
});

test("an alarm nobody stops: a note of when the time was up, the rows say Done, the help says any control clears it", () => {
  const running = four().map((t) => press(t, T0));
  const ended = expire(running, T0 + 7 * 60_000).timers;
  const eggsDue = ended[1].due * 1000;
  const loudFrame = compose(state({ timers: ended, now: eggsDue + RING_FOR_MS - 1000 }));
  assert.equal(textOf(loudFrame, "time"), "Done");
  assert.equal(textOf(loudFrame, "b-word1"), "Ringing");
  const quiet = compose(state({ timers: ended, now: eggsDue + RING_FOR_MS }));
  assert.equal(textOf(quiet, "name"), "Time was up");
  assert.match(textOf(quiet, "at") ?? "", /^at \d{1,2}:\d\d(am|pm)$/);
  assert.equal(textOf(quiet, "b-word1"), "Done");
  assert.equal(textOf(quiet, "b-help0"), HELP.quiet[0]);
  const pic = byId(quiet, "pic");
  assert.ok(pic?.type === "animation" && pic.section === "still" && pic.path.includes("eggs"), "the last timer that rang, still");
  assert.equal(nextRedraw(state({ timers: ended, now: eggsDue + RING_FOR_MS })), null);
});

test("the leave card says what keeps going, or what is paused", () => {
  const timers = four();
  const one = [press(timers[0], T0), ...timers.slice(1)];
  assert.equal(keepsGoing(one), "Pasta keeps timing");
  assert.equal(keepsGoing(one.map((t) => press(t, T0))), "3 timers keep timing", "Pasta paused, three running");
  const paused = [press(one[0], T0), ...timers.slice(1)];
  assert.equal(keepsGoing(paused), "Pasta is paused");
  const frame = compose(state({ timers: paused, mode: "leave" }));
  assert.equal(textOf(frame, "l0"), "Pasta is paused");
  assert.deepEqual(partsOf(frame, "l1"), [["Back", BUTTON_BLUE], ["again: leave", SOFT]]);
  assert.equal(textOf(frame, "b-help2"), "PAUSED TIMERS WON'T RING");
  assert.equal(textOf(compose(state({ timers: one, mode: "leave" })), "b-help2"), "TIMERS RING ONLY WHILE OPEN");
});

test("the reset card names the timer and OK: undo, over the timers", () => {
  const running = [press(readyTimer(food("Pasta")), T0), ...four().slice(1)];
  const frame = compose(state({ timers: [readyTimer(food("Pasta")), ...running.slice(1)], undo: { index: 0, timer: running[0] } }));
  assert.equal(textOf(frame, "u0"), "Pasta reset");
  assert.deepEqual(partsOf(frame, "u1"), [["OK", BUTTON_BLUE], [": undo", SOFT]]);
  assert.equal(textOf(frame, "b-help0"), HELP.undo[0]);
  assert.equal(byId(frame, "b-help2"), undefined, "two help lines");
});

test("each finished timer counts up under an id of its own, so OK never shows the last one's time", () => {
  const running = four().map((t) => press(t, T0));
  // Tea ends at 4 min, Eggs at 7; both stopped, they count up the time since.
  const finished = hush(expire(running, T0 + 7 * 60_000).timers);
  const now = T0 + 8 * 60_000;
  const countUp = (focus: number): Element | undefined => compose(state({ timers: finished, focus, now })).find((e) => e.type === "countdown" && (e.display ?? "front") === "front");
  const eggs = countUp(1);
  const tea = countUp(3);
  assert.ok(eggs !== undefined && tea !== undefined);
  assert.notEqual(eggs.id, tea.id);
});

test("at a limit the digits and their sign stand 1 px that way", () => {
  const still = compose(state());
  const nudged = compose(state({ edge: -1 }));
  const x = (frame: Element[], id: string): number => (byId(frame, id) as { x: number }).x;
  assert.equal(x(nudged, "time"), x(still, "time") - 1);
  assert.equal(x(nudged, "sign"), x(still, "sign") - 1);
  assert.equal(x(nudged, "name"), x(still, "name"), "the name stays");
});

test("the food chooser says where your own foods are typed: the bar's address, or its web page", () => {
  const known = compose(state({ mode: "food", address: "192.168.1.20" }));
  assert.equal(textOf(known, "b-help2"), "YOUR OWN FOODS: 192.168.1.20 > APPS");
  const unknown = compose(state({ mode: "food" }));
  assert.equal(textOf(unknown, "b-help2"), "YOUR OWN FOODS: THE BAR'S WEB PAGE");
});

test("the back display's rows and help lines do not overlap", () => {
  for (const s of states()) {
    for (const e of compose(s)) {
      if (e.display !== "back" || !e.id.startsWith("b-")) continue;
      const y = (e as { y: number }).y;
      if (e.id.startsWith("b-help")) assert.ok(y >= 56 && y <= 72, e.id);
      else if (e.id !== "b-rule") assert.ok(y + (e.type === "xpmbitmap" ? 13 : 10) <= 56, `${e.id} at ${y}`);
    }
  }
});

test("a name too wide for bold: normal on the back's list, small in the food chooser", () => {
  const foods = foodList("");
  const garlic = foods.findIndex((food) => food.name === "Garlic bread");
  const pasta = foods.findIndex((food) => food.name === "Pasta");
  const timers = [readyTimer(foods[pasta]), readyTimer(foods[garlic]), ...four().slice(2)];
  const list = compose(state({ timers }));
  const font = (frame: Element[], id: string): string | undefined => {
    const e = byId(frame, id);
    return e?.type === "text" ? e.font : undefined;
  };
  assert.equal(textOf(list, "b-name1"), "Garlic bread");
  assert.equal(font(list, "b-name1"), "normal");
  assert.equal(font(list, "b-name0"), "bold");
  const chooser = compose(state({ timers, mode: "food", choice: garlic }));
  assert.equal(textOf(chooser, "time"), "Garlic bread");
  assert.equal(font(chooser, "time"), "small");
  assert.equal(font(compose(state({ timers, mode: "food", choice: pasta })), "time"), "bold");
});

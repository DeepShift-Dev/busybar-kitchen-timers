// What each control does on each screen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { alarmStarts, control, firstControls, type Context, type Controls } from "../src/controls.ts";
import { PRESETS, foodList } from "../src/foods.ts";
import type { Intent } from "../src/input.ts";
import { RING_FOR_MS, expire, press, readyTimer } from "../src/kitchen.ts";
import { FOUR, food } from "./fixtures.ts";

const T0 = 1_764_400_000_000;
const ctx: Context = { now: T0, foods: foodList(""), fast: false };
const kinds = (effects: { kind: string }[]): string[] => effects.map((e) => e.kind);

function start(): Controls {
  return firstControls(FOUR.map((food) => readyTimer(food)), 0);
}

function apply(c: Controls, ...intents: Intent[]): Controls {
  return intents.reduce((state, intent) => control(state, intent, ctx).controls, c);
}

/** Pasta and Eggs running, then Eggs runs out. */
function ringingEggs(c: Controls): Controls {
  const running = apply(c, { kind: "start" }, { kind: "ok" }, { kind: "start" });
  return alarmStarts({ ...running, timers: expire(running.timers, running.timers[1].due * 1000).timers });
}

test("Start/Pause starts the timer in front with a sound, and it is saved", () => {
  const result = control(start(), { kind: "start" }, ctx);
  assert.equal(result.controls.timers[0].phase, "running");
  assert.deepEqual(result.effects, [{ kind: "sound", sound: "start" }, { kind: "save" }]);
});

test("OK moves to the next timer and round again", () => {
  const c = apply(start(), { kind: "ok" }, { kind: "ok" }, { kind: "ok" }, { kind: "ok" });
  assert.equal(c.focus, 0);
});

test("during the alarm Start/Pause answers on its way down, and the rest of that press does nothing", () => {
  const c = ringingEggs(start());
  const nudged = control(c, { kind: "ok" }, ctx);
  assert.equal(nudged.controls.nudge, true);
  assert.deepEqual(kinds(nudged.effects), ["nudge", "used"]);
  assert.equal(nudged.controls.timers[1].ringing, true);
  const answered = control(nudged.controls, { kind: "startDown" }, ctx);
  assert.deepEqual(kinds(answered.effects), ["hush", "save", "used"]);
  assert.equal(answered.controls.timers[1].ringing, false);
  assert.equal(answered.controls.focus, 1, "the timer that rang comes to the front");
  assert.equal(answered.controls.nudge, false);
});

test("Back stops the alarm just as Start/Pause does, and does not leave", () => {
  const c = ringingEggs(start());
  const answered = control(c, { kind: "back" }, ctx);
  assert.deepEqual(kinds(answered.effects), ["hush", "save", "used"]);
  assert.equal(answered.controls.timers[1].ringing, false);
  assert.equal(answered.controls.focus, 1);
  assert.equal(answered.controls.mode, "timers");
  // OK and the wheel still only say "Press Start".
  assert.equal(control(c, { kind: "turn", delta: 1 }, ctx).controls.nudge, true);
});

test("an alarm nobody stops goes quiet after an hour; the first control only clears the note", () => {
  const c = ringingEggs(start());
  const late: Context = { ...ctx, now: c.timers[1].due * 1000 + RING_FOR_MS };
  for (const intent of [{ kind: "ok" }, { kind: "turn", delta: 1 }, { kind: "startDown" }, { kind: "back" }] as Intent[]) {
    const cleared = control(c, intent, late);
    assert.deepEqual(kinds(cleared.effects), ["hush", "save", "used"], intent.kind);
    assert.equal(cleared.controls.timers[1].ringing, false);
    assert.equal(cleared.controls.timers[1].phase, "done", "the timer stays done");
    assert.equal(cleared.controls.timers[0].phase, "running", "the other timer is untouched");
    assert.equal(cleared.controls.nudge, false);
  }
  // A minute before the hour is over it still rings: OK only says "Press Start".
  const before: Context = { ...ctx, now: c.timers[1].due * 1000 + RING_FOR_MS - 60_000 };
  assert.equal(control(c, { kind: "ok" }, before).controls.nudge, true);
});

test("an alarm while choosing a food closes the picker, so the pick cannot land on another timer", () => {
  const picking = apply(start(), { kind: "start" }, { kind: "ok" }, { kind: "start" }, { kind: "ok" }, { kind: "ok" }, { kind: "ok" }, { kind: "holdOk" });
  assert.equal(picking.mode, "food");
  const rang = alarmStarts({ ...picking, timers: expire(picking.timers, picking.timers[1].due * 1000).timers });
  assert.equal(rang.mode, "timers");
  const answered = apply(rang, { kind: "startDown" }, { kind: "ok" });
  assert.equal(answered.mode, "timers");
  assert.equal(answered.timers[0].food.name, "Pasta");
});

test("a paused timer asks before leaving too, as nothing will ring for it", () => {
  const paused = apply(start(), { kind: "start" }, { kind: "start" });
  assert.equal(paused.timers[0].phase, "paused");
  const asked = control(paused, { kind: "back" }, ctx);
  assert.equal(asked.controls.mode, "leave");
  assert.deepEqual(kinds(asked.effects), ["ask"]);
});

test("the question before leaving: Back leaves, anything else stays and is used up", () => {
  const running = apply(start(), { kind: "start" });
  const asked = control(running, { kind: "back" }, ctx);
  assert.equal(asked.controls.mode, "leave");
  assert.deepEqual(kinds(asked.effects), ["ask"]);
  assert.deepEqual(kinds(control(asked.controls, { kind: "back" }, ctx).effects), ["leave"]);
  // A firm press of Start/Pause to stay: it is used up on the way down, so it cannot go on to reset the timer.
  const stayed = control(asked.controls, { kind: "startDown" }, ctx);
  assert.equal(stayed.controls.mode, "timers");
  assert.deepEqual(kinds(stayed.effects), ["used"]);
  assert.equal(stayed.controls.timers[0].phase, "running");
});

test("Back with nothing running leaves at once", () => {
  assert.deepEqual(kinds(control(start(), { kind: "back" }, ctx).effects), ["leave"]);
});

test("a timer that runs out drops a hold under way", () => {
  const holding = apply(start(), { kind: "start" }, { kind: "ok" }, { kind: "holding", step: 2 });
  assert.equal(holding.holdStep, 2);
  assert.equal(alarmStarts(holding).holdStep, 0);
});

test("choosing a food: the wheel goes round, Start/Pause or OK picks, Back keeps the old one", () => {
  const open = apply(start(), { kind: "holdOk" });
  assert.equal(open.mode, "food");
  // It opens on the timer's own food, Pasta.
  const pasta = ctx.foods.findIndex((f) => f.name === "Pasta");
  assert.equal(open.choice, pasta);
  const back = apply(open, { kind: "turn", delta: -1 });
  assert.equal(back.choice, pasta - 1);
  // The list goes round: from the top, a turn back reaches the end.
  assert.equal(apply({ ...open, choice: 0 }, { kind: "turn", delta: -1 }).choice, ctx.foods.length - 1);
  const kept = apply(open, { kind: "turn", delta: 2 }, { kind: "back" });
  assert.equal(kept.timers[0].food.name, "Pasta");
  const picked = apply(open, { kind: "turn", delta: 2 }, { kind: "ok" });
  assert.equal(picked.mode, "timers");
  assert.deepEqual(picked.timers[0], readyTimer(ctx.foods[pasta + 2]));
});

test("holding Start/Pause shows the bar, resets at the end, and letting go takes the bar away", () => {
  const running = apply(start(), { kind: "start" });
  assert.equal(apply(running, { kind: "holding", step: 3 }).holdStep, 3);
  assert.equal(apply(running, { kind: "holding", step: 3 }, { kind: "letGo" }).holdStep, 0);
  const reset = control(apply(running, { kind: "holding", step: 3 }), { kind: "holdStart" }, ctx);
  assert.deepEqual(reset.controls.timers[0], readyTimer(food("Pasta")));
  assert.equal(reset.controls.holdStep, 0);
});

test("a reset of a timer under way shows the card, and OK puts the timer back as it was", () => {
  const running = apply(start(), { kind: "start" });
  const reset = control(running, { kind: "holdStart" }, ctx);
  assert.deepEqual(kinds(reset.effects), ["sound", "save", "undo"]);
  assert.deepEqual(reset.controls.undo, { index: 0, timer: running.timers[0] });
  for (const ok of [{ kind: "ok" }, { kind: "holdOk" }] as Intent[]) {
    const undone = control(reset.controls, ok, ctx);
    assert.deepEqual(undone.controls.timers[0], running.timers[0], "running again, to the same end");
    assert.equal(undone.controls.undo, null);
    assert.equal(undone.controls.focus, 0);
    assert.equal(undone.controls.mode, "timers", "a held OK does not open the food chooser");
    assert.ok(kinds(undone.effects).includes("used"));
  }
  // A paused timer gets the card too; a ready or done one has no time to lose.
  assert.notEqual(control(apply(running, { kind: "start" }), { kind: "holdStart" }, ctx).controls.undo, null);
  assert.equal(control(start(), { kind: "holdStart" }, ctx).controls.undo, null);
});

test("anything but OK ends the reset card and does its own job", () => {
  const card = control(apply(start(), { kind: "start" }), { kind: "holdStart" }, ctx).controls;
  const started = apply(card, { kind: "startDown" }, { kind: "start" });
  assert.equal(started.undo, null);
  assert.equal(started.timers[0].phase, "running");
  assert.equal(started.timers[0].due, Math.round(T0 / 1000) + 600, "from its full time");
  const turned = apply(card, { kind: "turn", delta: 1 });
  assert.equal(turned.undo, null);
  assert.equal(turned.timers[0].set, 660);
});

test("the wheel at its limit nudges the digits that way with a soft note, and changes no time", () => {
  let c = start();
  for (let i = 0; i < 30; i += 1) c = apply(c, { kind: "turn", delta: -1 });
  const result = control(c, { kind: "turn", delta: -1 }, ctx);
  assert.deepEqual(result.effects, [{ kind: "sound", sound: "nope" }, { kind: "edge" }]);
  assert.equal(result.controls.edge, -1);
  assert.equal(result.controls.timers, c.timers);
  let top = start();
  for (let i = 0; i < 200; i += 1) top = apply(top, { kind: "turn", delta: 1 });
  assert.equal(top.timers[0].set, 12 * 3600);
  assert.equal(control(top, { kind: "turn", delta: 1 }, ctx).controls.edge, 1);
  // The next turn that moves the time puts the digits back at once.
  assert.equal(apply(result.controls, { kind: "turn", delta: 1 }).edge, 0);
});

test("in the food chooser a press held a moment too long still picks, and the rest of it does nothing", () => {
  const open = apply(start(), { kind: "holdOk" }, { kind: "turn", delta: 2 });
  for (const held of [{ kind: "holdOk" }, { kind: "holding", step: 2 }, { kind: "holdStart" }] as Intent[]) {
    const picked = control(open, held, ctx);
    assert.equal(picked.controls.mode, "timers", held.kind);
    assert.deepEqual(picked.controls.timers[0], readyTimer(ctx.foods[ctx.foods.findIndex((f) => f.name === "Pasta") + 2]));
    assert.ok(kinds(picked.effects).includes("used"));
  }
});

test("Start/Pause on a done timer clears it with its own sound", () => {
  const done = apply(ringingEggs(start()), { kind: "startDown" });
  const result = control(done, { kind: "start" }, ctx);
  assert.deepEqual(result.effects[0], { kind: "sound", sound: "reset" });
  assert.equal(result.controls.timers[1].phase, "ready");
  assert.equal(press(result.controls.timers[1], T0).phase, "running");
});

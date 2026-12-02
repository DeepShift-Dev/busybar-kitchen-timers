// The rules of the four timers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { RING_FOR_MS, choose, expire, hush, lastToRing, loud, msLeft, nextToEnd, press, quietAt, readyTimer, reset, ringing, secondsLeft, soonestEnd, turn } from "../src/kitchen.ts";
import { food } from "./fixtures.ts";

const pasta = food("Pasta");
const eggs = food("Eggs");
const T0 = 1_764_400_000_000;

test("Start/Pause goes ready, running, paused, running; a done timer clears to ready", () => {
  let t = readyTimer(pasta);
  t = press(t, T0 + 300);
  assert.equal(t.phase, "running");
  // It ends on a whole second of the bar's clock, as near as can be to its full time.
  assert.equal(t.due, Math.round((T0 + 300) / 1000) + 600);
  t = press(t, T0 + 100_000);
  assert.equal(t.phase, "paused");
  assert.equal(secondsLeft(t, T0 + 999_999), Math.ceil(msLeft(t, 0) / 1000));
  const left = t.left;
  t = press(t, T0 + 500_000);
  assert.equal(t.phase, "running");
  assert.equal(t.due, Math.round((T0 + 500_000 + left) / 1000));
  const done = { ...t, phase: "done" as const, ringing: false };
  assert.deepEqual(press(done, T0), readyTimer(pasta, 600));
});

test("the wheel adds time to a running timer and keeps its seconds", () => {
  const running = press(readyTimer(pasta), T0);
  const now = T0 + 77_400; // 8:42.6 left, shown as 8:43
  const turned = turn(running, 1, false, now);
  assert.equal(turned.limited, false);
  assert.equal(secondsLeft(turned.timer, now), secondsLeft(running, now) + 30);
  assert.equal(turned.timer.clock, running.clock + 1);
  assert.equal(turned.timer.due % 1, 0);
});

test("a running timer turned down keeps ten seconds at least", () => {
  const running = press(readyTimer(readyTimer(eggs).food, 40), T0);
  const down = turn(running, -1, false, T0);
  assert.equal(secondsLeft(down.timer, T0), 10);
  const again = turn(down.timer, -1, false, T0);
  assert.equal(again.limited, true);
  assert.equal(again.timer, down.timer);
});

test("the wheel on a ready timer sets its time; on a done one sets it up again", () => {
  assert.equal(turn(readyTimer(eggs), 1, false, T0).timer.set, 450);
  const done = { ...press(readyTimer(eggs), T0), phase: "done" as const };
  const again = turn(done, -1, false, T0).timer;
  assert.equal(again.phase, "ready");
  assert.equal(again.set, 390);
});

test("a paused timer's time left changes by whole steps", () => {
  const paused = press(press(readyTimer(eggs), T0), T0 + 10_250);
  const up = turn(paused, 1, false, T0).timer;
  assert.equal(up.left, paused.left + 30_000);
});

test("timers run out at their end, ring, and are hushed together", () => {
  const a = press(readyTimer(pasta), T0);
  const b = press(readyTimer(eggs), T0);
  const timers = [a, b, readyTimer(pasta), readyTimer(eggs)];
  assert.deepEqual(expire(timers, b.due * 1000 - 1).ended, []);
  const atEggs = expire(timers, b.due * 1000);
  assert.deepEqual(atEggs.ended, [1]);
  assert.equal(nextToEnd(atEggs.timers), 0);
  const both = expire(atEggs.timers, a.due * 1000 + 5000);
  assert.deepEqual(both.ended, [0]);
  assert.deepEqual(ringing(both.timers), [0, 1]);
  const quiet = hush(both.timers);
  assert.deepEqual(ringing(quiet), []);
  assert.equal(quiet[0].phase, "done");
  assert.equal(soonestEnd(quiet), null);
});

test("holding Start/Pause resets to ready, and a ready timer back to its food's time", () => {
  const running = press(turn(readyTimer(pasta), 1, false, T0).timer, T0);
  assert.deepEqual(reset(running), readyTimer(pasta, 660));
  assert.deepEqual(reset(readyTimer(pasta, 660)), readyTimer(pasta));
});

test("a chosen food gives a ready or done timer its time; a running one keeps its own", () => {
  assert.deepEqual(choose(readyTimer(pasta), eggs), readyTimer(eggs));
  assert.deepEqual(choose({ ...press(readyTimer(pasta), T0), phase: "done" }, eggs), readyTimer(eggs));
  const running = press(readyTimer(pasta), T0);
  const renamed = choose(running, eggs);
  assert.equal(renamed.food, eggs);
  assert.equal(renamed.due, running.due);
});

test("the alarm rings until an hour after the last of its timers ran out, then goes quiet", () => {
  const running = [press(readyTimer(pasta), T0), press(readyTimer(eggs), T0)];
  const pastaDone = expire(running, running[0].due * 1000).timers;
  assert.equal(quietAt(pastaDone), running[0].due * 1000 + RING_FOR_MS);
  const both = expire(pastaDone, running[1].due * 1000).timers;
  // Eggs (7 min) ended before Pasta (10 min): the hour counts from Pasta's end.
  assert.equal(quietAt(both), Math.max(running[0].due, running[1].due) * 1000 + RING_FOR_MS);
  assert.equal(loud(both, quietAt(both)! - 1), true);
  assert.equal(loud(both, quietAt(both)!), false);
  assert.equal(lastToRing(both), 0);
  assert.equal(quietAt(hush(both)), null);
  assert.equal(loud(hush(both), T0), false);
});

test("a timer that ran out while the app was closed rings only if it ran out less than an hour ago", () => {
  const running = [press(readyTimer(pasta), T0)];
  const end = running[0].due * 1000;
  assert.equal(loud(expire(running, end + RING_FOR_MS - 1000).timers, end + RING_FOR_MS - 1000), true);
  assert.equal(loud(expire(running, end + RING_FOR_MS + 1000).timers, end + RING_FOR_MS + 1000), false);
  assert.deepEqual(ringing(expire(running, end + 5 * RING_FOR_MS).timers), [0], "still waiting for a press to clear the note");
});

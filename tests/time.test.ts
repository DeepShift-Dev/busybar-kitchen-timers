// The time formats and the wheel's steps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { smallWidth } from "./fonts.ts";
import { LONGEST, SHORTEST, clockTime, frontTime, stepTime, stillTime, untilChange } from "../src/time.ts";

test("the front time is MM:SS under an hour and hours and minutes from an hour", () => {
  assert.equal(frontTime(522), "08:42");
  assert.equal(frontTime(0), "00:00");
  assert.equal(frontTime(3599), "59:59");
  assert.equal(frontTime(3600), "1h 00m");
  assert.equal(frontTime(3601), "1h 01m");
  assert.equal(frontTime(5108), "1h 26m");
  assert.equal(frontTime(12 * 3600), "12h 00m");
});

test("still times are written as the bar's countdowns write them", () => {
  assert.equal(stillTime(420), "07:00");
  assert.equal(stillTime(5400), "01:30:00");
  assert.equal(stillTime(59.6), "01:00");
});

test("the front redraws exactly when its text changes", () => {
  // 8:42.3 left shows as 08:43, and turns 08:42 in 300 ms.
  assert.equal(untilChange(522300), 300);
  assert.equal(untilChange(522000), 1000);
  // Hours: "1h 26m" until 1:25:00 is left.
  assert.equal(untilChange(5108000), 5108000 - 85 * 60000);
  // From "1h 01m" to "1h 00m" at 1:00:00, then a change every second.
  assert.equal(untilChange(3630000), 30000);
  assert.equal(untilChange(3600000), 1000);
  for (const left of [5108000, 3630000, 3600000, 522300, 999]) {
    const next = left - untilChange(left);
    assert.notEqual(frontTime(Math.ceil(next / 1000)), frontTime(Math.ceil(left / 1000)), `at ${left}`);
    assert.equal(frontTime(Math.ceil((next + 1) / 1000)), frontTime(Math.ceil(left / 1000)), `just before, at ${left}`);
  }
});

test("the wheel steps finer for short times and comes back the way it went", () => {
  assert.equal(stepTime(600, 1, false).seconds, 660);
  assert.equal(stepTime(600, -1, false).seconds, 570);
  assert.equal(stepTime(570, 1, false).seconds, 600);
  assert.equal(stepTime(3600, -1, false).seconds, 3540);
  assert.equal(stepTime(3540, 1, false).seconds, 3600);
  assert.equal(stepTime(3600, 1, false).seconds, 3900);
  assert.equal(stepTime(4 * 3600, 1, false).seconds, 4 * 3600 + 900);
  assert.equal(stepTime(600, 1, true).seconds, 900);
  for (let s = SHORTEST; s < LONGEST; s = stepTime(s, 1, false).seconds) {
    assert.equal(stepTime(stepTime(s, 1, false).seconds, -1, false).seconds, s, `up and down from ${s}`);
  }
});

test("the wheel stops at the ends and says so", () => {
  assert.deepEqual(stepTime(SHORTEST, -1, false), { seconds: SHORTEST, limited: true });
  assert.deepEqual(stepTime(LONGEST, 1, false), { seconds: LONGEST, limited: true });
  assert.deepEqual(stepTime(LONGEST - 60, 1, true), { seconds: LONGEST, limited: false });
});

test("the note of a quiet alarm writes the time of day in 12-hour time, and every minute of the day fits", () => {
  const midnight = new Date(2026, 10, 29, 0, 0).getTime();
  assert.equal(clockTime(midnight), "12:00am");
  assert.equal(clockTime(midnight + (17 * 60 + 32) * 60_000), "5:32pm");
  assert.equal(clockTime(midnight + 12 * 3600_000 + 58 * 60_000), "12:58pm");
  for (let minute = 0; minute < 24 * 60; minute += 1) {
    const text = `at ${clockTime(midnight + minute * 60_000)}`;
    assert.ok(smallWidth(text) <= 48, `${text}: ${smallWidth(text)} px`);
  }
});

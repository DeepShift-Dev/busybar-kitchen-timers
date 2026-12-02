// The first-launch tips: one card per control, Back puts them away, and when they count as seen.
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { CARDS, CARD_MS, TURN_GUARD_MS, createHints } from "../src/hints.ts";
import { hintSeen } from "../src/store.ts";

const memory = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
  },
});

let clock = 0;
beforeEach(() => {
  memory.clear();
  clock = 0;
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout"] });
});

/** Storage never fails here: a report would fail the test. */
const fail = (err: unknown): never => {
  throw err;
};
const hintsNow = () => createHints(() => undefined, fail, () => clock);

test("each press moves on exactly one card, and the last card counts the tips as seen", () => {
  const hints = hintsNow();
  hints.start();
  assert.equal(hints.card, CARDS[0]);
  for (let i = 1; i < CARDS.length; i += 1) {
    assert.equal(hintSeen(fail), false, `not seen at card ${i}`);
    hints.step(false);
    assert.equal(hints.card, CARDS[i]);
  }
  assert.equal(hintSeen(fail), true, "seen once the last card shows");
  hints.step(false);
  assert.equal(hints.card, null);
});

test("a turn counts once: the rest of it within 0.6 s does not skip a card", () => {
  const hints = hintsNow();
  hints.start();
  clock = TURN_GUARD_MS;
  hints.step(true);
  assert.equal(hints.card, CARDS[1]);
  clock += 100;
  hints.step(true);
  hints.step(true);
  assert.equal(hints.card, CARDS[1]);
  clock += TURN_GUARD_MS;
  hints.step(true);
  assert.equal(hints.card, CARDS[2]);
});

test("the cards move on by themselves, as before", () => {
  const hints = hintsNow();
  hints.start();
  mock.timers.tick(CARD_MS);
  assert.equal(hints.card, CARDS[1]);
  for (let i = 1; i < CARDS.length; i += 1) mock.timers.tick(CARD_MS);
  assert.equal(hints.card, null);
  assert.equal(hintSeen(fail), true);
});

test("Back puts the tips away as seen; the alarm or leaving puts them away unseen, for next time", () => {
  const backed = hintsNow();
  backed.start();
  backed.end();
  assert.equal(backed.card, null);
  assert.equal(hintSeen(fail), true);
  memory.clear();
  const stopped = hintsNow();
  stopped.start();
  stopped.step(false);
  stopped.stop();
  assert.equal(stopped.card, null);
  assert.equal(hintSeen(fail), false);
  assert.equal(stopped.started, true);
});

test("one card names Back with Start/Pause for stopping the alarm", () => {
  assert.ok(CARDS.some((card) => card.control === "Start or Back" && card.does === "stop the alarm"));
});

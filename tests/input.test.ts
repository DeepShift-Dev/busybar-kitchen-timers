// What the controls mean.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOLD_STEPS, NO_HOLD, OK_HOLD_STEPS, createSpin, decode, used, type Hold, type InputEvent, type Intent } from "../src/input.ts";

function run(events: InputEvent[], answerDown = false): (Intent | null)[] {
  let hold: Hold = NO_HOLD;
  return events.map((event) => {
    const out = decode(event, hold);
    hold = out.hold;
    // As main.ts does when the alarm answers Start/Pause on its way down.
    if (answerDown && out.intent?.kind === "startDown") hold = used(hold);
    return out.intent;
  });
}

const tap = (key: "start" | "ok" | "back"): InputEvent[] => [
  { key, action: "press" },
  { key, action: "short" },
  { key, action: "release" },
];

function holdStart(repeats: number): InputEvent[] {
  const events: InputEvent[] = [{ key: "start", action: "press" }, { key: "start", action: "long" }];
  for (let i = 0; i < repeats; i += 1) events.push({ key: "start", action: "repeat" });
  return [...events, { key: "start", action: "release" }];
}

test("short presses and the wheel", () => {
  assert.deepEqual(run(tap("start")).filter(Boolean), [{ kind: "startDown" }, { kind: "start" }]);
  assert.deepEqual(run(tap("ok")).filter(Boolean), [{ kind: "ok" }]);
  assert.deepEqual(run(tap("back")).filter(Boolean), [{ kind: "back" }]);
  assert.deepEqual(run([{ key: "encoder", action: "counterclockwise", delta: -1 }]), [{ kind: "turn", delta: -1 }]);
});

test("a press answered on its way down is not answered again", () => {
  assert.deepEqual(run(tap("start"), true).filter(Boolean), [{ kind: "startDown" }]);
  assert.deepEqual(run(holdStart(HOLD_STEPS + 2), true).filter(Boolean), [{ kind: "startDown" }]);
});

test("holding Start/Pause fills the bar from the second step, then resets once", () => {
  const intents = run(holdStart(HOLD_STEPS + 3)).filter(Boolean);
  assert.deepEqual(intents, [
    { kind: "startDown" },
    ...Array.from({ length: HOLD_STEPS - 2 }, (_, i) => ({ kind: "holding", step: i + 2 })),
    { kind: "holdStart" },
  ]);
});

test("a press let go during the first step is a slow tap", () => {
  assert.deepEqual(run(holdStart(0)).filter(Boolean), [{ kind: "startDown" }, { kind: "start" }]);
});

test("letting go later does nothing but take the bar away", () => {
  assert.deepEqual(run(holdStart(1)).filter(Boolean), [{ kind: "startDown" }, { kind: "holding", step: 2 }, { kind: "letGo" }]);
});

function holdOk(repeats: number): InputEvent[] {
  const events: InputEvent[] = [{ key: "ok", action: "press" }, { key: "ok", action: "long" }];
  for (let i = 0; i < repeats; i += 1) events.push({ key: "ok", action: "repeat" });
  return [...events, { key: "ok", action: "release" }];
}

test("holding OK on purpose (0.6 s) chooses the food once", () => {
  assert.equal(OK_HOLD_STEPS, 3);
  assert.deepEqual(run(holdOk(OK_HOLD_STEPS - 1)).filter(Boolean), [{ kind: "holdOk" }]);
  assert.deepEqual(run(holdOk(OK_HOLD_STEPS + 4)).filter(Boolean), [{ kind: "holdOk" }]);
});

test("OK held only a little (0.3 to 0.6 s) is a slow tap: next timer", () => {
  assert.deepEqual(run(holdOk(0)).filter(Boolean), [{ kind: "ok" }]);
  assert.deepEqual(run(holdOk(1)).filter(Boolean), [{ kind: "ok" }]);
});

test("a press used up by a tip or the alarm does nothing more, OK included", () => {
  let hold: Hold = NO_HOLD;
  const out: (Intent | null)[] = [];
  for (const event of holdOk(OK_HOLD_STEPS + 1)) {
    const decoded = decode(event, hold);
    hold = event.action === "long" ? used(decoded.hold) : decoded.hold;
    out.push(decoded.intent);
  }
  assert.deepEqual(out.filter(Boolean), []);
});

test("a release alone, or a hold of Back, is nothing", () => {
  assert.deepEqual(run([{ key: "start", action: "release" }]), [null]);
  assert.deepEqual(run([{ key: "back", action: "press" }, { key: "back", action: "long" }, { key: "back", action: "release" }]), [null, null, null]);
});

test("a fast spin is four clicks one way within 0.4 s", () => {
  const spin = createSpin();
  assert.deepEqual([0, 100, 200, 300, 350].map((t) => spin.click(t, 1)), [false, false, false, true, true]);
  assert.equal(spin.click(360, -1), false);
  const slow = createSpin();
  assert.deepEqual([0, 300, 600, 900].map((t) => slow.click(t, 1)), [false, false, false, false]);
});

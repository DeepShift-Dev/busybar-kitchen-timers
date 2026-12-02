// The screen helper against a stand-in bar: one request at a time, only what changed, at most 20 elements to a
// request, a screen swapped in one request (what went is sent off the display, then cleared), and a bar that refuses
// (409, firmware 1.5.1 during a BUSY session) is offered the newest frame again.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHUNK, OFF_X, createScreen, type Element } from "../src/screen.ts";

interface Call {
  kind: "draw" | "clear";
  ids: string[];
  led?: string;
}

/** Every draw request's elements, as sent. */
const drawn: Element[][] = [];

function standIn() {
  const calls: Call[] = [];
  let refuse = 0;
  let inFlight = 0;
  let most = 0;
  const answer = async (call: Call): Promise<unknown> => {
    inFlight += 1;
    most = Math.max(most, inFlight);
    await new Promise((done) => setTimeout(done, 1));
    inFlight -= 1;
    calls.push(call);
    if (refuse > 0) {
      refuse -= 1;
      throw Object.assign(new Error("409 Not drawn due to low priority"), { status: 409 });
    }
    return null;
  };
  return {
    calls,
    refuseNext(n: number) {
      refuse = n;
    },
    get most() {
      return most;
    },
    /** Resolves once nothing is in flight and no request has come for a while (longer than any retry here). */
    async settled(): Promise<void> {
      let seen = -1;
      while (inFlight > 0 || seen !== calls.length) {
        seen = calls.length;
        await sleep(25);
      }
    },
    client: {
      draw: (elements: readonly Element[], led?: string) => {
        drawn.push([...elements]);
        return answer({ kind: "draw", ids: elements.map((e) => e.id), led });
      },
      clear: (ids?: readonly string[]) => answer({ kind: "clear", ids: ids === undefined ? ["*"] : [...ids] }),
    },
  };
}

const box = (id: string, x = 0): Element => ({ id, type: "rectangle", x, y: 0, width: 1, height: 1 });
const quick = { retryFirstMs: 5, retryMaxMs: 20, refusedMs: 5 };
const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

test("sends only what changed, takes away what went, one request at a time", async () => {
  const bar = standIn();
  const reports: unknown[] = [];
  const screen = createScreen(bar.client, (e) => reports.push(e), quick);
  screen.show([box("a"), box("b")]);
  screen.show([box("a"), box("b", 1)]);
  screen.show([box("a"), box("c")]);
  await bar.settled();
  assert.equal(bar.most, 1);
  // The middle frame was skipped: the newest was sent once the first was through. b left the display in the same
  // request that drew c, and was cleared after.
  assert.deepEqual(bar.calls, [
    { kind: "draw", ids: ["a", "b"], led: undefined },
    { kind: "draw", ids: ["b", "c"], led: undefined },
    { kind: "clear", ids: ["b"] },
  ]);
  assert.deepEqual(reports, []);
});

test("a screen swaps in one request: every element that went is in it, off the display, and the clear comes after", async () => {
  const bar = standIn();
  const screen = createScreen(bar.client, () => undefined, quick);
  const picture: Element = { id: "p", type: "xpmbitmap", data: "! XPM2\n1 1 1 1\n. c none\n.", x: 3, y: 2, align: "top_left" };
  const words: Element = { id: "w", type: "text", text: "Your turn", font: "small", color: "#FFFFFFFF", x: 15, y: -1, align: "top_left" };
  screen.show([box("stay"), picture, words]);
  await bar.settled();
  drawn.length = 0;
  const before = bar.calls.length;
  screen.show([box("stay"), box("new", 5)]);
  await bar.settled();
  const calls = bar.calls.slice(before);
  assert.deepEqual(calls.map((c) => c.kind), ["draw", "clear"], "no clear before the draw");
  const away = drawn[0].filter((e) => e.id === "p" || e.id === "w");
  assert.equal(away.length, 2, "both went in the first request");
  for (const element of away) assert.equal(element.x, OFF_X, `${element.id} off the display`);
  // Each kept its type and everything else: changing an element's type is refused by the bar.
  assert.deepEqual({ ...away.find((e) => e.id === "w"), x: 15 }, words);
  assert.deepEqual({ ...away.find((e) => e.id === "p"), x: 3 }, picture);
  assert.ok(drawn[0].some((e) => e.id === "new"), "the new screen in the same request");
  assert.ok(!drawn[0].some((e) => e.id === "stay"), "an unchanged element is not sent");
  assert.deepEqual(calls[1].ids.sort(), ["p", "w"]);
  // Wanted again in the next frame, it is simply drawn again where it belongs.
  screen.show([box("stay"), box("new", 5), words]);
  await bar.settled();
  assert.equal(drawn.at(-1)?.find((e) => e.id === "w")?.x, 15);
});

test("after a short Back the next frame goes whole, with no clear first, and what went still leaves in it", async () => {
  const bar = standIn();
  const screen = createScreen(bar.client, () => undefined, quick);
  screen.show([box("a"), box("b")]);
  await bar.settled();
  const before = bar.calls.length;
  screen.reset();
  screen.show([box("a"), box("c")]);
  await bar.settled();
  assert.deepEqual(bar.calls.slice(before), [
    { kind: "draw", ids: ["b", "a", "c"], led: undefined },
    { kind: "clear", ids: ["b"] },
  ]);
});

test("a big frame goes in requests of at most twenty elements; a blink rides on the first", async () => {
  const bar = standIn();
  const screen = createScreen(bar.client, () => undefined, quick);
  const frame = Array.from({ length: 45 }, (_, i) => box(`e${i}`));
  screen.show(frame, "#FF0000FF");
  await bar.settled();
  assert.deepEqual(bar.calls.map((c) => c.ids.length), [CHUNK, CHUNK, 5]);
  assert.deepEqual(bar.calls.map((c) => c.led), ["#FF0000FF", undefined, undefined]);
  // A blink with nothing new still goes out.
  screen.show(frame, "#FF0000FF");
  await bar.settled();
  assert.equal(bar.calls.length, 4);
  assert.equal(bar.calls[3].led, "#FF0000FF");
});

test("a refusal is not reported, and the newest frame is offered again, whole, until the bar takes it", async () => {
  const bar = standIn();
  const reports: unknown[] = [];
  const screen = createScreen(bar.client, (e) => reports.push(e), quick);
  bar.refuseNext(3);
  screen.show([box("a"), box("b")]);
  await sleep(5);
  screen.show([box("a", 2), box("b")]);
  for (let i = 0; i < 20 && bar.calls.at(-1)?.kind !== "draw"; i += 1) await sleep(10);
  await sleep(30);
  await bar.settled();
  assert.deepEqual(reports, []);
  const last = bar.calls.slice(-2);
  // Cleared first, then the newest frame whole.
  assert.deepEqual(last, [
    { kind: "clear", ids: ["*"] },
    { kind: "draw", ids: ["a", "b"], led: undefined },
  ]);
});

test("another failure is reported once, then retried", async () => {
  const bar = standIn();
  const reports: unknown[] = [];
  const screen = createScreen(
    {
      draw: async (elements) => {
        if (bar.calls.length < 2) {
          bar.calls.push({ kind: "draw", ids: [] });
          throw new Error("socket error");
        }
        return bar.client.draw(elements);
      },
      clear: bar.client.clear,
    },
    (e) => reports.push(e),
    quick,
  );
  screen.show([box("a")]);
  await bar.settled();
  assert.equal(reports.length, 1);
  assert.deepEqual(bar.calls.at(-1), { kind: "draw", ids: ["a"], led: undefined });
});

test("a failure that a reset overtook is no news", async () => {
  const reports: unknown[] = [];
  let first = true;
  const screen = createScreen(
    {
      draw: async () => {
        await sleep(5);
        if (first) {
          first = false;
          throw new Error("element_ids is non-existent");
        }
        return null;
      },
      clear: async () => null,
    },
    (e) => reports.push(e),
    quick,
  );
  screen.show([box("a")]);
  screen.reset();
  // Longer than the failed draw and its retry.
  await sleep(60);
  assert.deepEqual(reports, []);
});

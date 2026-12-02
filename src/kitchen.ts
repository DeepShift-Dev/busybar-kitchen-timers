// The rules of the four timers: what each control does to a timer, and when one is done. Pure: every function takes
// the time now and returns the timer as it is after, so the rules are tested away from the bar.
//
// Times are on the BUSY Bar's own clock (see skew.ts). A running timer ends on a whole second of it, which is where
// the bar's countdown elements change their numbers, so a front display, a back display and a bell all agree.
import type { Food } from "./foods.ts";
import { stepTime } from "./time.ts";

export type Phase = "ready" | "running" | "paused" | "done";

export interface Timer {
  readonly food: Food;
  /** The time it is set to, in seconds: what it starts from, and goes back to on a reset. */
  readonly set: number;
  readonly phase: Phase;
  /** Running: when it runs out; done: when it ran out. Whole seconds since 1970 on the bar's clock. */
  readonly due: number;
  /** Paused: the ms that were left. */
  readonly left: number;
  /** Done, and nobody has stopped its alarm yet. */
  readonly ringing: boolean;
  /** Goes up whenever `due` changes, so a countdown element showing it can be drawn anew at once. */
  readonly clock: number;
}

/** A running timer turned down by the wheel keeps at least this many seconds. */
const SHORTEST_LEFT = 10;

export function readyTimer(food: Food, set = food.seconds): Timer {
  return { food, set, phase: "ready", due: 0, left: 0, ringing: false, clock: 0 };
}

const onTheSecond = (ms: number): number => Math.round(ms / 1000);

/** The ms left now: of a running timer counted to its end, of a paused one as it was paused. */
export function msLeft(timer: Timer, now: number): number {
  switch (timer.phase) {
    case "running":
      return Math.max(0, timer.due * 1000 - now);
    case "paused":
      return timer.left;
    case "ready":
      return timer.set * 1000;
    case "done":
      return 0;
  }
}

/** Whole seconds left, rounded up: what a display shows. */
export function secondsLeft(timer: Timer, now: number): number {
  return Math.ceil(msLeft(timer, now) / 1000);
}

function runFor(timer: Timer, ms: number, now: number): Timer {
  return { ...timer, phase: "running", due: onTheSecond(now + ms), left: 0, ringing: false, clock: timer.clock + 1 };
}

/** Start/Pause: starts a ready timer, pauses a running one, goes on with a paused one, clears a done one to ready. */
export function press(timer: Timer, now: number): Timer {
  switch (timer.phase) {
    case "ready":
      return runFor(timer, timer.set * 1000, now);
    case "running":
      return { ...timer, phase: "paused", due: 0, left: msLeft(timer, now) };
    case "paused":
      return runFor(timer, timer.left, now);
    case "done":
      return readyTimer(timer.food, timer.set);
  }
}

/** Holding Start/Pause: a timer that has begun goes back to ready; a ready one back to its food's own time. */
export function reset(timer: Timer): Timer {
  return timer.phase === "ready" ? readyTimer(timer.food) : readyTimer(timer.food, timer.set);
}

export interface Turned {
  readonly timer: Timer;
  /** True when the wheel met the end of the range and nothing changed. */
  readonly limited: boolean;
}

/**
 * A click of the wheel (`delta` +1 or -1, `fast` on a quick spin): changes the set time of a ready timer, the time
 * left of a running or paused one (keeping its seconds, so "plus a minute" is exactly that), and sets a done one up
 * again as a ready one.
 */
export function turn(timer: Timer, delta: number, fast: boolean, now: number): Turned {
  switch (timer.phase) {
    case "ready":
    case "done": {
      const stepped = stepTime(timer.set, delta, fast);
      return { timer: readyTimer(timer.food, stepped.seconds), limited: stepped.limited };
    }
    case "running": {
      const before = secondsLeft(timer, now);
      const stepped = stepTime(before, delta, fast, Math.min(before, SHORTEST_LEFT));
      if (stepped.seconds === before) return { timer, limited: true };
      return { timer: { ...timer, due: timer.due + stepped.seconds - before, clock: timer.clock + 1 }, limited: false };
    }
    case "paused": {
      const before = Math.ceil(timer.left / 1000);
      const stepped = stepTime(before, delta, fast, Math.min(before, SHORTEST_LEFT));
      if (stepped.seconds === before) return { timer, limited: true };
      return { timer: { ...timer, left: timer.left + (stepped.seconds - before) * 1000 }, limited: false };
    }
  }
}

/** A food chosen for the timer: a ready or done one is set up afresh with the food's time; one under way keeps its own. */
export function choose(timer: Timer, food: Food): Timer {
  return timer.phase === "ready" || timer.phase === "done" ? readyTimer(food) : { ...timer, food };
}

/** Running timers whose time is up are done and ring. Returns the timers after, and which of them just ended. */
export function expire(timers: readonly Timer[], now: number): { timers: Timer[]; ended: number[] } {
  const ended: number[] = [];
  const after = timers.map((timer, i) => {
    if (timer.phase !== "running" || timer.due * 1000 > now) return timer;
    ended.push(i);
    return { ...timer, phase: "done" as const, ringing: true, clock: timer.clock + 1 };
  });
  return { timers: after, ended };
}

/** Stops the alarm: every ringing timer stays done, quietly. */
export function hush(timers: readonly Timer[]): Timer[] {
  return timers.map((timer) => (timer.ringing ? { ...timer, ringing: false } : timer));
}

/** The running timer that ends first, or -1. */
export function nextToEnd(timers: readonly Timer[]): number {
  let best = -1;
  timers.forEach((timer, i) => {
    if (timer.phase === "running" && (best < 0 || timer.due < timers[best].due)) best = i;
  });
  return best;
}

/** The soonest end of a running timer, in ms on the bar's clock; null when none runs. */
export function soonestEnd(timers: readonly Timer[]): number | null {
  const i = nextToEnd(timers);
  return i < 0 ? null : timers[i].due * 1000;
}

/** An alarm nobody stops goes quiet this long after the latest of its timers ran out. */
export const RING_FOR_MS = 3600 * 1000;

/** When the alarm goes quiet, in ms on the bar's clock: an hour after the latest ringing timer ran out; null if none rings. */
export function quietAt(timers: readonly Timer[]): number | null {
  let latest = -1;
  for (const timer of timers) if (timer.ringing && timer.due > latest) latest = timer.due;
  return latest < 0 ? null : latest * 1000 + RING_FOR_MS;
}

/** True while the alarm rings out loud; once its hour is over, the timers only wait for a press to clear the note. */
export function loud(timers: readonly Timer[], now: number): boolean {
  const until = quietAt(timers);
  return until !== null && now < until;
}

/** The ringing timer that ran out last, or -1: its picture shows on the note a quiet alarm leaves. */
export function lastToRing(timers: readonly Timer[]): number {
  let best = -1;
  timers.forEach((timer, i) => {
    if (timer.ringing && (best < 0 || timer.due >= timers[best].due)) best = i;
  });
  return best;
}

export function ringing(timers: readonly Timer[]): number[] {
  const out: number[] = [];
  timers.forEach((timer, i) => {
    if (timer.ringing) out.push(i);
  });
  return out;
}

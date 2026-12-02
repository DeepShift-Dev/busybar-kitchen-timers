// What each control does on each screen. Pure: it takes the state and an intent and gives the state after, with the
// effects main.ts carries out (a sound, a save, the alarm stopped, leaving), so every rule here is tested away from
// the bar.
//
//   Alarm        Start/Pause (on its way down) or Back stops it; OK and the wheel say "Press Start"
//   Time was up  an alarm nobody stopped went quiet after an hour: the first control only clears the note
//   Leave?       Back again leaves; anything else stays (and is used up, so a long press cannot go on to a reset)
//   Choose food  the wheel goes through the foods; Start/Pause or OK picks, held or not; Back keeps the old one
//   Timers       the wheel sets the time; Start/Pause starts, pauses, goes on or clears; OK next; holds as in input.ts
//   Reset card   for 5 s after a hold reset a timer under way, OK puts it back as it was
import type { Food } from "./foods.ts";
import type { Intent } from "./input.ts";
import { choose, hush, loud, press, reset, ringing, turn, type Timer } from "./kitchen.ts";
import type { Sound } from "./sound.ts";

/** timers: the timers themselves; food: choosing the focused one's food; leave: Back was pressed while one is under way. */
export type Mode = "timers" | "food" | "leave";

/** A timer just reset by a hold, as it was before: OK puts it back while the card shows. */
export interface Undo {
  readonly index: number;
  readonly timer: Timer;
}

export interface Controls {
  readonly timers: readonly Timer[];
  readonly focus: number;
  readonly mode: Mode;
  /** The food the wheel is on while choosing. */
  readonly choice: number;
  /** The reset bar while Start/Pause is held: 0, or the hold's step. */
  readonly holdStep: number;
  /** "Press Start" shows for a moment during the alarm. */
  readonly nudge: boolean;
  /** The wheel met a limit of the time: the digits stand 1 px that way for a moment (-1 or 1), else 0. */
  readonly edge: number;
  /** The reset card, while it shows. */
  readonly undo: Undo | null;
}

export type Effect =
  | { readonly kind: "sound"; readonly sound: Sound }
  /** The timers or the focus changed. */
  | { readonly kind: "save" }
  | { readonly kind: "hush" }
  /** "Press Start" came up: main takes it away after a moment. */
  | { readonly kind: "nudge" }
  /** The digits stand off by a pixel at a limit: main puts them back after a moment. */
  | { readonly kind: "edge" }
  /** The reset card came up: main takes it away after a while. */
  | { readonly kind: "undo" }
  /** The question before leaving came up: main takes it away after a moment. */
  | { readonly kind: "ask" }
  | { readonly kind: "leave" }
  /** The press under way has been answered: the rest of it does nothing. */
  | { readonly kind: "used" };

export interface Context {
  /** Now on the bar's clock, in ms. */
  readonly now: number;
  readonly foods: readonly Food[];
  /** The wheel is being spun fast. */
  readonly fast: boolean;
}

interface Result {
  readonly controls: Controls;
  readonly effects: Effect[];
}

const SAVE: Effect = { kind: "save" };
const USED: Effect = { kind: "used" };
const sound = (s: Sound): Effect => ({ kind: "sound", sound: s });

export function firstControls(timers: readonly Timer[], focus: number): Controls {
  return { timers, focus, mode: "timers", choice: 0, holdStep: 0, nudge: false, edge: 0, undo: null };
}

/** A timer ran out: the alarm takes the front from whatever screen or card was showing, and a hold under way is dropped. */
export function alarmStarts(c: Controls): Controls {
  return { ...c, mode: "timers", holdStep: 0, nudge: false, edge: 0, undo: null };
}

function withFocused(c: Controls, timer: Timer): Controls {
  return { ...c, timers: c.timers.map((t, i) => (i === c.focus ? timer : t)) };
}

/** Every ringing timer goes quiet and stays done; the first of them comes to the front. */
function stopAlarm(c: Controls): Result {
  const first = ringing(c.timers)[0];
  return { controls: { ...alarmStarts(c), timers: hush(c.timers), focus: first }, effects: [{ kind: "hush" }, SAVE, USED] };
}

function answerAlarm(c: Controls, intent: Intent): Result {
  if (intent.kind === "startDown" || intent.kind === "start" || intent.kind === "back") return stopAlarm(c);
  if (intent.kind === "letGo") return { controls: c, effects: [] };
  return { controls: { ...c, nudge: true }, effects: [{ kind: "nudge" }, USED] };
}

/** The note of an alarm that went quiet: any control clears it, and does nothing else. */
function clearNote(c: Controls, intent: Intent): Result {
  if (intent.kind === "letGo") return { controls: c, effects: [] };
  return stopAlarm(c);
}

function askToLeave(c: Controls, intent: Intent): Result {
  if (intent.kind === "back") return { controls: c, effects: [{ kind: "leave" }] };
  return { controls: { ...c, mode: "timers" }, effects: [USED] };
}

function chooseFood(c: Controls, intent: Intent, ctx: Context): Result {
  switch (intent.kind) {
    case "turn":
      return { controls: { ...c, choice: (c.choice + intent.delta + ctx.foods.length) % ctx.foods.length }, effects: [] };
    // No hold does anything else here, so a press held a moment too long still picks.
    case "start":
    case "ok":
    case "holdOk":
    case "holding":
    case "holdStart": {
      const picked = withFocused(c, choose(c.timers[c.focus], ctx.foods[c.choice]));
      return { controls: { ...picked, mode: "timers", holdStep: 0 }, effects: [sound("start"), SAVE, USED] };
    }
    case "back":
      return { controls: { ...c, mode: "timers" }, effects: [] };
    default:
      return { controls: c, effects: [] };
  }
}

/** A timer under way has time that a reset would lose. */
const underWay = (timer: Timer): boolean => timer.phase === "running" || timer.phase === "paused";

function useTimers(c: Controls, intent: Intent, ctx: Context): Result {
  const timer = c.timers[c.focus];
  switch (intent.kind) {
    case "turn": {
      const turned = turn(timer, intent.delta, ctx.fast, ctx.now);
      if (turned.limited) return { controls: { ...c, edge: intent.delta > 0 ? 1 : -1 }, effects: [sound("nope"), { kind: "edge" }] };
      return { controls: { ...withFocused(c, turned.timer), edge: 0 }, effects: [SAVE] };
    }
    case "start": {
      const cue = timer.phase === "running" ? "pause" : timer.phase === "done" ? "reset" : "start";
      return { controls: { ...withFocused(c, press(timer, ctx.now)), holdStep: 0 }, effects: [sound(cue), SAVE] };
    }
    case "ok":
      return { controls: { ...c, focus: (c.focus + 1) % c.timers.length }, effects: [SAVE] };
    case "holdOk": {
      const choice = Math.max(0, ctx.foods.findIndex((food) => food.name === timer.food.name));
      return { controls: { ...c, mode: "food", choice, holdStep: 0 }, effects: [] };
    }
    case "holding":
      return { controls: { ...c, holdStep: intent.step }, effects: [] };
    case "letGo":
      return { controls: { ...c, holdStep: 0 }, effects: [] };
    case "holdStart": {
      const after = { ...withFocused(c, reset(timer)), holdStep: 0 };
      // A reset that loses time under way can be taken back for a moment, rather than asked about first.
      if (underWay(timer)) return { controls: { ...after, undo: { index: c.focus, timer } }, effects: [sound("reset"), SAVE, { kind: "undo" }] };
      return { controls: after, effects: [sound("reset"), SAVE] };
    }
    case "back":
      // Nothing rings while the app is closed, and a paused timer never rings: Back asks first while one is under way.
      if (c.timers.some(underWay)) return { controls: { ...c, mode: "leave", holdStep: 0 }, effects: [{ kind: "ask" }] };
      return { controls: c, effects: [{ kind: "leave" }] };
    case "startDown":
      return { controls: c, effects: [] };
  }
}

/** OK on the reset card puts the timer back as it was, in front; anything else ends the card and does its own job. */
function undoReset(c: Controls, undo: Undo): Result {
  const timers = c.timers.map((t, i) => (i === undo.index ? undo.timer : t));
  return { controls: { ...c, timers, focus: undo.index, undo: null, holdStep: 0 }, effects: [sound("start"), SAVE, USED] };
}

/** One control used, on the screen that shows. */
export function control(c: Controls, intent: Intent, ctx: Context): Result {
  if (ringing(c.timers).length > 0) return loud(c.timers, ctx.now) ? answerAlarm(c, intent) : clearNote(c, intent);
  if (c.undo !== null) {
    if (intent.kind === "ok" || intent.kind === "holdOk") return undoReset(c, c.undo);
    if (intent.kind !== "letGo") c = { ...c, undo: null };
  }
  switch (c.mode) {
    case "leave":
      return askToLeave(c, intent);
    case "food":
      return chooseFood(c, intent, ctx);
    case "timers":
      return useTimers(c, intent, ctx);
  }
}

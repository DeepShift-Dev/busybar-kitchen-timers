// What a control means: the bar's input events turned into the app's intents. Pure, so the rules can be tested away
// from the bar.

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: "encoder" | "ok" | "start" | "back";
  readonly action: string;
  readonly delta?: number;
}

export type Intent =
  | { readonly kind: "turn"; readonly delta: number }
  /** Start/Pause on its way down: only the alarm answers to it, so it can never be lost there. */
  | { readonly kind: "startDown" }
  | { readonly kind: "start" }
  | { readonly kind: "ok" }
  | { readonly kind: "back" }
  /** OK held on purpose (OK_HOLD_STEPS): choose the food. */
  | { readonly kind: "holdOk" }
  /** Start/Pause held for a while, `step` of HOLD_STEPS: the reset bar fills. */
  | { readonly kind: "holding"; readonly step: number }
  /** Start/Pause held to the end: reset. */
  | { readonly kind: "holdStart" }
  /** Start/Pause let go before the end: nothing happens, the bar goes. */
  | { readonly kind: "letGo" };

/**
 * A hold of Start/Pause counts its steps: "long" comes 0.3 s after the press, then "repeat" every 0.15 s, so four
 * steps take 0.75 s. Long enough not to happen by chance, short enough not to feel slow. A press let go during the
 * first step was only a slow tap (wet hands in a kitchen), so it counts as one, and the bar shows from the second.
 */
export const HOLD_STEPS = 4;
/**
 * A hold of OK opens the food chooser at its third step, 0.6 s after the press: a press only a little slow (0.3 to
 * 0.6 s) is let go before that, and moves to the next timer as a tap does.
 */
export const OK_HOLD_STEPS = 3;

export interface Hold {
  readonly key: "start" | "ok" | null;
  readonly steps: number;
  /** The press has done its action; the rest of it is ignored. */
  readonly done: boolean;
}

export const NO_HOLD: Hold = { key: null, steps: 0, done: false };

/** The press under way has been answered: what is left of it (short, long, repeat, release) does nothing more. */
export function used(hold: Hold): Hold {
  return { ...hold, done: true };
}

/**
 * One event, read with the press under way. A button sends press, then short (let go within 0.3 s) or long and
 * repeats, then release. A press counts once: on short, or on release when it was held a little (a slow tap), or at
 * the end of a hold. A press that something has answered already (`used`) does nothing more.
 */
export function decode(event: InputEvent, hold: Hold): { intent: Intent | null; hold: Hold } {
  if (event.key === "encoder") return { intent: { kind: "turn", delta: event.delta ?? 0 }, hold };
  const key = event.key;
  const mine = hold.key === key && !hold.done;
  switch (event.action) {
    case "press": {
      const next: Hold = key === "start" || key === "ok" ? { key, steps: 0, done: false } : NO_HOLD;
      return { intent: key === "start" ? { kind: "startDown" } : null, hold: next };
    }
    case "short":
      // A press already answered on its way down is not answered again.
      if (key !== "back" && hold.key === key && hold.done) return { intent: null, hold: NO_HOLD };
      return { intent: { kind: key }, hold: NO_HOLD };
    case "long":
    case "repeat": {
      if (!mine) return { intent: null, hold };
      const steps = hold.steps + 1;
      if (key === "ok") return steps >= OK_HOLD_STEPS ? { intent: { kind: "holdOk" }, hold: { key, steps, done: true } } : { intent: null, hold: { key, steps, done: false } };
      if (steps >= HOLD_STEPS) return { intent: { kind: "holdStart" }, hold: { key, steps, done: true } };
      return { intent: steps > 1 ? { kind: "holding", step: steps } : null, hold: { key, steps, done: false } };
    }
    case "release": {
      if (key === "back" || !mine || hold.steps === 0) return { intent: null, hold: NO_HOLD };
      // OK let go before the chooser opened, or Start/Pause during the first step, was only a slow tap.
      if (key === "ok") return { intent: { kind: "ok" }, hold: NO_HOLD };
      return { intent: { kind: hold.steps === 1 ? "start" : "letGo" }, hold: NO_HOLD };
    }
    default:
      return { intent: null, hold };
  }
}

/**
 * Tells a quick spin of the wheel from single clicks: this many clicks one way within the window (about ten a
 * second) make it fast.
 */
const FAST_WINDOW_MS = 400;
const FAST_CLICKS = 4;

export interface Spin {
  /** Records a click (delta +1 or -1) at `now` in ms; true when the wheel is spun fast. */
  click(now: number, delta: number): boolean;
}

export function createSpin(): Spin {
  const times: number[] = [];
  let way = 0;
  return {
    click(now, delta) {
      if (delta !== way) times.length = 0;
      way = delta;
      times.push(now);
      while (now - times[0] > FAST_WINDOW_MS) times.shift();
      return times.length >= FAST_CLICKS;
    },
  };
}

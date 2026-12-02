// Which screen shows, from the state of the app: the alarm, the note of an alarm that went quiet, the first-launch
// cards, the question before leaving, the food being chosen, the card after a reset, or the timers. Pure, so the
// choice is tested away from the bar.
import { HELP, foodsBack, timersBack } from "./back.ts";
import type { Controls } from "./controls.ts";
import type { Food } from "./foods.ts";
import { alarmFront, foodFront, hintFront, leaveFront, quietFront, timerFront, undoFront, untilMarkChange } from "./front.ts";
import type { Card } from "./hints.ts";
import { loud, msLeft, ringing } from "./kitchen.ts";
import type { Element } from "./screen.ts";
import { HOUR, untilChange } from "./time.ts";

export interface AppState extends Controls {
  /** Now on the bar's clock, in ms. */
  readonly now: number;
  /** The foods to choose from. */
  readonly foods: readonly Food[];
  /** The first-launch card showing, if one is. */
  readonly card: Card | null;
  /** The alarm's ring count: with several timers done, the picture takes each one's turn by it. */
  readonly ring: number;
  /** The bar's address on the home network, where your own foods are typed; null until known. */
  readonly address: string | null;
}

/** Both displays, as they should be now. */
export function compose(state: AppState): Element[] {
  const { timers, focus, now } = state;
  const view = { timers, focus, now, holdStep: state.holdStep, edge: state.edge };
  const done = ringing(timers);
  const timer = timers[focus];
  if (done.length > 0 && loud(timers, now)) return [...alarmFront(view, done, Math.max(0, state.ring), state.nudge), ...timersBack(timers, focus, now, HELP.alarm)];
  if (done.length > 0) return [...quietFront(view), ...timersBack(timers, focus, now, HELP.quiet)];
  if (state.card !== null) return [...hintFront(state.card), ...timersBack(timers, focus, now, HELP[timer.phase])];
  switch (state.mode) {
    case "leave": {
      const running = timers.some((t) => t.phase === "running");
      return [...leaveFront(timers), ...timersBack(timers, focus, now, running ? HELP.leave : HELP.leavePaused)];
    }
    case "food": {
      const choice = state.foods[state.choice];
      return [...foodFront(view, choice), ...foodsBack(state.foods, state.choice, timer.food.name, state.address)];
    }
    case "timers":
      if (state.undo !== null) return [...undoFront(timers[state.undo.index]), ...timersBack(timers, focus, now, HELP.undo)];
      return [...timerFront(view), ...timersBack(timers, focus, now, HELP[timer.phase])];
  }
}

/**
 * In how many ms the front display next changes by itself, or null when it is still: the focused timer's time while it
 * runs, the hours since a done one ended, and the marks of running timers blinking near their ends. Everything else
 * counts on the bar's own clocks.
 */
export function nextRedraw(state: AppState): number | null {
  const done = ringing(state.timers).length > 0;
  const plain = state.card === null && !(state.mode === "timers" && state.undo !== null);
  // The marks show with the alarm, its quiet note, the timers and the food chooser.
  const marks = done || (plain && state.mode !== "leave");
  let wait: number | null = null;
  const sooner = (ms: number): void => {
    if (wait === null || ms < wait) wait = ms;
  };
  if (marks) {
    for (const timer of state.timers) {
      const left = msLeft(timer, state.now);
      if (timer.phase === "running" && left > 0) sooner(untilMarkChange(left));
    }
  }
  if (!done && plain && state.mode === "timers") {
    const timer = state.timers[state.focus];
    if (timer.phase === "running") sooner(untilChange(msLeft(timer, state.now)));
    if (timer.phase === "done") {
      const ago = state.now - timer.due * 1000;
      sooner(HOUR * 1000 - (ago % (HOUR * 1000)));
    }
  }
  return wait;
}

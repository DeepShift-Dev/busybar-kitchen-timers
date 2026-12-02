// The first-launch tips: short cards, each one control and what it does. They follow each other
// by themselves, and a control moves on to the next card at once and does nothing else, so no card is skipped by
// accident; a turn of the wheel counts once. Back puts them away and stays in the app. They count as seen once the last
// card shows or Back puts them away; stopped any other way (the alarm, leaving), they show again at the next launch.
// The Show tips setting can ask for them at every launch.
import type { Button } from "./buttons.ts";
import { markHintSeen, type Report } from "./store.ts";
import { createTimer } from "./timer.ts";

/** A hint card: which button it pictures (and how: turned, pressed, held), the control, and what it does. */
export interface Card {
  readonly button: Button;
  readonly control: string;
  readonly does: string;
}

export const CARDS: readonly Card[] = [
  { button: "turn", control: "Turn the wheel", does: "sets the time" },
  { button: "start", control: "Start", does: "starts, pauses" },
  { button: "holdStart", control: "Hold Start", does: "resets a timer" },
  { button: "ok", control: "OK", does: "next timer" },
  { button: "hold", control: "Hold OK", does: "choose the food" },
  { button: "start", control: "Start or Back", does: "stop the alarm" },
];

/** How long each card stays when no control moves it on. */
export const CARD_MS = 2600;
/**
 * A wheel turn this soon after a card came up does not move it on: one turn of the wheel sends several steps, and the
 * rest of a turn that moved on one card must not skip the next.
 */
export const TURN_GUARD_MS = 600;

export interface Hints {
  /** Shows the cards from the first. */
  start(): void;
  /** A control used while a card shows: the next card, or the end after the last. A turn too soon counts for nothing. */
  step(turn: boolean): void;
  /** Back: puts them away, as seen. */
  end(): void;
  /** Puts them away without counting them as seen (the alarm took the front). */
  stop(): void;
  /** True once they have started at this launch. */
  readonly started: boolean;
  /** The card showing, or null. */
  readonly card: Card | null;
}

/** `changed` is called whenever the card showing changes by itself; `report` hears of a failed write. */
export function createHints(changed: () => void, report: Report, now: () => number = Date.now): Hints {
  const timer = createTimer();
  let index = -1;
  let shownAt = 0;
  let started = false;

  const stop = (): void => {
    index = -1;
    timer.cancel();
  };

  const next = (): void => {
    if (index + 1 < CARDS.length) {
      index += 1;
      shownAt = now();
      if (index === CARDS.length - 1) markHintSeen(report);
      timer.start(CARD_MS, next);
    } else {
      stop();
    }
    changed();
  };

  return {
    start() {
      started = true;
      index = -1;
      next();
    },
    step(turn) {
      if (index < 0) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      next();
    },
    end() {
      if (index < 0) return;
      stop();
      markHintSeen(report);
    },
    stop() {
      if (index >= 0) stop();
    },
    get started() {
      return started;
    },
    get card() {
      return index < 0 ? null : CARDS[index];
    },
  };
}

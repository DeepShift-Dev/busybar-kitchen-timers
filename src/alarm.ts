// The alarm: a kitchen bell on a steady beat until Start/Pause or Back answers it. Nobody may be in the kitchen to hear
// it, so after a few minutes it rings less often; an hour after the last of its timers ran out, main.ts stops it and
// the display leaves a note of when the time was up. The bell rings whatever the Sounds setting says (sound.ts).
import type { Player } from "./sound.ts";
import { createTimer } from "./timer.ts";

/** The beat of the bell, the same as the length of the food's ring animation (tools/make_art.py). */
export const RING_EVERY_MS = 2400;
/** After this long, a ring every RING_LATER_MS. */
const OFTEN_FOR_MS = 3 * 60 * 1000;
const RING_LATER_MS = 20 * 1000;

export interface Alarm {
  /** Starts ringing, from the first ring, unless it rings already. */
  start(): void;
  /** Stops ringing and the bell that sounds. */
  stop(): void;
  readonly on: boolean;
  /** How many times it has rung since it started: the display takes each done timer's turn by it. */
  readonly rings: number;
}

/** `ring` draws each ring. */
export function createAlarm(player: Player, ring: () => void): Alarm {
  const timer = createTimer();
  let on = false;
  let rings = 0;
  let since = 0;

  const next = (): void => {
    rings += 1;
    player.play("ring");
    ring();
    // Counted from the start, so the beat does not drift from the animation's.
    const elapsed = Date.now() - since;
    let wait = elapsed < OFTEN_FOR_MS ? RING_EVERY_MS - (elapsed % RING_EVERY_MS) : RING_LATER_MS;
    if (wait < RING_EVERY_MS / 4) wait += RING_EVERY_MS;
    timer.start(wait, next);
  };

  return {
    start() {
      if (on) return;
      on = true;
      rings = -1;
      since = Date.now();
      next();
    },
    stop() {
      on = false;
      timer.cancel();
      player.stop();
    },
    get on() {
      return on;
    },
    get rings() {
      return rings;
    },
  };
}

// How far the BUSY Bar's own clock is ahead of the app's.
//
// A countdown element is counted by the BUSY Bar on its own clock; the app's timers, and with them its bell and the
// front display's time, run on the clock behind Date.now(). The two normally agree, but nothing makes them: when
// they do not, a countdown on the back display would change its numbers apart from the front's and run out before
// or after the bell. So the app measures the difference once, when it starts, and keeps every time on the bar's clock.
//
// The BUSY Bar tells its time in whole seconds, so the app asks again and again until the second changes: at that
// moment the bar's clock stands at a whole second, and the difference is known to about the time between two answers.
import { barSeconds } from "./bar.ts";
import { createTimer } from "./timer.ts";

const ASK_EVERY_MS = 100;
/** A second has changed by then, with room to spare; the measuring gives up after this many answers. */
const MOST_ANSWERS = 16;

const wait = (ms: number): Promise<void> => new Promise((done) => createTimer().start(ms, done));

/** The BUSY Bar's clock minus the app's, in ms; 0 when it cannot be measured. */
export async function measureSkew(): Promise<number> {
  let last = await barSeconds();
  if (last === null) return 0;
  let before = Date.now();
  for (let i = 0; i < MOST_ANSWERS; i += 1) {
    await wait(ASK_EVERY_MS);
    const now = await barSeconds();
    const after = Date.now();
    if (now === null) return 0;
    if (now !== last) {
      // The second changed between the last two answers: take the middle of them for that moment.
      return now * 1000 - (before + after) / 2;
    }
    last = now;
    before = after;
  }
  return 0;
}

// The app's sounds, made by tools/make_sounds.py.
import { play, stopSound } from "./bar.ts";

/** ring: the alarm's kitchen bell, again and again until stopped; start, pause and reset; nope: the wheel at a limit. */
export type Sound = "ring" | "start" | "pause" | "reset" | "nope";

/** How long each sound lasts, in ms: the lengths tools/make_sounds.py prints. */
const LASTS: Record<Sound, number> = { ring: 1300, start: 180, pause: 180, reset: 220, nope: 140 };
/** A sound this close to its end is left to end: a stop that comes too late is refused. */
const NEARLY_OVER_MS = 80;

export interface Player {
  /** Plays a sound: the alarm's bell always, the others only while the Sounds setting is on. */
  play(sound: Sound): void;
  /** Stops the sound, if one is still playing. */
  stop(): void;
}

export function createPlayer(app: string, enabled: () => boolean, report: (err: unknown) => void): Player {
  /** When the sound that plays now ends, in ms since 1970. */
  let until = 0;
  /** A sound that fails fails again at the next ring: said once, until one plays. */
  let failing = false;
  return {
    play(sound) {
      // The Sounds setting covers the button sounds; the alarm always rings, at the bar's own volume.
      if (sound !== "ring" && !enabled()) return;
      until = Date.now() + LASTS[sound];
      play(app, `sounds/${sound}.snd`).then(
        () => {
          failing = false;
        },
        (err: unknown) => {
          if (!failing) report(err);
          failing = true;
        },
      );
    },
    stop() {
      // The BUSY Bar refuses a stop when no sound plays: ask only while one does.
      if (Date.now() >= until - NEARLY_OVER_MS) return;
      until = 0;
      void stopSound().catch(() => undefined);
    },
  };
}

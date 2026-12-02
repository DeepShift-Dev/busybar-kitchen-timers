// The app's settings, with the defaults used until the BUSY Bar answers. They are read again every few seconds, so a
// change made in the BUSY Bar's web page shows while the app is open.
import { settings } from "./bar.ts";
import { createTimer } from "./timer.ts";

export interface Config {
  /** The names typed in the web page, as typed: "Lasagne 45, Soup 20" (foods.ts reads them). */
  readonly names: string;
  /** After a while untouched, the front display shows the timer that finishes next. */
  readonly follow: boolean;
  /** The button sounds (the alarm always rings). */
  readonly sound: boolean;
  /** Show tips: Always shows the first-launch tips at every launch; Once (the default) only the first time. */
  readonly tipsAlways: boolean;
}

export const DEFAULTS: Config = { names: "", follow: true, sound: true, tipsAlways: false };

export function readConfig(values: Record<string, unknown>): Config {
  return {
    names: typeof values.names === "string" ? values.names : DEFAULTS.names,
    follow: values.follow !== false,
    sound: values.sound !== false,
    tipsAlways: values.show_tips === "always",
  };
}

export function sameConfig(a: Config, b: Config): boolean {
  return a.names === b.names && a.follow === b.follow && a.sound === b.sound && a.tipsAlways === b.tipsAlways;
}

/** How often the settings are read again: each read is one small request to the bar itself. */
const READ_EVERY_MS = 4000;

/**
 * Reads the settings now and every few seconds, and calls `use` with them whenever they change (the defaults are in
 * use until then). `first` runs once, after the first read, with what it read: the defaults when it failed. Returns
 * the function that stops it.
 */
export function watchConfig(app: string, use: (config: Config) => void, report: (err: unknown) => void, first: (config: Config) => void): () => void {
  const read = createTimer();
  let current = DEFAULTS;
  let stopped = false;
  let failing = false;
  let firstDone = false;

  const readNow = async (): Promise<void> => {
    try {
      const loaded = readConfig(await settings(app));
      failing = false;
      if (!stopped && !sameConfig(current, loaded)) {
        current = loaded;
        use(loaded);
      }
    } catch (err) {
      // Said once, not every few seconds: the defaults stay in use meanwhile.
      if (!failing) report(err);
      failing = true;
    } finally {
      if (!firstDone && !stopped) {
        firstDone = true;
        first(current);
      }
      if (!stopped) read.start(READ_EVERY_MS, () => void readNow());
    }
  };

  void readNow();
  return () => {
    stopped = true;
    read.cancel();
  };
}

// Kitchen Timers: up to four named timers at once on a BUSY Bar. The alarm says which one is done.
//
//   Timers       wheel: set or change the time   Start: start, pause, go on   OK: next timer
//                hold OK: choose the food   hold Start: reset (OK undoes it for 5 s)
//                Back: leave (asks first while one is under way)
//   Alarm        Start or Back: stop it (the other timers keep going); after an hour it goes quiet and leaves a
//                note of when the time was up, which the first control clears
//   Choose food  wheel: go through the foods   Start or OK: pick   Back: keep the old one
//   Tips         each control moves on one card; Back puts them away
//
// This file only wires the parts together: the state, the controls (controls.ts decides what they do), the clocks
// that run timers out, and when to draw.
import manifest from "./appmeta/manifest.json";
import { createAlarm } from "./alarm.ts";
import { address, clear, draw } from "./bar.ts";
import { DEFAULTS, watchConfig, type Config } from "./config.ts";
import { alarmStarts, control, firstControls, type Controls, type Effect } from "./controls.ts";
import { foodList, type Food } from "./foods.ts";
import { compose, nextRedraw } from "./frame.ts";
import { createHints } from "./hints.ts";
import { NO_HOLD, createSpin, decode, used, type Hold } from "./input.ts";
import { expire, nextToEnd, quietAt, ringing, soonestEnd } from "./kitchen.ts";
import { createScreen } from "./screen.ts";
import { measureSkew } from "./skew.ts";
import { createPlayer } from "./sound.ts";
import { createSaver, hintSeen, loadKitchen } from "./store.ts";
import { createTimer } from "./timer.ts";

const APP = manifest.id;

/** The status lights blink in this colour with every ring. */
const ALARM_LED = "#FF4010FF";
/** How long "Press Start" shows when another control is used during the alarm. */
const NUDGE_MS = 1500;
/** How long the question before leaving waits for a second Back. */
const LEAVE_MS = 4000;
/** How long the digits stand off by a pixel when the wheel meets a limit. */
const EDGE_MS = 180;
/** How long the card after a reset offers OK: undo. */
const UNDO_MS = 5000;
/** Untouched this long, the front display moves to the timer that finishes next (a setting). */
const FOLLOW_MS = 20000;
/** A redraw for a change of the time is asked a little after the change, never before it. */
const LATE_MS = 5;

function main(): void {
  const report = (err: unknown): void => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  const saved = loadKitchen(report);
  let controls: Controls = firstControls(saved.timers, saved.focus);
  let hold: Hold = NO_HOLD;
  let config: Config = DEFAULTS;
  let foods: Food[] = foodList(config.names);
  /** The bar's clock minus the app's, in ms (skew.ts); 0 until measured. */
  let skew = 0;
  let stopped = false;
  /** A control has been used since launch: tips that the settings ask for later do not start any more. */
  let touched = false;
  /** The bar's address on the home network, for where to type your own foods; null until known. */
  let barAddress: string | null = null;

  const now = (): number => Date.now() + skew;
  const screen = createScreen({ draw: (elements, led) => draw(APP, elements, led), clear: (ids) => clear(APP, ids) }, report);
  const player = createPlayer(APP, () => config.sound, report);
  const spin = createSpin();
  const saver = createSaver(() => ({ timers: controls.timers, focus: controls.focus }), report);
  const endDelay = createTimer();
  const redrawDelay = createTimer();
  const followDelay = createTimer();
  const leaveDelay = createTimer();
  const nudgeDelay = createTimer();
  const edgeDelay = createTimer();
  const undoDelay = createTimer();
  const quietDelay = createTimer();

  const hints = createHints(() => render(), report);
  const alarm = createAlarm(player, () => render(ALARM_LED));

  const render = (led?: string): void => {
    if (stopped) return;
    const state = { ...controls, now: now(), foods, card: hints.card, ring: alarm.rings, address: barAddress };
    screen.show(compose(state), led);
    const wait = nextRedraw(state);
    if (wait === null) redrawDelay.cancel();
    else redrawDelay.start(wait + LATE_MS, () => render());
  };

  /**
   * Runs out every timer whose time is up (it rings) and watches for the next end. The alarm rings until an hour after
   * the last of its timers ran out, then goes quiet, and the timers wait for a press to clear the note.
   */
  const watchEnds = (): void => {
    if (stopped) return;
    const result = expire(controls.timers, now());
    if (result.ended.length > 0) {
      controls = alarmStarts({ ...controls, timers: result.timers });
      hold = used(hold);
      saver.save();
    }
    // The alarm takes the front from the tips; not seen to the end, they show again at the next launch.
    if (ringing(controls.timers).length > 0) hints.stop();
    const quiet = quietAt(controls.timers);
    if (quiet !== null && now() < quiet) {
      alarm.start();
      quietDelay.start(quiet - now(), () => {
        alarm.stop();
        render();
      });
    } else {
      quietDelay.cancel();
      if (alarm.on) alarm.stop();
    }
    const end = soonestEnd(controls.timers);
    if (end === null) endDelay.cancel();
    else
      endDelay.start(Math.max(0, end - now()), () => {
        watchEnds();
        render();
      });
  };

  /** Untouched for a while: show the timer that finishes next, unless the one in front is counting. */
  const follow = (): void => {
    const timer = controls.timers[controls.focus];
    if (!config.follow || controls.mode !== "timers" || ringing(controls.timers).length > 0) return;
    if (timer.phase === "running" || timer.phase === "paused") return;
    const next = nextToEnd(controls.timers);
    if (next < 0 || next === controls.focus) return;
    controls = { ...controls, focus: next };
    saver.save();
    render();
  };

  const leave = (): void => {
    stopped = true;
    for (const delay of [endDelay, redrawDelay, followDelay, leaveDelay, nudgeDelay, edgeDelay, undoDelay, quietDelay]) delay.cancel();
    hints.stop();
    alarm.stop();
    stopWatching();
    saver.flush();
    screen.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    createTimer().start(0, unbind);
  };

  const carryOut = (effect: Effect): void => {
    switch (effect.kind) {
      case "sound":
        player.play(effect.sound);
        break;
      case "save":
        saver.save();
        break;
      case "hush":
        alarm.stop();
        break;
      case "nudge":
        nudgeDelay.start(NUDGE_MS, () => {
          controls = { ...controls, nudge: false };
          render();
        });
        break;
      case "edge":
        edgeDelay.start(EDGE_MS, () => {
          controls = { ...controls, edge: 0 };
          render();
        });
        break;
      case "undo":
        undoDelay.start(UNDO_MS, () => {
          controls = { ...controls, undo: null };
          render();
        });
        break;
      case "ask":
        leaveDelay.start(LEAVE_MS, () => {
          if (controls.mode === "leave") controls = { ...controls, mode: "timers" };
          render();
        });
        break;
      case "used":
        hold = used(hold);
        break;
      case "leave":
        leave();
        break;
    }
  };

  const unbind = listen("input", (event) => {
    if (stopped) return;
    const decoded = decode(event, hold);
    hold = decoded.hold;
    const intent = decoded.intent;
    if (intent === null) return;
    touched = true;
    // Firmware 1.3.1 clears the app's elements on a short Back: start from a clean display.
    if (intent.kind === "back") screen.reset();
    followDelay.start(FOLLOW_MS, follow);
    // A timer due this very moment rings before the press is read: a late tick must not turn the alarm into a pause.
    watchEnds();
    if (hints.card !== null) {
      // A tip showing: each control moves on one card and does nothing else (the rest of a press included); Back
      // puts the tips away and stays in the app.
      if (intent.kind === "back") hints.end();
      else if (intent.kind === "turn") hints.step(true);
      else if (intent.kind !== "letGo") {
        hints.step(false);
        hold = used(hold);
      }
      render();
      return;
    }
    const before = controls.mode;
    const fast = intent.kind === "turn" && spin.click(Date.now(), intent.delta);
    const result = control(controls, intent, { now: now(), foods, fast });
    controls = result.controls;
    if (controls.mode !== "leave" && before === "leave") leaveDelay.cancel();
    result.effects.forEach(carryOut);
    watchEnds();
    render();
  });

  const stopWatching = watchConfig(
    APP,
    (loaded) => {
      config = loaded;
      foods = foodList(config.names);
      controls = { ...controls, choice: Math.min(controls.choice, foods.length - 1) };
      render();
    },
    report,
    (first) => {
      // Show tips: Always. Settings that could not be read count as Once, the default.
      if (first.tipsAlways && !hints.started && !touched && ringing(controls.timers).length === 0) hints.start();
    },
  );

  // Timers that ran out while the app was closed ring now (if less than an hour ago); otherwise the tips come first
  // on a first launch, so the first frame drawn is a card.
  watchEnds();
  if (!hintSeen(report) && ringing(controls.timers).length === 0) hints.start();
  render();
  followDelay.start(FOLLOW_MS, follow);
  void address()
    .then((ip) => {
      if (stopped || ip === null) return;
      barAddress = ip;
      render();
    })
    .catch(() => undefined);
  void measureSkew()
    .then((measured) => {
      if (stopped) return;
      skew = measured;
      watchEnds();
      render();
    })
    .catch(report);
}

main();

// What the app remembers between launches: the four timers (a running one by its end on the bar's clock, so it goes
// on counting while the app is closed), which one is in front, and whether the hints were shown.
//
// The app can be stopped from outside at any moment (another app, a BUSY session, a restart) and gets no word of it,
// so every change is written at once; but every write rewrites the bar's flash, so writes come at most once a second.
// A failed read or write is reported, never thrown, and what is read is checked before it is used.
import { PICTURES, type Picture } from "./art.ts";
import { FIRST_FOODS, NAME_MAX, PRESETS, type Food } from "./foods.ts";
import { readyTimer, type Phase, type Timer } from "./kitchen.ts";
import { LONGEST, SHORTEST } from "./time.ts";
import { createTimer } from "./timer.ts";

const KEY = "kitchen";
const HINT = "hint";
const VERSION = 1;

export interface Saved {
  readonly timers: readonly Timer[];
  readonly focus: number;
}

/** A timer as saved: short names, as every write rewrites the store. */
interface Row {
  n: string;
  p: string;
  f: number;
  s: number;
  ph: string;
  d: number;
  l: number;
  r: number;
}

const PHASES: Record<string, Phase> = { g: "ready", r: "running", p: "paused", d: "done" };
const CODES: Record<Phase, string> = { ready: "g", running: "r", paused: "p", done: "d" };

/** Where a failure to read or write the bar's storage is told: main's reporter, which names the app. */
export type Report = (err: unknown) => void;

export function firstTimers(): Timer[] {
  return FIRST_FOODS.map((name) => readyTimer(PRESETS.find((food) => food.name === name) ?? PRESETS[0]));
}

const inRange = (n: unknown, low: number, high: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= low && n <= high;

/** One saved timer, checked; null when anything about it does not make sense. */
export function fromRow(row: Partial<Row>): Timer | null {
  const phase = PHASES[String(row.ph)];
  const picture = PICTURES.find((p) => p === row.p);
  if (phase === undefined || picture === undefined) return null;
  if (typeof row.n !== "string" || row.n === "" || row.n.length > NAME_MAX) return null;
  if (!inRange(row.s, SHORTEST, LONGEST) || !inRange(row.f, SHORTEST, LONGEST)) return null;
  const food: Food = { name: row.n, picture: picture as Picture, seconds: row.f };
  const timer = readyTimer(food, row.s);
  switch (phase) {
    case "ready":
      return timer;
    case "running":
    case "done":
      if (!inRange(row.d, 1, 2 ** 40)) return null;
      return { ...timer, phase, due: row.d, ringing: phase === "done" && row.r === 1 };
    case "paused":
      if (!inRange(row.l, 0, LONGEST * 1000)) return null;
      return { ...timer, phase, left: row.l };
  }
}

export function toRow(timer: Timer): Row {
  return {
    n: timer.food.name,
    p: timer.food.picture,
    f: timer.food.seconds,
    s: timer.set,
    ph: CODES[timer.phase],
    d: timer.due,
    l: Math.round(timer.left),
    r: timer.ringing ? 1 : 0,
  };
}

/** The saved timers, checked one by one (a timer that does not make sense starts afresh); a first launch's if none. */
export function loadKitchen(report: Report): Saved {
  const first = firstTimers();
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return { timers: first, focus: 0 };
    const saved = JSON.parse(text) as { v?: unknown; t?: unknown; f?: unknown };
    if (saved.v !== VERSION || !Array.isArray(saved.t)) return { timers: first, focus: 0 };
    const rows = saved.t as Partial<Row>[];
    const timers = first.map((fresh, i) => (typeof rows[i] === "object" && rows[i] !== null ? (fromRow(rows[i]) ?? fresh) : fresh));
    return { timers, focus: inRange(saved.f, 0, timers.length - 1) ? saved.f : 0 };
  } catch (err) {
    report(err);
    return { timers: first, focus: 0 };
  }
}

export function saveKitchen(saved: Saved, report: Report): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, f: saved.focus, t: saved.timers.map(toRow) }));
  } catch (err) {
    report(err);
  }
}

/** Whether the hints were shown already. Should storage fail, they count as shown: better none than every time. */
export function hintSeen(report: Report): boolean {
  try {
    return localStorage.getItem(HINT) !== null;
  } catch (err) {
    report(err);
    return true;
  }
}

export function markHintSeen(report: Report): void {
  try {
    localStorage.setItem(HINT, "1");
  } catch (err) {
    report(err);
  }
}

/** The fewest ms between two writes. */
const WRITE_GAP_MS = 1000;

export interface Saver {
  /** Writes now, or as soon as a second has passed since the last write. */
  save(): void;
  /** Writes what is waiting now, if anything is. */
  flush(): void;
}

/** `snapshot` gives what to write at the moment of writing, so a delayed write is always the newest. */
export function createSaver(snapshot: () => Saved, report: Report): Saver {
  const later = createTimer();
  let lastWrite = 0;
  let written = "";

  const write = (): void => {
    later.cancel();
    const now = snapshot();
    const text = JSON.stringify(now.timers.map(toRow)) + now.focus;
    lastWrite = Date.now();
    if (text === written) return;
    written = text;
    saveKitchen(now, report);
  };

  return {
    save() {
      const wait = lastWrite + WRITE_GAP_MS - Date.now();
      if (wait <= 0) write();
      else if (!later.pending) later.start(wait, write);
    },
    flush() {
      if (later.pending) write();
    },
  };
}

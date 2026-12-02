// Times as the displays write them, and the steps the wheel takes. Pure, so they can be tested away from the bar.

export const MINUTE = 60;
export const HOUR = 3600;
/** The shortest and longest time a timer can be set to, in seconds. */
export const SHORTEST = 30;
export const LONGEST = 12 * HOUR;

const two = (n: number): string => (n < 10 ? `0${n}` : String(n));

/**
 * The time on the front display, from the seconds left (whole, rounded up): "08:42" under an hour, as the BUSY
 * Bar's own clocks write it, and "1h 25m" from an hour up, where seconds would only flicker. The minutes of a long
 * time are rounded up too, so it reads "1h 00m" until the last hour begins.
 */
export function frontTime(seconds: number): string {
  const s = Math.max(0, seconds);
  if (s < HOUR) return `${two(Math.floor(s / MINUTE))}:${two(s % MINUTE)}`;
  const minutes = Math.ceil(s / MINUTE);
  return `${Math.floor(minutes / 60)}h ${two(minutes % 60)}m`;
}

/** A still time on the back display, as the BUSY Bar's countdowns write it: "07:00", or "01:30:00" from an hour. */
export function stillTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / HOUR);
  const rest = `${two(Math.floor((s % HOUR) / MINUTE))}:${two(s % MINUTE)}`;
  return h > 0 ? `${two(h)}:${rest}` : rest;
}

/** How many ms after `leftMs` is measured the front display's time next changes (see frontTime). */
export function untilChange(leftMs: number): number {
  if (leftMs <= 0) return 0;
  const seconds = Math.ceil(leftMs / 1000);
  if (seconds <= HOUR) return leftMs - (seconds - 1) * 1000;
  const minutes = Math.ceil(seconds / MINUTE);
  // The text changes when the minutes rounded up drop by one, or when the last hour begins and seconds appear.
  return leftMs - Math.max(HOUR, (minutes - 1) * MINUTE) * 1000;
}

/** One click of the wheel, in seconds: finer for short times, coarser for long ones. */
export function stepAt(seconds: number): number {
  if (seconds < 10 * MINUTE) return 30;
  if (seconds < HOUR) return MINUTE;
  if (seconds < 3 * HOUR) return 5 * MINUTE;
  return 15 * MINUTE;
}

/** A fast spin of the wheel goes this many clicks' worth at a time. */
export const FAST_FACTOR = 5;

export interface Stepped {
  readonly seconds: number;
  /** True when the time could not move that way: it is at the shortest or longest already. */
  readonly limited: boolean;
}

/**
 * The time after a click (`delta` +1 or -1), within `shortest` and LONGEST. Going down takes the step of the time just
 * below, so up then down comes back to the same time across a change of step (10:00 down is 9:30, 9:30 up is 10:00).
 */
export function stepTime(seconds: number, delta: number, fast: boolean, shortest = SHORTEST): Stepped {
  const clicks = fast ? FAST_FACTOR : 1;
  let next = seconds;
  for (let i = 0; i < clicks; i += 1) next = delta > 0 ? next + stepAt(next) : next - stepAt(next - 1);
  const bounded = Math.min(LONGEST, Math.max(shortest, next));
  const stuck = delta > 0 ? seconds >= LONGEST : seconds <= shortest;
  return { seconds: stuck ? seconds : bounded, limited: stuck };
}

/**
 * A time of day in the bar's own time zone, as the note of a quiet alarm writes it: "5:32pm". The app has no 12- or
 * 24-hour setting, so it writes 12-hour time, with no space before pm to keep it short.
 */
export function clockTime(ms: number): string {
  const at = new Date(ms);
  const hours = at.getHours();
  return `${hours % 12 === 0 ? 12 : hours % 12}:${two(at.getMinutes())}${hours < 12 ? "am" : "pm"}`;
}

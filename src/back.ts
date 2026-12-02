// The back display (160x80, grey; its right 12 px are the bar's status bar): the cook's list. All four timers, each
// with its picture, name, state and time (the bar's own clocks count the running ones), the focused one marked,
// and up to three help lines that say what the controls do now. While a food is being chosen, the foods to choose
// from, and where to type your own.
import { BACK_PICTURES } from "./art.ts";
import { DIM, FAINT, SOFT, WHITE, countdown, line, picture, rect, text } from "./elements.ts";
import type { Food } from "./foods.ts";
import { loud, msLeft, type Timer } from "./kitchen.ts";
import type { Element } from "./screen.ts";
import { stillTime } from "./time.ts";
import { boldWidth } from "./widths.ts";

/** Four rows of 14 px leave room for three help lines below: the 14 px pictures have clear rows above and below. */
const ROW_H = 14;
const ROWS = 4;
const MARK_W = 2;
const PIC_X = 4;
const NAME_X = 22;
const NAME_ROOM = 60;
/** The state's word starts here; the time ends at RIGHT, as far as the status bar allows. */
export const WORD_X = 84;
export const RIGHT = 146;
/** The widest time the bar's countdown draws: HH:MM:SS. */
export const WIDEST_COUNTDOWN = 27;
/** Bold capitals on rows y+3 to y+9 of a row from y+1; small text and the clocks' digits end on the same row. */
const NAME_DY = 1;
const SMALL_DY = 3;
const RULE_Y = ROWS * ROW_H;
/** The help lines: small capitals on rows 58 to 62, 66 to 70 and 74 to 78. */
const HELP_Y = [56, 64, 72];

/** What the controls do now: up to three lines of capitals, each pair "CONTROL: ACTION", three spaces between pairs. */
export type Help = readonly string[];

/** The holds on every timer, and Back: the second and third lines under the timers. */
const HOLDS = "HOLD START: RESET   HOLD OK: FOOD";
const LEAVE = "BACK: LEAVE";

export const HELP = {
  ready: ["START: GO   OK: NEXT   TURN: TIME", HOLDS, LEAVE],
  running: ["START: PAUSE   OK: NEXT   TURN: TIME", HOLDS, LEAVE],
  paused: ["START: GO ON   OK: NEXT   TURN: TIME", HOLDS, LEAVE],
  done: ["START: CLEAR   OK: NEXT   TURN: TIME", HOLDS, LEAVE],
  /** The card after a reset: OK, held or not, puts the timer back. */
  undo: ["START: GO   OK: UNDO   TURN: TIME", `HOLD START: RESET   ${LEAVE}`],
  alarm: ["START: STOP   BACK: STOP", "THE OTHER TIMERS KEEP GOING"],
  /** The note an alarm leaves when it went quiet after an hour. */
  quiet: ["ANY BUTTON OR TURN: CLEAR", "THE ALARM RANG FOR AN HOUR"],
  leave: ["START: STAY   OK: STAY   TURN: STAY", LEAVE, "TIMERS RING ONLY WHILE OPEN"],
  leavePaused: ["START: STAY   OK: STAY   TURN: STAY", LEAVE, "PAUSED TIMERS WON'T RING"],
} as const satisfies Record<string, Help>;

/** Choosing a food: what the controls do, and where your own foods are typed (the bar's own address, when known). */
export function pickHelp(keep: string, address: string | null): Help {
  return ["START: PICK   OK: PICK   TURN: CHOOSE", `BACK: KEEP ${keep.toUpperCase()}`, `YOUR OWN FOODS: ${address === null ? "THE BAR'S WEB PAGE" : `${address} > APPS`}`];
}

function help(lines: Help): Element[] {
  return [rect("b-rule", 0, RULE_Y, RIGHT + 2, 1, FAINT, "back"), ...lines.map((value, i) => text(`b-help${i}`, value, "small", SOFT, 1, HELP_Y[i], "back"))];
}

function mark(row: number): Element {
  return rect("b-mark", 0, row * ROW_H + 1, MARK_W, ROW_H - 2, WHITE, "back");
}

function head(row: number, name: string, pic: keyof typeof BACK_PICTURES, color = WHITE): Element[] {
  const y = row * ROW_H;
  // A name too wide for bold (Garlic bread, a long name of your own) takes the narrower normal font, on the same rows.
  const font = boldWidth(name) <= NAME_ROOM ? "bold" : "normal";
  return [picture(`b-pic${row}`, BACK_PICTURES[pic], PIC_X, y, "back"), line(`b-name${row}`, name, font, color, NAME_X, y + NAME_DY, NAME_ROOM, "back")];
}

function word(row: number, value: string, color: string): Element {
  return text(`b-word${row}`, value, "small", color, WORD_X, row * ROW_H + SMALL_DY, "back");
}

/** A still time or a short text at the right end of a row. */
function right(row: number, value: string, color: string): Element {
  return text(`b-right${row}`, value, "small", color, RIGHT, row * ROW_H + SMALL_DY, "back", "top_right");
}

/**
 * One of the bar's own clocks at the right end of a row. Its id changes with the timer's `clock`, because a clock
 * the bar is counting takes a new time only on its next tick: under a new id it shows the new time at once.
 */
function clock(row: number, timer: Timer, direction: "time_left" | "time_since"): Element {
  return countdown(`b-clock${row}-${timer.clock % 2}`, timer.due, direction, WHITE, RIGHT, row * ROW_H + SMALL_DY, "back", "top_right");
}

function timerRow(row: number, timer: Timer, now: number, ringingOut: boolean): Element[] {
  const out = head(row, timer.food.name, timer.food.picture);
  switch (timer.phase) {
    case "ready":
      out.push(word(row, "Ready", DIM), right(row, stillTime(timer.set), SOFT));
      break;
    case "running":
      out.push(word(row, "Running", SOFT), clock(row, timer, "time_left"));
      break;
    case "paused":
      out.push(word(row, "Paused", WHITE), right(row, stillTime(Math.ceil(msLeft(timer, now) / 1000)), WHITE));
      break;
    case "done":
      out.push(word(row, timer.ringing && ringingOut ? "Ringing" : "Done", WHITE), clock(row, timer, "time_since"));
      break;
  }
  return out;
}

/** All four timers, the focused one marked, and what the controls do. */
export function timersBack(timers: readonly Timer[], focus: number, now: number, lines: Help): Element[] {
  const frame: Element[] = [mark(focus)];
  const ringingOut = loud(timers, now);
  timers.forEach((timer, row) => frame.push(...timerRow(row, timer, now, ringingOut)));
  return [...frame, ...help(lines)];
}

/** The foods to choose from, four at a time around the one the wheel is on, each with its own time. */
export function foodsBack(list: readonly Food[], index: number, keep: string, address: string | null): Element[] {
  const first = Math.max(0, Math.min(index - 1, list.length - ROWS));
  const frame: Element[] = [mark(index - first)];
  for (let row = 0; row < ROWS && first + row < list.length; row += 1) {
    const choice = list[first + row];
    frame.push(...head(row, choice.name, choice.picture, row === index - first ? WHITE : SOFT));
    frame.push(right(row, stillTime(choice.seconds), SOFT));
  }
  return [...frame, ...help(pickHelp(keep, address))];
}

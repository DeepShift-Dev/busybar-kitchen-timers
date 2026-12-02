// The front display (72x16): one timer at a time, large. Its food on the left (steaming while it runs), its name on
// top, its time in big digits below, and down the right edge a dot for each of the four timers.
import { GLYPHS } from "./art.ts";
import { buttonLine, buttonPicture } from "./buttons.ts";
import { AMBER, BUTTON, DIM, DOT_GREY, GREEN, GREEN_DARK, RED, SOFT, WHITE, countdown, food, line, picture, rect, rgb, text, xpm } from "./elements.ts";
import type { Food } from "./foods.ts";
import type { Card } from "./hints.ts";
import { HOLD_STEPS } from "./input.ts";
import { lastToRing, msLeft, secondsLeft, type Timer } from "./kitchen.ts";
import type { Element } from "./screen.ts";
import { HOUR, clockTime, frontTime } from "./time.ts";
import { boldWidth } from "./widths.ts";

const WIDTH = 72;
const PIC_X = 1;
const PIC_Y = 1;
/** Text starts 2 px right of the 14 px picture; it ends 2 px left of the dots. */
const TEXT_X = 17;
const ROOM = 48;
/** The small font's capitals sit on rows 1 to 5 from y = -1; the bold digits on rows 8 to 14 from y = 6. */
const NAME_Y = -1;
const TIME_Y = 6;
/** The second line of small text, on rows 9 to 13. */
const SECOND_LINE_Y = 7;
/** The space between the big digits and what follows them (a sign, the time since). */
const SIGN_GAP = 3;
/** The bold word "Done", whose width places what follows it. */
const DONE_WIDTH = boldWidth("Done");
const DOTS_X = 67;
const DOTS_Y = 1;
/** The reset bar runs along the bottom row while Start/Pause is held. */
const BOTTOM_ROW = 15;
/** A card of two lines of text across the display (leaving, a reset): 1 px margin, the bar scrolls a longer line. */
const CARD_X = 1;
const CARD_ROOM = 70;
/** A hint card: the button's picture in the 12x16 corner at the left (buttons.ts), the text beside it. */
const CARD_TEXT_X = 15;

/** What the front display needs to know. */
export interface FrontView {
  readonly timers: readonly Timer[];
  readonly focus: number;
  /** Now on the bar's clock, in ms. */
  readonly now: number;
  /** The reset bar while Start/Pause is held: 0 to HOLD_STEPS. */
  readonly holdStep: number;
  /** The wheel met a limit of the time: the digits stand 1 px that way (-1 or 1) for a moment, else 0. */
  readonly edge: number;
}

/** A running timer's mark blinks as its end nears: slowly in its last minute, fast in its last ten seconds. */
export const SLOW_BLINK_MS = 60_000;
export const FAST_BLINK_MS = 10_000;

/**
 * Whether a running timer's mark is lit with this much time left: steady, then a second lit and a second dark (in step
 * with the digits), then half a second each.
 */
export function markLit(leftMs: number): boolean {
  if (leftMs > SLOW_BLINK_MS) return true;
  if (leftMs > FAST_BLINK_MS) return Math.ceil(leftMs / 1000) % 2 === 0;
  return Math.ceil(leftMs / 500) % 2 === 0;
}

/** In how many ms a running timer's mark next changes, with this much time left (more than none). */
export function untilMarkChange(leftMs: number): number {
  // Steady until the first dark second of the last minute.
  if (leftMs > SLOW_BLINK_MS) return leftMs - (SLOW_BLINK_MS - 1000);
  const beat = leftMs > FAST_BLINK_MS ? 1000 : 500;
  return leftMs - (Math.ceil(leftMs / beat) - 1) * beat;
}

/**
 * The dots down the right edge: one per timer, in its state's colour, the focused one twice as wide. A running one
 * blinks near its end, dark green on its off beats, so it never leaves its place.
 */
function dots(timers: readonly Timer[], focus: number, now: number): Element {
  const colors: Record<string, string> = { r: rgb(GREEN), k: GREEN_DARK, p: rgb(AMBER), d: rgb(RED), g: DOT_GREY, w: rgb(WHITE) };
  const rows: string[] = [];
  timers.forEach((timer, i) => {
    const running = markLit(msLeft(timer, now)) ? "r" : "k";
    const letter = { running, paused: "p", done: "d", ready: i === focus ? "w" : "g" }[timer.phase];
    const row = i === focus ? letter.repeat(4) : `..${letter.repeat(2)}`;
    if (i > 0) rows.push("....", "....");
    rows.push(row, row);
  });
  return picture("dots", xpm(rows, colors), DOTS_X, DOTS_Y);
}

/** A sign after the big digits, centred on their middle row; none when it would run into the dots. */
function sign(rows: readonly string[], color: string, x: number): Element[] {
  if (x + rows[0].length >= DOTS_X) return [];
  const top = TIME_Y + 5 - Math.floor(rows.length / 2);
  return [picture("sign", xpm(rows, { "#": rgb(color), o: rgb(color) }), x, top)];
}

function name(value: string, color = WHITE): Element {
  return line("name", value, "small", color, TEXT_X, NAME_Y, ROOM);
}

function big(value: string, color: string, shift = 0): Element {
  return line("time", value, "bold", color, TEXT_X + shift, TIME_Y, ROOM);
}

/**
 * How long ago a timer ended, after "Done": the bar's own clock counting up, or whole hours once it is that long. The
 * count-up has an id of its own for each timer: a running countdown takes a new time only on its next tick, so under
 * one id OK would show the last timer's time for up to a second.
 */
function since(timer: Timer, index: number, now: number): Element {
  const x = TEXT_X + DONE_WIDTH + SIGN_GAP;
  const ago = now - timer.due * 1000;
  if (ago >= HOUR * 1000) return text("since-hours", `${Math.floor(ago / (HOUR * 1000))}h ago`, "small", SOFT, x, TIME_Y + 2);
  return countdown(`since-${index}`, timer.due, "time_since", SOFT, x, TIME_Y + 2, "front");
}

/** The focused timer, as it stands. */
export function timerFront(view: FrontView): Element[] {
  const timer = view.timers[view.focus];
  const left = secondsLeft(timer, view.now);
  const holding = view.holdStep > 0;
  const top = holding ? name("Hold: reset", AMBER) : name(timer.food.name);
  const frame: Element[] = [top, dots(view.timers, view.focus, view.now)];
  // At a limit the digits, and the sign after them, stand off by a pixel for a moment: it shows with sounds off.
  const shift = view.edge;
  switch (timer.phase) {
    case "ready": {
      const time = frontTime(left);
      frame.push(food("pic", timer.food.picture, "still", PIC_X, PIC_Y), big(time, SOFT, shift));
      frame.push(...sign(GLYPHS.start7, DIM, TEXT_X + shift + boldWidth(time) + SIGN_GAP));
      break;
    }
    case "running":
      frame.push(food("pic", timer.food.picture, "cook", PIC_X, PIC_Y), big(frontTime(left), WHITE, shift));
      break;
    case "paused": {
      const time = frontTime(left);
      frame.push(food("pic", timer.food.picture, "still", PIC_X, PIC_Y), big(time, AMBER, shift));
      frame.push(...sign(GLYPHS.pause, AMBER, TEXT_X + shift + boldWidth(time) + SIGN_GAP));
      break;
    }
    case "done":
      frame.push(food("pic", timer.food.picture, "still", PIC_X, PIC_Y), big("Done", GREEN), since(timer, view.focus, view.now));
      break;
  }
  if (holding) frame.push(rect("bar", 0, BOTTOM_ROW, Math.round((WIDTH * view.holdStep) / HOLD_STEPS), 1, AMBER));
  return frame;
}

/**
 * The alarm, over whatever was showing: the names of every timer that is done, "Done" in red and a lit Start/Pause
 * button. With more than one, the picture takes each one's turn on each ring. `nudge` says "Press Start" instead of
 * the names for a moment, when another control was used.
 */
export function alarmFront(view: FrontView, ringing: readonly number[], ring: number, nudge: boolean): Element[] {
  const shown = view.timers[ringing[ring % ringing.length]];
  const names = ringing.map((i) => view.timers[i].food.name).join(", ");
  return [
    food("pic", shown.food.picture, "ring", PIC_X, PIC_Y),
    // The nudge names the button in button blue, the rest of it amber.
    ...(nudge ? buttonLine("name", "Press Start", AMBER, TEXT_X, NAME_Y) : [name(names)]),
    big("Done", RED),
    ...sign(GLYPHS.start7, BUTTON, TEXT_X + DONE_WIDTH + SIGN_GAP),
    dots(view.timers, view.focus, view.now),
  ];
}

/**
 * An alarm nobody stopped went quiet an hour after its last timer ran out: the picture of that timer, and when its time
 * was up. The first control clears the note.
 */
export function quietFront(view: FrontView): Element[] {
  const last = view.timers[Math.max(0, lastToRing(view.timers))];
  return [
    food("pic", last.food.picture, "still", PIC_X, PIC_Y),
    name("Time was up", RED),
    line("at", `at ${clockTime(last.due * 1000)}`, "small", SOFT, TEXT_X, SECOND_LINE_Y, ROOM),
    dots(view.timers, view.focus, view.now),
  ];
}

/** Choosing the food: the wheel goes through them, the name large. */
export function foodFront(view: FrontView, choice: Food): Element[] {
  return [
    food("pic", choice.picture, "still", PIC_X, PIC_Y),
    name("Choose food", DIM),
    // A name too wide for the large letters (Garlic bread, a long name of your own) is written small, rather than scrolled.
    boldWidth(choice.name) <= ROOM ? big(choice.name, AMBER) : line("time", choice.name, "small", AMBER, TEXT_X, SECOND_LINE_Y, ROOM),
    dots(view.timers, view.focus, view.now),
  ];
}

/** What keeps going when the app is left: the running timers, or else the paused ones (which never ring). */
export function keepsGoing(timers: readonly Timer[]): string {
  const running = timers.filter((t) => t.phase === "running");
  if (running.length === 1) return `${running[0].food.name} keeps timing`;
  if (running.length > 1) return `${running.length} timers keep timing`;
  const paused = timers.filter((t) => t.phase === "paused");
  return paused.length === 1 ? `${paused[0].food.name} is paused` : `${paused.length} timers are paused`;
}

/** Back while a timer is under way: nothing rings while the app is closed, so the app asks first. */
export function leaveFront(timers: readonly Timer[]): Element[] {
  return [line("l0", keepsGoing(timers), "small", WHITE, CARD_X, NAME_Y, CARD_ROOM), ...buttonLine("l1", "Back again: leave", SOFT, CARD_X, SECOND_LINE_Y)];
}

/** For a few seconds after a hold reset a timer under way: OK puts it back as it was. */
export function undoFront(timer: Timer): Element[] {
  return [line("u0", `${timer.food.name} reset`, "small", WHITE, CARD_X, NAME_Y, CARD_ROOM), ...buttonLine("u1", "OK: undo", SOFT, CARD_X, SECOND_LINE_Y)];
}

/**
 * A first-launch card: the button's picture (the shared one, as in every app), then the control and what it does,
 * the control's name in button blue.
 */
export function hintFront(card: Card): Element[] {
  return [
    buttonPicture(card.button, "h-glyph"),
    ...buttonLine("h0", card.control, WHITE, CARD_TEXT_X, NAME_Y),
    ...buttonLine("h1", card.does, SOFT, CARD_TEXT_X, SECOND_LINE_Y),
  ];
}

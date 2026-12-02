// The building blocks the two displays share, and the app's colours.
import type { Element } from "./bar.ts";

export const WHITE = "#FFFFFFFF";
export const SOFT = "#FFFFFFA8";
export const DIM = "#FFFFFF60";
export const FAINT = "#FFFFFF30";
/** Status colours, each on one element only and never the only sign: running, paused, the alarm, done. */
export const GREEN = "#46E16EFF";
export const AMBER = "#FFB020FF";
export const RED = "#FF5050FF";
/** The orange of a lit Start/Pause button, as the bar's own button glows. */
export const BUTTON = "#FF8C1AFF";
/** A ready timer's dot, and a running one's dark beat while it blinks near its end (XPM colours, #RRGGBB). */
export const DOT_GREY = "#6E6E6E";
export const GREEN_DARK = "#174A22";

export type Display = "front" | "back";
export type Font = "small" | "normal" | "bold";
export type Align = "top_left" | "top_right";

/** Text slides by itself when it is wider than its room: slowly, after a pause, as BUSY's guidelines ask. */
const SCROLL = { scroll_rate: 900, scroll_start_delay: 1200, scroll_repeat_delay: 2000 } as const;

export function text(
  id: string,
  value: string,
  font: Font,
  color: string,
  x: number,
  y: number,
  display: Display = "front",
  align: Align = "top_left",
): Element {
  return { id, type: "text", display, text: value, font, color, x, y, align };
}

/** A text that may be longer than `room` px: the bar scrolls it when it is, and leaves it still when it fits. */
export function line(id: string, value: string, font: Font, color: string, x: number, y: number, room: number, display: Display = "front"): Element {
  return { id, type: "text", display, text: value, font, color, x, y, align: "top_left", width: room, ...SCROLL };
}

export function rect(id: string, x: number, y: number, width: number, height: number, color: string, display: Display = "front"): Element {
  return { id, type: "rectangle", display, x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left" };
}

export function picture(id: string, data: string, x: number, y: number, display: Display = "front"): Element {
  return { id, type: "xpmbitmap", display, data, x, y, align: "top_left" };
}

/**
 * One of the bar's own clocks, counting by itself: down to `at` or up from it (whole seconds since 1970 on the bar's
 * clock). Its digits are the firmware's, 3 x 5, starting 2 px below y like the small font's capitals.
 */
export function countdown(id: string, at: number, direction: "time_left" | "time_since", color: string, x: number, y: number, display: Display, align: Align = "top_left"): Element {
  return { id, type: "countdown", display, timestamp: String(at), direction, show_hours: "when_non_zero", color, x, y, align };
}

/** A food's animation on the front display, playing one of its sections: still, cook or ring (tools/make_art.py). */
export function food(id: string, name: string, section: "still" | "cook" | "ring", x: number, y: number): Element {
  return { id, type: "animation", path: `animations/${name}.anim`, loop: true, section, x, y, align: "top_left" };
}

/** A pattern of letters as XPM2 text: each letter in `colors` is that colour (#RRGGBB), any other letter clear. */
export function xpm(rows: readonly string[], colors: Readonly<Record<string, string>>): string {
  const letters = Object.keys(colors);
  const head = `! XPM2\n${rows[0].length} ${rows.length} ${letters.length + 1} 1\n. c none\n`;
  const palette = letters.map((letter) => `${letter} c ${colors[letter]}\n`).join("");
  const body = rows.map((row) => row.replace(new RegExp(`[^${letters.join("")}]`, "g"), ".")).join("\n");
  return head + palette + body;
}

/** #RRGGBBAA, as the elements take it, to #RRGGBB, as XPM takes it (the alpha is applied to the white). */
export function rgb(color: string): string {
  const alpha = parseInt(color.slice(7, 9), 16) / 255;
  const channel = (i: number): string => {
    const v = Math.round(parseInt(color.slice(i, i + 2), 16) * alpha);
    return (v < 16 ? "0" : "") + v.toString(16).toUpperCase();
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

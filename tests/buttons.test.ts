// The tip cards' button pictures: each card pictures the control it teaches, in the shared shapes and colours that
// every app of the project uses, centred in the 12x16 corner left of the words. And every front line that names a
// control draws that name in button blue.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BUTTON_BLUE, buttonLine, buttonPicture, type Button } from "../src/buttons.ts";
import { AMBER as AMBER_TEXT, SOFT, WHITE as WHITE_TEXT } from "../src/elements.ts";
import type { Element } from "../src/screen.ts";
import { smallAdvance } from "../src/widths.ts";
import { smallWidth } from "./fonts.ts";
import { hintFront } from "../src/front.ts";
import { CARDS } from "../src/hints.ts";

interface Drawn {
  readonly x: number;
  readonly y: number;
  readonly rows: string[];
  readonly colors: Map<string, string>;
}

/** An xpmbitmap element read back: where it sits, its rows and its letters' colours. */
function read(button: Button): Drawn {
  const element = buttonPicture(button);
  assert.equal(element.type, "xpmbitmap");
  if (element.type !== "xpmbitmap") throw new Error("not a picture");
  const lines = String(element.data).split("\n");
  const [width, height, count] = lines[1].split(" ").map(Number);
  const colors = new Map(lines.slice(2, 2 + count).map((line) => [line[0], line.slice(4)] as [string, string]));
  const rows = lines.slice(2 + count);
  assert.equal(rows.length, height);
  for (const row of rows) assert.equal(row.length, width);
  return { x: Number(element.x), y: Number(element.y), rows, colors };
}

/** The colour of the letter at a spot of the picture. */
const at = (drawn: Drawn, x: number, y: number): string | undefined => drawn.colors.get(drawn.rows[y][x]);

const GREY = "#B0B0B0";
const WHITE = "#FFFFFF";
const AMBER = "#FFB020";

test("each card pictures the control it teaches", () => {
  const expected: Record<string, Button> = {
    "Turn the wheel": "turn",
    Start: "start",
    "Hold Start": "holdStart",
    OK: "ok",
    "Hold OK": "hold",
    // A card naming two controls pictures the first.
    "Start or Back": "start",
  };
  for (const card of CARDS) {
    assert.equal(card.button, expected[card.control], card.control);
    const picture = hintFront(card)[0];
    assert.equal(picture.type, "xpmbitmap", `${card.control}: the picture comes first`);
    assert.equal(picture.id, "h-glyph");
  }
});

test("the pictures are the shared ones: shapes and colours", () => {
  // The wheel: the ring lit for a turn, the centre white for OK and amber for a held OK.
  const turn = read("turn");
  assert.equal(at(turn, 5, 0), WHITE);
  assert.equal(at(turn, 5, 5), GREY);
  const ok = read("ok");
  assert.equal(at(ok, 5, 0), GREY);
  assert.equal(at(ok, 5, 5), WHITE);
  assert.equal(at(read("hold"), 5, 5), AMBER);
  // Start/Pause: a wide, low plate, the front edge longest; grey, or amber while held (the held OK's amber).
  for (const [button, color] of [["start", GREY], ["holdStart", AMBER]] as const) {
    const plate = read(button);
    const width = plate.rows[0].length;
    assert.ok(width >= 2 * plate.rows.length, `${button} is wide and low`);
    const filled = plate.rows.map((row) => [...row].filter((letter) => letter !== ".").length);
    assert.equal(filled[filled.length - 1], width, `${button}: the front edge is the longest`);
    assert.ok(filled[0] < width, `${button}: the back edge is shorter`);
    assert.equal(at(plate, 5, 2), color, button);
  }
  // Back: a small round button, the body grey and the arrow white.
  const back = read("back");
  assert.equal(at(back, 3, 0), GREY);
  assert.equal(at(back, 1, 3), WHITE);
});

test("every picture sits centred in the 12x16 corner, left of the words at x 15", () => {
  for (const button of ["turn", "start", "holdStart", "ok", "hold", "back"] as const) {
    const { x, y, rows } = read(button);
    const width = rows[0].length;
    assert.ok(x >= 1 && x + width <= 13, `${button}: x ${x} to ${x + width - 1}, 1 px margin, 2 px before the words`);
    const above = y;
    const below = 16 - (y + rows.length);
    assert.ok(above >= 1 && below >= 1 && Math.abs(above - below) <= 1, `${button}: ${above} rows above, ${below} below`);
  }
});

/** Every front line that names a control, with its colour and its room. */
function controlLines(): { label: string; value: string; color: string; room: number; parts: Element[] }[] {
  const lines = CARDS.flatMap((card) => {
    const frame = hintFront(card);
    return [
      { label: `card ${card.control}`, value: card.control, color: WHITE_TEXT, room: 56, parts: frame.filter((e) => e.id === "h0" || e.id.startsWith("h0_")) },
      { label: `card ${card.does}`, value: card.does, color: SOFT, room: 56, parts: frame.filter((e) => e.id === "h1" || e.id.startsWith("h1_")) },
    ];
  });
  return [
    ...lines,
    { label: "leave card", value: "Back again: leave", color: SOFT, room: 70, parts: buttonLine("l1", "Back again: leave", SOFT, 1, 7) },
    { label: "reset card", value: "OK: undo", color: SOFT, room: 70, parts: buttonLine("u1", "OK: undo", SOFT, 1, 7) },
    { label: "the alarm's nudge", value: "Press Start", color: AMBER_TEXT, room: 48, parts: buttonLine("name", "Press Start", AMBER_TEXT, 17, -1) },
  ];
}

test("every front line that names a control draws the name in button blue, the rest in its own colour, side by side", () => {
  const controls = new Set(["Start", "Hold Start", "OK", "Hold OK", "Back", "Turn"]);
  let named = 0;
  for (const { label, value, color, room, parts } of controlLines()) {
    const x0 = Number(parts[0].x);
    let from = 0;
    for (const part of parts) {
      assert.equal(part.type, "text", label);
      if (part.type !== "text") continue;
      const at = value.indexOf(part.text, from);
      assert.ok(at >= 0, `${label}: "${part.text}" in order`);
      // Each part starts where the line's letters before it end: no gap, no overlap.
      assert.equal(Number(part.x), x0 + smallAdvance(value.slice(0, at)), `${label}: "${part.text}" in its place`);
      assert.equal(part.color, controls.has(part.text) ? BUTTON_BLUE : color, `${label}: "${part.text}" colour`);
      if (controls.has(part.text)) named += 1;
      from = at + part.text.length;
    }
    const last = parts[parts.length - 1];
    if (last.type === "text") assert.ok(Number(last.x) - x0 + smallWidth(last.text) <= room, `${label} fits ${room} px`);
  }
  assert.ok(named >= 9, "the cards, the leave and reset cards and the nudge name their controls");
});

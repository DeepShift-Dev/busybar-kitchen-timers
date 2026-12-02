import assert from "node:assert/strict";
import { test } from "node:test";
import { boldWidth, smallAdvance } from "../src/widths.ts";
import { boldWidth as fontWidth, smallWidth } from "./fonts.ts";

test("the bold width table matches busy-lib's font for every printable character and the front's times", () => {
  for (let code = 32; code < 127; code += 1) {
    const letter = String.fromCharCode(code);
    assert.equal(boldWidth(`${letter}x`), fontWidth(`${letter}x`), JSON.stringify(letter));
  }
  for (const text of ["08:42", "1h 26m", "12h 00m", "59:59", "00:30", "Garlic bread", "Potatoes", ""]) assert.equal(boldWidth(text), fontWidth(text), text);
});

test("the small advance table matches busy-lib's font, so a line's parts sit side by side", () => {
  for (let code = 32; code < 127; code += 1) {
    const letter = String.fromCharCode(code);
    assert.equal(smallAdvance(letter), smallWidth(`${letter}x`) - smallWidth("x"), JSON.stringify(letter));
  }
  for (const text of ["Back again: leave", "Press Start", "Start or Back"]) assert.equal(smallAdvance(text) - 1, smallWidth(text), text);
});

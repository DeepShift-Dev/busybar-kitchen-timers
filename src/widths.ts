// Text widths in the bar's fonts, as the font helper's tables are not bundled with the app: busy-lib's own advances
// for printable ASCII. Bold for the names that may be too wide for it; small to set a line's words side by side (a
// control's name in its own colour). tests/widths.test.ts checks both against the fonts.

/** Each font's advance of each character from space (32) to "~" (126), one base-36 digit each. */
const BOLD = "54489982444734467777777777235757a777766775676a877777778b777464755666666665565866665666787665456";
const SMALL = "22464552334423234344444444234444555555555245465555554546444333444444443442342644443434464444245";

/** The sum of a text's advances in a font. Characters outside printable ASCII count as nothing. */
function advances(table: string, text: string): number {
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 32 && code < 127) sum += parseInt(table[code - 32], 36);
  }
  return sum;
}

/** Width in px of a text in the bold font. */
export function boldWidth(text: string): number {
  return text === "" ? 0 : advances(BOLD, text) - 1;
}

/** How far a text in the small font moves what follows it along: the sum of its letters' advances. */
export function smallAdvance(text: string): number {
  return advances(SMALL, text);
}

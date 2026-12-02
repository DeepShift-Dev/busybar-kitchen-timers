#!/usr/bin/env python3
"""
Draws Kitchen Timers' pictures, from the patterns in tools/pictures.py.

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py [--sheets <folder>]

Writes:

- src/animations/<food>.anim: each food on the front display, 14 x 14, in three sections. "still" for a timer that
  waits or is paused; "cook", the steam rising from it while it runs (a calm two-second loop); "ring", the food
  shaking at the start of every ring of the alarm (2.4 s, the alarm's own beat).
- src/art.ts: the same foods in grey for the back display, as XPM pictures, and the small signs beside the front's big
  digits (Start/Pause and pause).
- src/appmeta/icon_front_8x8.png and icon_back_11x11.png: the app's icons, after BUSY's icon rules.
- with --sheets, an enlarged sheet of every picture and of the icons, to look at without a bar.

The frames are packed with the BUSY Bar firmware's own encoder (scripts/seq2anim.py of
github.com/busy-app/busybar-firmware), handed the pictures directly: set BUSY_FIRMWARE_SCRIPTS to that repository's
scripts folder, or check it out next to this project. Python 3 and Pillow. Everything here is deterministic: the same
patterns always give the same files.
"""

import os
import sys
import types
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pictures import APP_ICON_BACK, APP_ICON_FRONT, FOODS, PALETTE  # noqa: E402

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / "busybar-firmware/scripts"))
ANIMATIONS = APP / "src/animations"
TABLE = APP / "src/art.ts"
ICONS = APP / "src/appmeta"

FPS = 25
SIZE = 14
CLEAR = (0, 0, 0, 0)

# The steam: wisps that rise one row every STEP frames and wobble a pixel side to side. COOK_FRAMES is the loop,
# and the three wisps start a third of it apart, so there is always one in the air.
COOK_FRAMES = 48
STEP = 6
WISPS = (3, 7, 10)
STEAM_NEAR = (226, 232, 238)
STEAM_MID = (168, 178, 188)
STEAM_FAR = (104, 114, 124)

# The alarm: 2.4 s a ring (the app rings on the same beat), the first SHAKE_FRAMES of them shaking.
RING_FRAMES = 60
SHAKE_FRAMES = 15
SHAKE = (1, 1, -1, -1)

# The small signs beside the front's big digits. Start/Pause as the bar's real button looks from above, a wide, low
# plate with its front edge longest, here 7 px wide; the tip cards' bigger button pictures are in src/buttons.ts.
START_7 = """
.#####.
#######
#######
"""

# Two bars: the timer is paused. 5 rows, to sit beside the big digits.
PAUSE = """
#.#
#.#
#.#
#.#
#.#
"""

GLYPHS = {"start7": START_7, "pause": PAUSE}


def rows(text):
    return text.strip("\n").split("\n")


def rgb(letter):
    h = PALETTE[letter].lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def picture(text, colors=None):
    """A pattern as a picture: letters from PALETTE, or from `colors`, '.' clear."""
    lines = rows(text)
    im = Image.new("RGBA", (len(lines[0]), len(lines)), CLEAR)
    for y, line in enumerate(lines):
        for x, letter in enumerate(line):
            if letter != ".":
                im.putpixel((x, y), (*(colors[letter] if colors else rgb(letter)), 255))
    return im


def check_patterns():
    for name, text in {**FOODS, **GLYPHS, "icon front": APP_ICON_FRONT, "icon back": APP_ICON_BACK}.items():
        widths = {len(line) for line in rows(text)}
        assert len(widths) == 1, f"{name}: rows of different widths {sorted(widths)}"
    for name, text in FOODS.items():
        assert len(rows(text)) == SIZE and len(rows(text)[0]) == SIZE, f"{name}: not {SIZE} x {SIZE}"
        unknown = {c for c in text if c not in PALETTE and c not in ".\n"}
        assert not unknown, f"{name}: letters not in the palette {sorted(unknown)}"


def top_row(im):
    """The first row with a pixel of the object in it."""
    return next(y for y in range(im.height) if any(im.getpixel((x, y))[3] for x in range(im.width)))


# ---------------------------------------------------------------- animation


def steam(food, frame):
    """The food with its steam at this frame of the loop. Wisps rise from just above the object to the top edge,
    bright where they leave the food and fading as they climb."""
    im = food.copy()
    start = top_row(food) - 1
    rise = start + 3
    for i, x in enumerate(WISPS):
        age = (frame - i * COOK_FRAMES // len(WISPS)) % COOK_FRAMES
        step = age // STEP
        if step >= rise:
            continue
        for part in range(3):
            y = start - step + part
            if not 0 <= y <= start:
                continue
            dx = 1 if (y + i) % 3 == 0 else 0
            color = STEAM_NEAR if part == 2 else STEAM_MID if part == 1 else STEAM_FAR
            if step > start - 1:
                color = STEAM_FAR
            if im.getpixel((x + dx, y))[3] == 0:
                im.putpixel((x + dx, y), (*color, 255))
    return im


def shaken(food, frame):
    """The food at this frame of a ring: shifted a pixel left and right at first, then still."""
    if frame >= SHAKE_FRAMES:
        return food.copy()
    im = Image.new("RGBA", food.size, CLEAR)
    im.alpha_composite(food, (SHAKE[frame % len(SHAKE)], 0))
    return im


def hand(food, frame):
    """The plain timer has no steam: its hand goes round instead, one step every half second."""
    im = food.copy()
    # The hand's pixels in the pattern, the centre first: put back as the face, then drawn at this step.
    centre = (7, 8)
    for x, y in ((7, 6), (7, 7), (8, 8), (9, 8)):
        im.putpixel((x, y), (*rgb("W"), 255))
    tips = [((7, 6), (7, 7)), ((8, 6), (8, 7)), ((8, 8), (9, 8)), ((8, 9), (9, 10)),
            ((7, 9), (7, 10)), ((6, 9), (5, 10)), ((6, 8), (5, 8)), ((6, 7), (5, 6))]
    for x, y in tips[(frame // (COOK_FRAMES // len(tips))) % len(tips)]:
        im.putpixel((x, y), (*rgb("k"), 255))
    im.putpixel(centre, (*rgb("k"), 255))
    return im


def food_frames(name):
    food = picture(FOODS[name])
    cook = hand if name == "timer" else steam
    frames = [food.copy()]
    frames += [cook(food, f) for f in range(COOK_FRAMES)]
    frames += [shaken(food, f) for f in range(RING_FRAMES)]
    sections = [("still", 0, 0), ("cook", 1, COOK_FRAMES), ("ring", COOK_FRAMES + 1, COOK_FRAMES + RING_FRAMES)]
    return frames, sections


def encoder():
    """The firmware's converter, handed pictures instead of files. Its command line part wants colorlog, which the
    converter does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        import seq2anim
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")

    class Direct:
        @staticmethod
        def open(im):
            return im

    seq2anim.Image = Direct
    return seq2anim.BSBAnimConverter()


def save_anim(convert, name, frames, sections):
    ANIMATIONS.mkdir(parents=True, exist_ok=True)
    path = ANIMATIONS / f"{name}.anim"
    meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
    with open(path, "wb") as out:
        convert._do_convert(meta, frames, out)
    return path.stat().st_size


# ---------------------------------------------------------------- back display and the table for the app

# The back display is grey: each colour becomes one of these greys by its lightness. The darkest is still well
# above black, so shadows do not vanish.
GREYS = ("#505050", "#7A7A7A", "#A4A4A4", "#CECECE", "#F8F8F8")


def grey_level(pixel):
    """Which of GREYS a pixel becomes, by its lightness; None for a clear one."""
    r, g, b, a = pixel
    if a == 0:
        return None
    return min(len(GREYS) - 1, int((0.3 * r + 0.59 * g + 0.11 * b) / 256 * len(GREYS)))


def grey_picture(im):
    """The picture as the back display shows it."""
    out = Image.new("RGBA", im.size, CLEAR)
    for y in range(im.height):
        for x in range(im.width):
            level = grey_level(im.getpixel((x, y)))
            if level is not None:
                v = int(GREYS[level][1:3], 16)
                out.putpixel((x, y), (v, v, v, 255))
    return out


def grey_xpm(im):
    """The picture in GREYS as XPM2 text, the format of the BUSY Bar's xpmbitmap element."""
    letters = "abcde"
    lines, used = [], set()
    for y in range(im.height):
        line = ""
        for x in range(im.width):
            level = grey_level(im.getpixel((x, y)))
            line += "." if level is None else letters[level]
            if level is not None:
                used.add(level)
        lines.append(line)
    colors = [". c none"] + [f"{letters[i]} c {GREYS[i]}" for i in sorted(used)]
    return f"! XPM2\n{im.width} {im.height} {len(colors)} 1\n" + "\n".join(colors + lines)


def write_table():
    foods = list(FOODS)
    out = [
        "// Made by tools/make_art.py from tools/pictures.py: do not edit by hand.",
        "// The foods in grey for the back display (XPM2 text for xpmbitmap elements), and the signs beside the front's",
        "// big digits as rows of '#': Start/Pause after the BUSY Bar's real button, and the pause bars.",
        "",
        f"export const PICTURES = {foods!r} as const;".replace("'", '"'),
        "",
        "export type Picture = (typeof PICTURES)[number];",
        "",
        "export const BACK_PICTURES: Record<Picture, string> = {",
    ]
    for name in foods:
        xpm = grey_xpm(picture(FOODS[name])).replace("\n", "\\n")
        out.append(f'  {name}: "{xpm}",')
    out += ["};", "", "export const GLYPHS = {"]
    for name, text in GLYPHS.items():
        out.append(f"  {name}: {rows(text)!r},".replace("'", '"'))
    out += ["} as const;", ""]
    TABLE.write_text("\n".join(out))


# ---------------------------------------------------------------- icons


def save_icons():
    """BUSY's rules: the front icon a shaded object on clear, the back icon in #888888 alone."""
    front = picture(APP_ICON_FRONT)
    back = picture(APP_ICON_BACK, {"#": (0x88, 0x88, 0x88)})
    assert front.size == (8, 8) and back.size == (11, 11)
    ICONS.mkdir(parents=True, exist_ok=True)
    front.save(ICONS / "icon_front_8x8.png")
    back.save(ICONS / "icon_back_11x11.png")
    return front, back


# ---------------------------------------------------------------- sheets to look at


def enlarge(im, scale, background=(0, 0, 0, 255)):
    tile = Image.new("RGBA", im.size, background)
    tile.alpha_composite(im)
    return tile.resize((im.width * scale, im.height * scale), Image.NEAREST)


def save_sheets(folder, drawn, icons):
    folder.mkdir(parents=True, exist_ok=True)
    scale, cell = 8, SIZE + 2
    # Every food: still, four moments of its steam, and a ring at its widest shake; and the grey back picture.
    shown = [0, 1, 13, 25, 37, COOK_FRAMES + 1]
    sheet = Image.new("RGBA", ((len(shown) + 1) * cell * scale, len(drawn) * cell * scale), (24, 24, 28, 255))
    for row, (name, frames) in enumerate(drawn.items()):
        for col, f in enumerate(shown):
            sheet.alpha_composite(enlarge(frames[f], scale), ((col * cell + 1) * scale, (row * cell + 1) * scale))
        gp = grey_picture(picture(FOODS[name]))
        sheet.alpha_composite(enlarge(gp, scale), ((len(shown) * cell + 1) * scale, (row * cell + 1) * scale))
    sheet.save(folder / "foods.png")
    # The foods at their real size, as on the bar.
    strip = Image.new("RGBA", (len(drawn) * cell, cell), (0, 0, 0, 255))
    for i, frames in enumerate(drawn.values()):
        strip.alpha_composite(frames[0], (i * cell + 1, 1))
    enlarge(strip, 4).save(folder / "foods-real-size.png")
    # The icons, 8x, front then back.
    front, back = icons
    sheet = Image.new("RGBA", (2 * 13 * scale, 13 * scale), (0, 0, 0, 255))
    for i, icon in enumerate((front, back)):
        big = enlarge(icon, scale, CLEAR)
        sheet.alpha_composite(big, (i * 13 * scale + (13 - icon.width) * scale // 2, (13 - icon.height) * scale // 2))
    sheet.save(folder / "icons.png")


def main():
    args = sys.argv[1:]
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    check_patterns()
    convert = encoder()
    drawn, total = {}, 0
    for name in FOODS:
        frames, sections = food_frames(name)
        drawn[name] = frames
        total += save_anim(convert, name, frames, sections)
    print(f"  src/animations: {len(FOODS)} foods, {total / 1024:.0f} KiB")
    write_table()
    print(f"  {TABLE.relative_to(APP)}")
    icons = save_icons()
    print("  src/appmeta/icon_front_8x8.png, icon_back_11x11.png")
    if sheets:
        save_sheets(sheets, drawn, icons)
        print(f"  {sheets}: foods.png, foods-real-size.png, icons.png")


if __name__ == "__main__":
    main()

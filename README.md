# Kitchen Timers

**Pasta on the boil, the sauce simmering, garlic bread in the oven, veg steaming.** Kitchen Timers keeps up to four
kitchen timers on a [BUSY Bar](https://busy.app) at once, each with a picture of its food, so you know which one just
went off.
It works offline and sends nothing anywhere.

<img src="screenshots/front-2@8x.png" width="576" alt="Pasta running: a red pot with steam rising, Pasta on top, 08:40 below in big digits, four dots down the right edge">
<img src="screenshots/front-3@8x.png" width="576" alt="A long cook: a sauce simmering for 1h 30m, steam rising from its pan">
<img src="screenshots/front-1@8x.png" width="576" alt="The alarm: Pasta, Sauce in white, Done in red and a lit Start/Pause button, beside a saucepan of bubbling sauce">
<img src="screenshots/front-4@8x.png" width="576" alt="Choosing the food: Choose food, Rice in amber, beside a bowl of rice">
<img src="screenshots/back-1@8x.png" width="480" alt="Back display: a pasta dinner, Pasta and Sauce running, Garlic bread paused, Veg ready, with their times and three help lines">
<img src="screenshots/back-2@8x.png" width="480" alt="Back display during the alarm: Pasta and Sauce ringing, Garlic bread paused, Veg ready, and START: STOP   BACK: STOP">

## What it does

- **Four timers, always ready.** A first launch sets out a pasta dinner: Pasta (10 min), Sauce (20), Garlic bread (12)
  and Veg (6), each to start in its own time so that everything is ready together. Press Start/Pause and one runs.
  No setup.
- **One timer at a time, large.** The front shows the food as a little picture, its name, and the time left in big
  digits; the picture steams while the timer runs. Down the right edge, a dot for each of the four timers: green
  running, amber paused, red done, grey ready; the one in front is twice as wide. A running dot blinks as its end
  nears: slowly in its last minute (a second lit, a second dark green, in step with the digits), fast in its last ten
  seconds.
- **The alarm names the food.** "Pasta", or "Pasta, Sauce" when two finish together (the picture takes each one's
  turn), with "Done" in red, a kitchen bell every 2.4 s and the status lights blinking, until Start/Pause or Back.
  It takes the front whatever is showing; the other timers keep running. After three minutes it rings every 20
  seconds, and an hour after the last of its timers ran out it goes quiet and leaves a note: "Time was up / at
  5:32pm". The first press only clears the note.
- **Then it counts up**: a finished timer shows how long ago it ended.
- **Long cooks**: up to 12 hours, shown as "1h 25m" (seconds would only flicker), with the seconds back for the last hour.
- **The back display is the cook's list**: all four timers, each with its picture, name, state and time (the
  BUSY Bar's own clocks count the running ones), the one in front marked, and help lines that name every control
  that does something right now, Start/Pause first and Back always.

## How to use

| Control | Ready | Running | Paused | Done |
| --- | --- | --- | --- | --- |
| Turn the wheel | Set the time | Add or take time | Change the time left | Set it up again |
| Start/Pause | Start | Pause | Go on | Clear to ready |
| OK | Next timer | Next timer | Next timer | Next timer |
| Hold OK | Choose the food | Choose the food | Choose the food | Choose the food |
| Hold Start/Pause | Back to the food's own time | Reset to ready | Reset to ready | Reset to ready |
| Back | Leave | Leave (asks first) | Leave (asks first) | Leave |

- **During the alarm** Start/Pause or Back stops the bell for every timer that is done (Back does not leave the app
  then). OK or the wheel shows "Press Start" for a moment. An alarm nobody stops goes quiet after an hour; any
  control then clears its "Time was up" note and does nothing else.
- **The wheel** steps 30 seconds below 10 minutes, a minute up to an hour, 5 minutes up to 3 hours and 15 minutes
  above. Four quick clicks one way make a fast spin, which goes five times as far. At the end of the range (30
  seconds, 12 hours) the digits nudge a pixel that way and back, with a soft low note; the nudge shows with sounds off.
- **Hold OK** for about half a second to choose the food (a shorter press is just OK: next timer): the wheel goes
  through the foods A to Z, baked potato, bread, chicken, cookies, eggs, fish, garlic bread, oatmeal, oven, pasta,
  pizza, potatoes, rice, roast, sauce, soup, tea and veg, with your own names in their places and Other, a plain clock,
  last (a name too long for the large letters, such as Garlic bread, is written small). It opens on the timer's food;
  Start/Pause or OK picks it, held or not, and Back keeps the old one. A ready or finished timer takes the food's own
  time; one under way keeps counting. The back display says where to type your own names: the bar's own address.
- **Hold Start/Pause** to reset: a bar fills along the bottom edge for three quarters of a second; let go before it
  is full and nothing changes. A timer that was running or paused shows "Pasta reset / OK: undo" for five seconds:
  OK puts it back as it was, still counting to the same end.
- **Back while a timer runs** shows "Pasta keeps timing / Back again: leave" (or "2 timers keep timing"), and the back
  display says timers ring only while the app is open. With only paused timers it shows "Pasta is paused" and that
  paused timers won't ring. A second Back within four seconds leaves; anything else stays.
- **The first launch** shows six short tips, one control each, with a picture of that button beside the words.
  On the front, a control's name is written in blue wherever the app says which one to use (tips, "Back again:
  leave", "OK: undo", the alarm's "Press Start").
  Each press moves on one tip and does nothing else; Back puts them away and stays in the app. The Show tips setting can show them at every launch.

Timers are saved as they change. They keep counting while the app is closed, during a BUSY session and through a
restart. A timer that ran out meanwhile rings when the app is opened again if it ran out less than an hour before;
an older one opens on its "Time was up" note.

## Settings

Set in the BUSY Bar's web page (open the bar's address in a browser, then Apps, Kitchen Timers) or, for the
switches and Show tips, in the app's Setup on the bar. The app reads them every few seconds, so a change shows while
it is open.

- **Your own timers**, typed in the web page (the food chooser's back display shows the bar's address, such as
  192.168.1.20 > Apps): names separated by commas, each with its minutes if you like: `Lasagne 45, Soup 20, Porridge`.
  A name finds its picture by its words (Lasagne is pasta, Porridge is rice, Steak is a roast, Gravy is sauce, Salmon
  is fish; anything else gets the clock, like Other) and takes its place in the chooser's A to Z. A name of the app's
  own, such as `Eggs 6`, changes that food's time. Up to eight names.
- **Jump to next** (on): after 20 seconds untouched, the front moves to the timer that finishes next,
  unless the one in front is counting.
- **Sounds** (on): the button sounds and the soft note at the wheel's limits. The alarm bell always rings, at the
  bar's own volume, and the status lights blink with it.
- **Show tips** (Once): Once shows the tips the first time the app opens; Always shows them every time it opens.

## How it is built

Strict TypeScript for the BUSY Bar's JavaScript engine. Each module has one job:

| Module | Job |
| --- | --- |
| `src/kitchen.ts` | The rules of the timers: what Start/Pause, the wheel and a reset do to one, when one is done. Pure functions |
| `src/time.ts`, `src/foods.ts`, `src/input.ts`, `src/widths.ts` | Time formats and the wheel's steps; the foods and the typed names; what a control means; the fonts' letter widths, so a name too wide for bold takes a narrower font and a control's name can sit in its own colour. Pure functions |
| `src/controls.ts` | What each control does on each screen: state and control in, state and effects out. Pure |
| `src/frame.ts` | Which screen shows (alarm, the note of a quiet alarm, tips, the question before leaving, choosing a food, the reset card, the timers) and when the front next changes. Pure |
| `src/front.ts`, `src/back.ts`, `src/elements.ts`, `src/buttons.ts` | What each display shows, as lists of elements, and their shared parts; the pictures of the bar's buttons on the tips, and the control names in blue |
| `src/screen.ts` | The one way to the displays: a single request in flight, only changed elements, at most 20 to a request, a screen swapped in one request, and a bar that refuses is offered the newest frame again |
| `src/alarm.ts`, `src/sound.ts`, `src/hints.ts` | The bell's beat, the sounds, the first-launch tips |
| `src/store.ts`, `src/config.ts` | What is saved (checked when read) and the settings |
| `src/skew.ts`, `src/timer.ts`, `src/bar.ts` | The bar's clock against the app's, a timer that never clears one that already fired, and the few calls to the bar (its address included) |
| `src/main.ts` | Wires it together: the app's state, the clocks that run timers out and quiet the alarm, when to draw |

A few choices worth knowing:

- **Times live on the BUSY Bar's own clock.** The back display's times are the bar's countdown elements, which the
  bar counts itself; the app's timers run on another clock that can be a few seconds apart. `skew.ts` measures the
  difference at launch, and every timer ends on a whole second of the bar's clock, so the front's big digits, the
  back's countdowns and the bell all change at the same moment.
- **The big digits are the app's own.** The countdown element draws 3 x 5 px digits, too small to read across a
  kitchen; the front draws the focused time in the bold font, once a second, exactly when its text changes
  (`untilChange` in `time.ts`), and not at all while nothing there moves.
- **A changed time shows at once.** A countdown the bar is counting takes a new time only on its next tick, so after
  the wheel adds a minute the back's countdown is drawn under a new id.
- **Saved at once, written rarely.** The app gets no word when it is stopped from outside, so every change is saved
  straight away, but at most once a second, as every write rewrites the bar's flash.
- **A screen changes in one request.** The bar adds and replaces elements in a draw but removes them only with a
  clear, so the elements a new screen no longer has go off the display (far to the left) in the same request that
  draws it, and are cleared after: the old and new screens never show together, and the display is never empty.
- **Firmware 1.5.1 refuses to draw while a BUSY timer runs** (its screen holds the displays). The newest frame is
  kept and offered again every few seconds; the refusal is expected, so it is not logged.
- **Smooth motion comes from the firmware.** Each food is a 14 x 14 animation with three sections: still, steam
  rising (a calm two-second loop) and a shake for the alarm, on the bell's own 2.4 s beat.
- **It fits the default 128 KiB heap** with room to spare (peak about 96 KiB): the few calls to the bar are made with
  plain `fetch` (`bar.ts`) rather than the device library's full client.

## Build, test, run

```sh
npm ci
npm run typecheck     # strict TypeScript
npm test              # the unit tests, on Node alone: no BUSY Bar needed
npm run build         # dist/io.github.deepshift-dev.kitchen.tgz
npm run app:install   # on a BUSY Bar connected over USB
```

The tests (`tests/`) cover the time formats and the wheel's steps, the timers' rules (start, pause, adjust, run out,
ring, the alarm's hour, reset and its undo), the typed names, the controls and holds, the tips, the screen helper
against a stand-in bar that refuses, saved data that is wrong, and every screen: what shows when, element ids that
keep their type, the help lines' format, and every fixed text fitting its room (measured with the fonts' own advances
from busy-lib).

## The art and the sounds

Everything is drawn and computed by the scripts in `tools/`, deterministically:

- `tools/pictures.py` holds the foods and the app icons, pixel by pixel; `tools/make_art.py` adds the steam and the
  shake and packs the animations with the BUSY Bar firmware's own encoder, `scripts/seq2anim.py` of
  [busybar-firmware](https://github.com/busy-app/busybar-firmware) (Python 3 and Pillow). It also writes the grey
  back-display pictures and the small Start/Pause and pause signs into `src/art.ts`, and the icons (the oven,
  cooking) into `src/appmeta`.
- `tools/make_sounds.py` computes the sounds (Python 3 alone): the bell is two strikes of a small bell, whose
  partials are not whole multiples of its note.

```sh
BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py
python3 tools/make_sounds.py
```

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font,
© 2021 TakWolf, © 2024-2026 Flipper FZCO).

Emulator-tested on firmware 1.5.1 and 1.4.1.

## Support

Questions, ideas or a problem? Open an issue in this repository on GitHub
(https://github.com/DeepShift-Dev/busybar-kitchen-timers/issues).

## Licence

MIT: see [LICENSE](LICENSE).

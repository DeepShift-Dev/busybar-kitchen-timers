// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed (at
// most CHUNK to a request, as a big frame in one request can run the bar's script out of memory), and takes away the
// ones a new frame no longer has.
//
// A screen changes in one draw request: every element the new frame no longer has, drawn again far off the display
// under its own id (OFF_X), and the new and changed elements. The bar applies a request whole, so the old and new
// screens never show together and the display is never empty. The elements sent away are cleared after, which shows
// nothing.
//
// A refusal never stops the drawing. Firmware 1.5.1 answers 409 to every draw and clear while a BUSY or custom timer
// runs (its screen holds the displays then). The newest frame is kept and sent again, whole, every few seconds until
// the bar takes it; the refusal is expected, so it is not reported. Any other failure is reported once, and the frame
// is tried again after a pause that grows while it keeps failing. Only after a failure, when the app cannot know what
// the displays show, are they cleared before the frame is drawn.
import type { Element } from "./bar.ts";
import { createTimer } from "./timer.ts";

export type { Element };

/** The two calls the screen makes: bar.ts on the bar, a stand-in in the tests. */
export interface DisplayClient {
  draw(elements: readonly Element[], led?: string): Promise<unknown>;
  clear(ids?: readonly string[]): Promise<unknown>;
}

export interface Timing {
  /** After a failed draw, the first wait before trying again, and the longest. */
  readonly retryFirstMs: number;
  readonly retryMaxMs: number;
  /** While the bar refuses (409), how often the newest frame is offered again. */
  readonly refusedMs: number;
}

const TIMING: Timing = { retryFirstMs: 500, retryMaxMs: 8000, refusedMs: 3000 };

/** The most elements sent in one request. */
export const CHUNK = 20;

/** Where an element goes to leave the display in the same request that draws the next screen. */
export const OFF_X = -1000;

export function refused(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { status?: unknown }).status === 409;
}

export interface Screen {
  /**
   * Shows this frame. Frames asked for while one is being sent are skipped, except the newest. With `led`, the
   * status lights blink in that colour (#RRGGBBAA) as it goes out.
   */
  show(frame: readonly Element[], led?: string): void;
  /** After a short Back (firmware 1.3.1 clears the app's elements then): the next frame is sent whole. */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

export function createScreen(client: DisplayClient, report: (err: unknown) => void, timing: Timing = TIMING): Screen {
  /** What the displays show, as far as the app knows: element id to the JSON last sent. */
  let shown = new Map<string, string>();
  let wanted: readonly Element[] | null = null;
  let last: readonly Element[] = [];
  let blink: string | undefined;
  let busy = false;
  let closed = false;
  /** After a failure: clear the displays before the next frame, which then goes whole. */
  let clearFirst = false;
  /** After a short Back: send the next frame whole, as the bar may have cleared the app's elements. */
  let whole = false;
  /** The wait before trying again after a failure; 0 while all is well. */
  let pause = 0;
  /** True from the first failure in a row, so the next ones are not reported again. */
  let failing = false;
  /** Goes up on every reset: a request that a reset overtook may fail (firmware 1.3.1 clears the app's elements on a
   * short Back, and then refuses to clear them again), and that failure is no news. */
  let resets = 0;
  const retry = createTimer();

  async function send(frame: readonly Element[], led: string | undefined): Promise<void> {
    if (clearFirst) {
      await client.clear();
      shown = new Map();
      clearFirst = false;
    }
    const sendAll = whole;
    whole = false;
    const next = new Map<string, string>();
    const changed: Element[] = [];
    for (const element of frame) {
      const json = JSON.stringify(element);
      next.set(element.id, json);
      if (sendAll || shown.get(element.id) !== json) changed.push(element);
    }
    // What the new frame no longer has leaves the display in the same request, as it was drawn but far off to the
    // left: changing its type is refused, so it keeps its own. First in the request, so that a frame too big for one
    // request still loses the old screen at once.
    const gone: string[] = [];
    const out: Element[] = [];
    shown.forEach((json, id) => {
      if (next.has(id)) return;
      gone.push(id);
      out.push({ ...(JSON.parse(json) as Element), x: OFF_X } as Element);
    });
    out.push(...changed);
    // A blink with nothing new to draw still needs a request to carry it.
    if (led !== undefined && out.length === 0 && frame.length > 0) out.push(frame[0]);
    for (let i = 0; i < out.length; i += CHUNK) {
      const part = out.slice(i, i + CHUNK);
      await client.draw(part, i === 0 ? led : undefined);
      for (const element of part) {
        const json = next.get(element.id);
        if (json !== undefined) shown.set(element.id, json);
      }
    }
    if (gone.length > 0) {
      await client.clear(gone);
      for (const id of gone) shown.delete(id);
    }
  }

  async function pump(): Promise<void> {
    if (busy || retry.pending) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = wanted;
      const led = blink;
      wanted = null;
      blink = undefined;
      last = frame;
      const before = resets;
      try {
        await send(frame, led);
        pause = 0;
        failing = false;
      } catch (err) {
        // The displays are now in a state the app does not know: offer the newest frame again, whole, later.
        if (!refused(err) && !failing && resets === before) report(err);
        failing = true;
        clearFirst = true;
        if (wanted === null) wanted = frame;
        pause = refused(err) ? timing.refusedMs : Math.min(timing.retryMaxMs, pause === 0 ? timing.retryFirstMs : pause * 2);
        retry.start(pause, () => {
          if (wanted === null) wanted = last;
          void pump();
        });
        break;
      }
    }
    busy = false;
  }

  return {
    show(frame, led) {
      wanted = frame;
      if (led !== undefined) blink = led;
      if (!busy) void pump();
    },
    reset() {
      whole = true;
      resets += 1;
    },
    close() {
      closed = true;
      retry.cancel();
    },
  };
}

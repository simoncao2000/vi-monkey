import { openLive, type Live } from "./live.ts";

/** The real program behind the drill on the page. LazyVim takes seconds to start, so the next one can start early. */
export function createProgram(onFrame: (live: Live) => void) {
  let live: Live | null = null;
  let ahead: { id: string; live: Live | null } | null = null;
  return {
    /** Whether its screen can be shown. */
    running: () => live !== null && live.screen() !== null,
    press: (token: string) => live?.press(token),
    /** Closes the one before it. Without an id, that is all. */
    open(id: string | undefined) {
      live?.close();
      const ready = ahead;
      ahead = null;
      if (ready && ready.id === id) live = ready.live;
      else {
        ready?.live?.close();
        live = id ? openLive(id) : null;
      }
      const current = live;
      if (!current) return;
      current.watch(() => onFrame(current));
      onFrame(current);
    },
    prepare: (id: string) => (ahead = { id, live: openLive(id) }),
    close() {
      live?.close();
      ahead?.live?.close();
      live = ahead = null;
    },
  };
}

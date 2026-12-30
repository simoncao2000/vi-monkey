import { isModifier } from "../keys.ts";

/** The moment after an exercise is solved. The next one follows by itself, or sooner with a key. */
export function createPause() {
  let timer = 0;
  let startedAt = 0;
  let skip: (() => void) | null = null;

  const stop = () => {
    clearTimeout(timer);
    skip = null;
  };
  return {
    stop,
    start(ms: number, next: () => void, skippable: boolean) {
      const end = () => {
        stop();
        next();
      };
      timer = window.setTimeout(end, ms);
      startedAt = performance.now();
      if (skippable) skip = end;
    },
    /** Goes on now, if it may. */
    skip: () => skip?.(),
    /** Not at once, so a key pressed by accident does not hide what opened. */
    skipWith(e: KeyboardEvent) {
      if (!isModifier(e) && !e.repeat && performance.now() - startedAt > 300) skip?.();
    },
  };
}

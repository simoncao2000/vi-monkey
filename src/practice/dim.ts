/** How far the mouse must go to bring the page back, in pixels. A hand on the trackpad moves it a little with every key. */
const REAL_MOVE = 40;

/** Dims the page around an exercise while you type. Moving the mouse brings it back. */
export function createDimmer(signal: AbortSignal) {
  const { classList } = document.body;
  let moved = 0;
  const stop = () => classList.remove("typing");
  document.addEventListener(
    "mousemove",
    (e) => {
      moved += Math.hypot(e.movementX, e.movementY);
      if (moved > REAL_MOVE) stop();
    },
    { signal },
  );
  signal.addEventListener("abort", stop);
  return {
    /** Call it for every key. */
    start() {
      moved = 0;
      classList.add("typing");
    },
    stop,
  };
}

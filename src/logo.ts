/** How near the pointer has to be for the monkey to look at it, in pixels. */
const NEAR = 220;
/** From here on the monkey has turned as far as it can. */
const FAR_ENOUGH = 60;

/** Turns the monkey in the logo to the pointer when it comes near. base.css draws the turn from `--x` and `--y`. */
export function followPointer() {
  const monkey = document.querySelector<SVGElement>(".brand svg")!;
  let last = "";
  const look = (x: number, y: number) => {
    // Most moves are far away, and then there is nothing to draw.
    if (last === (last = `${x} ${y}`)) return;
    monkey.style.setProperty("--x", x.toFixed(2));
    monkey.style.setProperty("--y", y.toFixed(2));
  };
  document.addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
    if (pointerType === "touch") return;
    const { x, y, width, height } = monkey.getBoundingClientRect();
    const [right, down] = [clientX - x - width / 2, clientY - y - height / 2];
    const away = Math.hypot(right, down);
    if (away > NEAR) look(0, 0);
    else look(right / Math.max(away, FAR_ENOUGH), down / Math.max(away, FAR_ENOUGH));
  });
  document.documentElement.addEventListener("pointerleave", () => look(0, 0));
}

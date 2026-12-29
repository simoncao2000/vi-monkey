import { COLUMNS, ROWS } from "../../terminal/screens.ts";
import type { Picture } from "../../terminal/recording.ts";
import { Grid, type Redraw } from "./grid.ts";
import type { FromNeovim, FromPage } from "./worker.ts";

/** Our settings for Neovim, by their path in its folder. */
const settings = import.meta.glob<string>("./nvim/**/*.lua", { query: "?raw", import: "default", eager: true });
const files = Object.fromEntries(
  Object.entries(settings).map(([path, text]) => [path.replace("./nvim/", "home/.config/nvim/"), text]),
);

/** Starts Neovim. `draw` gets every new screen, and `ended` why Neovim stopped. */
export function startNeovim(draw: (picture: Picture) => void, ended: (reason: string) => void) {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker takes no origin
  const send = (message: FromPage) => worker.postMessage(message);
  const grid = new Grid();
  const answers = new Map<number, { resolve(result: unknown): void; reject(error: Error): void }>();
  let calls = 0;

  /** Calls a function of Neovim's API and waits for the answer. */
  const call = (method: string, ...values: unknown[]) =>
    new Promise<unknown>((resolve, reject) => {
      answers.set(++calls, { resolve, reject });
      // 0 marks a question, 1 its answer, and 2 a message that wants no answer.
      send({ call: [0, calls, method, values] });
    });

  worker.addEventListener("message", ({ data }: MessageEvent<FromNeovim>) => {
    if ("ended" in data) return ended(data.ended);
    const [kind, ...rest] = data.message;
    if (kind === 1) {
      const [id, error, result] = rest as [number, [number, string] | null, unknown];
      const answer = answers.get(id);
      answers.delete(id);
      if (error) answer?.reject(new Error(error[1]));
      else answer?.resolve(result);
    } else if (rest[0] === "redraw" && grid.apply(rest[1] as Redraw[])) draw(grid.picture());
  });
  worker.addEventListener("error", (event) => ended(`Neovim stopped: ${event.message}`));

  send({ start: files });
  return {
    ready: call("nvim_ui_attach", COLUMNS, ROWS, { rgb: true, ext_linegrid: true }),
    input: (keys: string) => send({ call: [2, "nvim_input", [keys]] }),
    lua: (code: string) => call("nvim_exec_lua", code, []),
    stop: () => worker.terminate(),
  };
}

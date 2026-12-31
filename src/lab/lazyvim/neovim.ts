import { COLUMNS, ROWS } from "../../terminal/screens.ts";
import type { Events } from "../lab.ts";
import { Grid, type Redraw } from "./grid.ts";
import { loadProgram } from "./program.ts";
import type { FromNeovim, FromPage } from "./worker.ts";

/** Our settings for Neovim, by their path in this folder. */
const ours = import.meta.glob<string>("./nvim/**/*.lua", { query: "?raw", import: "default", eager: true });
const settings = Object.fromEntries(
  Object.entries(ours).map(([path, text]) => [path.replace("./nvim/", "home/.config/nvim/"), text]),
);

const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Starts Neovim. It tells nobody about its screen until `show`. */
export function startNeovim() {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker takes no origin
  const send = (message: FromPage) => worker.postMessage(message);
  const grid = new Grid();
  const answers = new Map<number, { resolve: (result: unknown) => void; reject: (error: Error) => void }>();
  /** What to do with the messages that our Lua sends. */
  const heard: Record<string, (...values: string[]) => void> = {};
  let calls = 0;
  let events: Events | undefined;
  let changedAt = 0;
  let over: string | undefined;

  /** Calls a function of Neovim's API and waits for the answer. */
  const call = (method: string, ...values: unknown[]) =>
    new Promise<unknown>((resolve, reject) => {
      if (over !== undefined) return reject(new Error(over));
      answers.set(++calls, { resolve, reject });
      // 0 marks a question, 1 its answer, and 2 a message that wants no answer.
      send({ call: [0, calls, method, values] });
    });
  const end = (reason: string) => {
    over = reason;
    for (const { reject } of answers.values()) reject(new Error(reason));
    answers.clear();
    events?.ended(reason);
  };

  worker.addEventListener("message", ({ data }: MessageEvent<FromNeovim>) => {
    if ("ended" in data) return end(data.ended);
    const [kind, ...rest] = data.message;
    if (kind === 1) {
      const [id, error, result] = rest as [number, [number, string] | null, unknown];
      const answer = answers.get(id);
      answers.delete(id);
      if (error) answer?.reject(new Error(error[1]));
      else answer?.resolve(result);
      return;
    }
    const [name, values] = rest as [string, unknown[]];
    if (name !== "redraw") return heard[name]?.(...(values as string[]));
    if (!grid.apply(values as Redraw[])) return;
    changedAt = performance.now();
    events?.draw(grid.picture());
  });
  worker.addEventListener("error", (event) => end(`Neovim stopped: ${event.message}`));

  loadProgram().then(
    (program) => send({ program, settings }),
    (error: unknown) =>
      end(`Neovim could not be downloaded: ${error instanceof Error ? error.message : String(error)}`),
  );
  const loaded = new Promise<void>((resolve) => (heard.ready = () => resolve()));
  return {
    /** Resolves when LazyVim has loaded all of its keys. */
    ready: Promise.all([call("nvim_ui_attach", COLUMNS, ROWS, { rgb: true, ext_linegrid: true }), loaded]),
    heard,
    press: (key: string) => send({ call: [2, "nvim_input", [key === "<" ? "<lt>" : key]] }),
    flush: () => call("nvim_eval", "1"),
    lua: (code: string, ...values: unknown[]) => call("nvim_exec_lua", code, values),
    /** Waits until nothing on the screen has moved for `quiet` milliseconds. */
    async still(quiet: number, most: number) {
      const began = (changedAt = performance.now());
      while (!over && performance.now() - changedAt < quiet && performance.now() - began < most) await nap(10);
    },
    /** Shows the screen from now on. */
    show(to: Events) {
      events = to;
      if (over === undefined) to.draw(grid.picture());
      else to.ended(over);
    },
    stop() {
      events = undefined;
      worker.terminate();
    },
  };
}
export type Neovim = ReturnType<typeof startNeovim>;

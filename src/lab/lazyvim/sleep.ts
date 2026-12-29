import { wasi, WASIProcExit } from "@bjorn3/browser_wasi_shim";

/** What the program offers, once it runs. The last four are how this build of Neovim lets us stop it for a while. */
export type Exports = {
  memory: WebAssembly.Memory;
  _start(): void;
  asyncify_get_state(): number;
  asyncify_start_unwind(data: number): void;
  asyncify_stop_unwind(): void;
  asyncify_start_rewind(data: number): void;
  asyncify_stop_rewind(): void;
  nvim_asyncify_get_data_ptr(): number;
  nvim_asyncify_get_stack_start(): number;
  nvim_asyncify_get_stack_end(): number;
};

/** `waiting` says if there are keys to read, and `arrival` resolves when some come. */
type Input = { waiting(): boolean; arrival(): Promise<void> };

const { port1, port2 } = new MessageChannel();
port1.start();
/** Resolves once the messages that have already arrived are read. `setTimeout` would do too, but takes 4 ms. */
const settle = () =>
  new Promise((resolve) => {
    port1.addEventListener("message", resolve, { once: true });
    port2.postMessage(undefined);
  });

const REWINDING = 2;
const [SUBSCRIPTION, EVENT] = [48, 32];

/**
 * Neovim runs as one long call that waits for keys, and in a browser a call cannot wait. So when there is nothing to do,
 * its stack is saved and the call ends ("unwind"). After a key or a timer the call is made again, and the saved stack
 * brings it back to where it was ("rewind"). See https://kripken.github.io/blog/wasm/2019/07/16/asyncify.html
 */
export class Sleeper {
  exports!: Exports;
  #woken: Promise<unknown> = Promise.resolve();
  /** When each time that Neovim waits for is over, by its place in the list. */
  #deadlines = new Map<number, number>();
  readonly #input: Input;

  constructor(input: Input) {
    this.#input = input;
  }

  /** Runs the program until it ends. Resolves to its exit code. */
  async run(): Promise<number> {
    try {
      while (true) {
        this.exports._start();
        if (this.exports.asyncify_get_state() === 0) return 0;
        this.exports.asyncify_stop_unwind();
        await this.#woken;
        // Neovim gets the keys that came together all at once, as from a terminal. Else it takes `gcc` for `gc` and `c`.
        await settle();
        this.exports.asyncify_start_rewind(this.#data);
      }
    } catch (error) {
      if (error instanceof WASIProcExit) return error.code;
      throw error;
    }
  }

  /** The system call that waits for any of a list of things: a time, or a file that can be read. */
  readonly poll = (subscriptions: number, events: number, count: number, written: number): number => {
    const back = this.exports.asyncify_get_state() === REWINDING;
    if (back) this.exports.asyncify_stop_rewind();
    else this.#deadlines.clear();
    const memory = new DataView(this.exports.memory.buffer);
    const now = performance.now();
    const ready: wasi.Event[] = [];
    for (let i = 0; i < count; i++) {
      const at = subscriptions + i * SUBSCRIPTION;
      const type = memory.getUint8(at + 8);
      let done = true;
      if (type === wasi.EVENTTYPE_CLOCK) {
        const end = this.#deadlines.get(i) ?? now + Number(memory.getBigUint64(at + 24, true)) / 1e6;
        this.#deadlines.set(i, end);
        done = end <= now;
      } else if (type === wasi.EVENTTYPE_FD_READ && memory.getUint32(at + 16, true) === 0) {
        done = this.#input.waiting();
      }
      if (done) ready.push(new wasi.Event(memory.getBigUint64(at, true), wasi.ERRNO_SUCCESS, type));
    }
    ready.forEach((event, i) => event.write_bytes(memory, events + i * EVENT));
    memory.setUint32(written, ready.length, true);
    if (ready.length === 0) this.#sleep(Math.min(...this.#deadlines.values()) - now);
    return wasi.ERRNO_SUCCESS;
  };

  #sleep(ms: number) {
    const timer = new Promise((wake) => {
      if (Number.isFinite(ms)) setTimeout(wake, ms);
    });
    this.#woken = Promise.race([this.#input.arrival(), timer]);
    const memory = new DataView(this.exports.memory.buffer);
    memory.setInt32(this.#data, this.exports.nvim_asyncify_get_stack_start(), true);
    memory.setInt32(this.#data + 4, this.exports.nvim_asyncify_get_stack_end(), true);
    this.exports.asyncify_start_unwind(this.#data);
  }

  /** Where the saved stack is. */
  get #data() {
    return this.exports.nvim_asyncify_get_data_ptr();
  }
}

// Runs Neovim in a thread of its own, so the page stays quick while Neovim is busy. The page and Neovim talk in
// messages of Neovim's API: https://neovim.io/doc/user/api.html
import { Fd, wasi, WASI } from "@bjorn3/browser_wasi_shim";
import { decodeMultiStream, encode } from "@msgpack/msgpack";
import { Disk, unpack } from "./disk.ts";
import { Sleeper, type Exports } from "./sleep.ts";

export type FromPage = { start: Record<string, string> } | { call: unknown[] };
export type FromNeovim = { message: unknown[] } | { ended: string };

const HOME = "/home";
const PROJECT = `${HOME}/shop`;
/** The files that are open, and the place in them where the recordings of the exercises start too. */
const FILES = ["src/api/orders.ts", "src/cart.ts", "src/tax.ts"].map((file) => `${PROJECT}/${file}`);
const START = ["-c", "buffer cart.ts", "-c", "call cursor(21, 22)"];
const ARGUMENTS = ["nvim", "--embed", "-n", "-i", "NONE", ...FILES, ...START];
const ENVIRONMENT = { HOME, PROJECT, PWD: PROJECT, VIMRUNTIME: "/runtime", PATH: "/bin", TMPDIR: "/tmp" };

/** What the page sends to Neovim. */
class Input extends Fd {
  #chunks: Uint8Array[] = [];
  #arrived = () => {};

  add(chunk: Uint8Array) {
    this.#chunks.push(chunk);
    this.#arrived();
  }
  waiting() {
    return this.#chunks.length > 0;
  }
  arrival() {
    return new Promise<void>((resolve) => (this.#arrived = resolve));
  }
  override fd_read(size: number) {
    if (this.#chunks.length === 0) return { ret: wasi.ERRNO_AGAIN, data: new Uint8Array() };
    const all = new Uint8Array(this.#chunks.flatMap((chunk) => [...chunk]));
    this.#chunks = all.length > size ? [all.subarray(size)] : [];
    return { ret: wasi.ERRNO_SUCCESS, data: all.slice(0, size) };
  }
  override fd_fdstat_get() {
    return status(wasi.RIGHTS_FD_READ);
  }
}

class Output extends Fd {
  readonly #write: (chunk: Uint8Array) => void;

  constructor(write: (chunk: Uint8Array) => void) {
    super();
    this.#write = write;
  }
  override fd_write(data: Uint8Array) {
    this.#write(data.slice());
    return { ret: wasi.ERRNO_SUCCESS, nwritten: data.byteLength };
  }
  override fd_fdstat_get() {
    return status(wasi.RIGHTS_FD_WRITE);
  }
}
function status(rights: number) {
  const fdstat = new wasi.Fdstat(wasi.FILETYPE_REGULAR_FILE, 0);
  fdstat.fs_rights_base = BigInt(rights);
  return { ret: wasi.ERRNO_SUCCESS, fdstat };
}

/** C functions that this build looks for outside. Neovim never needs their result here. */
function stubs(): WebAssembly.ModuleImports {
  const nothing = () => 0;
  return {
    __c_longjmp: new WebAssembly.Tag({ parameters: ["i32"] }) as unknown as WebAssembly.ImportValue,
    __wasm_longjmp() {
      throw new Error("Neovim jumped out of an error");
    },
    __wasm_setjmp: nothing,
    __wasm_setjmp_test: nothing,
    clock: () => 0n,
    flock: nothing,
    getpid: () => 1,
    system: () => -1,
    tmpfile: nothing,
    tmpnam: nothing,
    uv_random: () => -38,
    uv_utf16_length_as_wtf8: nothing,
    uv_utf16_to_wtf8: () => -38,
    uv_wtf8_length_as_utf16: nothing,
    uv_wtf8_to_utf16: nothing,
  };
}

/** The files are packed by hand, because not every host packs them on the way. */
async function open(url: URL, type: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url.pathname}: ${answer.status}`);
  return new Response(answer.body!.pipeThrough(new DecompressionStream("gzip")), { headers: { "content-type": type } });
}

const input = new Input();

async function start(ours: Record<string, string>) {
  const [module, archive] = await Promise.all([
    WebAssembly.compileStreaming(open(new URL("./files/neovim.wasm.gzip", import.meta.url), "application/wasm")),
    open(new URL("./files/disk.tar.gzip", import.meta.url), "application/x-tar").then((answer) => answer.arrayBuffer()),
  ]);
  const files = unpack(new Uint8Array(archive));
  for (const [path, text] of Object.entries(ours)) files.set(path, new TextEncoder().encode(text));
  const disk = new Disk(files);
  disk.folder(["tmp"]);
  disk.folder(["home", ".local", "state", "nvim"]);
  disk.openProject(PROJECT.split("/").filter(Boolean));

  const messages = new TransformStream<Uint8Array, Uint8Array>(undefined, undefined, { highWaterMark: Infinity });
  const output = messages.writable.getWriter();
  void (async () => {
    for await (const message of decodeMultiStream(messages.readable)) postMessage({ message });
  })();

  const system = new WASI(
    ARGUMENTS,
    Object.entries(ENVIRONMENT).map((pair) => pair.join("=")),
    [input, new Output((chunk) => void output.write(chunk)), new Output(() => {}), disk],
    { debug: false },
  );
  const sleeper = new Sleeper(input);
  const instance = await WebAssembly.instantiate(module, {
    wasi_snapshot_preview1: { ...system.wasiImport, poll_oneoff: sleeper.poll },
    env: stubs(),
  });
  sleeper.exports = instance.exports as Exports;
  system.inst = { exports: sleeper.exports };
  await sleeper.run();
}

addEventListener("message", ({ data }: MessageEvent<FromPage>) => {
  if ("call" in data) return input.add(encode(data.call));
  void start(data.start)
    .then(() => "Neovim was closed.")
    .catch((error: unknown) => `Neovim stopped: ${error instanceof Error ? error.message : String(error)}`)
    .then((ended) => postMessage({ ended }));
});

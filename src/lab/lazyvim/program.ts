/** Neovim, compiled, and a tar archive of its files. */
export type NeovimProgram = { module: WebAssembly.Module; archive: ArrayBuffer };

/** The files are packed by hand, because not every host packs them on the way. */
async function open(url: URL, type: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url.pathname}: ${answer.status}`);
  return new Response(answer.body!.pipeThrough(new DecompressionStream("gzip")), { headers: { "content-type": type } });
}

async function download(): Promise<NeovimProgram> {
  const [module, archive] = await Promise.all([
    WebAssembly.compileStreaming(open(new URL("./files/neovim.wasm.gzip", import.meta.url), "application/wasm")),
    open(new URL("./files/disk.tar.gzip", import.meta.url), "application/x-tar").then((answer) => answer.arrayBuffer()),
  ]);
  return { module, archive };
}

let loading: Promise<NeovimProgram> | undefined;
/** Every Neovim on the page shares one program. The browser makes its code faster while it runs, and that stays. */
export function loadProgram() {
  loading ??= download().catch((error: unknown) => {
    // The network may be back the next time.
    loading = undefined;
    throw error;
  });
  return loading;
}

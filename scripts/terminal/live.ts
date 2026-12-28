// Runs real LazyVim for the drills while `pnpm dev` is up. The page and this file talk over Vite's own socket, which only
// accepts the page itself: it checks a secret token and the host name.
import type { Plugin, WebSocketClient } from "vite";
import type { ClientMessage, Frame } from "../../src/terminal/live.ts";
import { cursorOf, paint } from "./paint.ts";
import type { Session } from "./session.ts";
import { openStage } from "./stage.ts";

/** Sends what changed on screen, at most once every few milliseconds. */
function stream(session: Session, send: (frame: Omit<Frame, "n">) => void) {
  let last: string[] = [];
  let [busy, again] = [false, false];
  const update = async () => {
    if (busy) return void (again = true);
    busy = true;
    do {
      again = false;
      const shot = await session.look();
      if (session.ended()) return send({ ended: true });
      const rows = paint(shot.text).map((runs) => JSON.stringify(runs));
      send({ rows: rows.flatMap((row, y) => (row === last[y] ? [] : [[y, JSON.parse(row)]])), cursor: cursorOf(shot) });
      last = rows;
      await new Promise((done) => setTimeout(done, 8));
    } while (again);
    busy = false;
  };
  session.watch(() => void update());
  return update();
}

export const live = (): Plugin => ({
  name: "vimonkey-live",
  apply: "serve",
  configureServer(server) {
    const { host } = server.config.server;
    // Whoever types here can run commands on this computer, so never offer it to the network.
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      server.ws.on("live:open", ({ n }: ClientMessage["live:open"], client) =>
        client.send("live:frame", { n, ended: true } satisfies Frame),
      );
      return;
    }
    let stage: ReturnType<typeof openStage> | undefined;
    const open = new Map<WebSocketClient, Map<number, { keys: string[]; session?: Session; closed?: true }>>();
    const close = (entry?: { session?: Session; closed?: true }) => {
      if (!entry) return;
      entry.closed = true;
      void entry.session?.close();
    };

    server.ws.on("live:open", async ({ n, id }: ClientMessage["live:open"], client) => {
      if (!open.has(client)) open.set(client, new Map());
      const entry: { keys: string[]; session?: Session; closed?: true } = { keys: [] };
      open.get(client)!.set(n, entry);
      const send = (frame: Omit<Frame, "n">) => {
        if (!entry.closed) client.send("live:frame", { n, ...frame });
      };
      try {
        const session = await (await (stage ??= openStage())).open(id);
        entry.session = session;
        if (entry.closed) return void session.close();
        // Keys pressed before LazyVim was up.
        for (let key = entry.keys.shift(); key !== undefined; key = entry.keys.shift()) await session.key(key);
        entry.keys = [];
        await stream(session, send);
      } catch (error) {
        server.config.logger.warn(
          `No live LazyVim, so the drills show pictures: ${(error as Error).message.split("\n")[0]}`,
        );
        send({ ended: true });
      }
    });
    server.ws.on("live:key", ({ n, key }: ClientMessage["live:key"], client) => {
      const entry = open.get(client)?.get(n);
      if (entry?.session) void entry.session.key(key);
      else entry?.keys.push(key);
    });
    server.ws.on("live:close", ({ n }: ClientMessage["live:close"], client) => {
      close(open.get(client)?.get(n));
      open.get(client)?.delete(n);
    });
    server.ws.on("vite:client:disconnect", (_: undefined, client: WebSocketClient) => {
      open.get(client)?.forEach(close);
      open.delete(client);
    });
    server.httpServer?.on("close", () => void stage?.then((s) => s.close()));
  },
});

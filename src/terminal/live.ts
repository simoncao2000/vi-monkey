/** The rows are lists of text and CSS by turns. Only changed rows are sent. */
export type Frame = { n: number; rows?: [y: number, runs: string[]][]; cursor?: Cursor; ended?: true };
export type Cursor = [x: number, y: number, bar: number];
export type ClientMessage = {
  "live:open": { n: number; id: string };
  "live:key": { n: number; key: string };
  "live:close": { n: number };
};

type Session = { rows: string[][]; cursor?: Cursor | undefined; onFrame?: () => void; over?: true };
const sessions = new Map<number, Session>();
let count = 0;

const send = <K extends keyof ClientMessage>(event: K, data: ClientMessage[K]) => {
  // As text, because Vite only knows the names of its own events.
  const name: string = event;
  import.meta.hot!.send(name, data);
};

if (import.meta.hot) {
  import.meta.hot.on("live:frame", ({ n, rows = [], cursor, ended }: Frame) => {
    const session = sessions.get(n);
    if (!session) return;
    for (const [y, runs] of rows) session.rows[y] = runs;
    session.cursor = cursor;
    if (ended) session.over = true;
    session.onFrame?.();
  });
}

/** Whether this page has a server that may run LazyVim and tmux. The built site has none. */
export const canRunLive = import.meta.hot !== undefined;

/** Real LazyVim, set up for the recording `id`. Null in the built site, which has no server to run it. */
export function openLive(id: string) {
  if (!import.meta.hot) return null;
  const n = count++;
  const session: Session = { rows: [] };
  sessions.set(n, session);
  send("live:open", { n, id });
  return {
    /** Null until it is up, and after it quits. */
    screen: () => (session.over || session.rows.length === 0 ? null : session),
    over: () => session.over === true,
    watch: (onFrame: () => void) => (session.onFrame = onFrame),
    press: (key: string) => send("live:key", { n, key }),
    close() {
      sessions.delete(n);
      send("live:close", { n });
    },
  };
}
export type Live = NonNullable<ReturnType<typeof openLive>>;

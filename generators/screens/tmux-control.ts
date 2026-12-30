// Talks to tmux in its control mode: commands go to its input, and the answers come from its output.
import type { ChildProcessByStdio } from "node:child_process";
import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";

const NAMES: Record<string, string> = {
  "<Esc>": "Escape",
  "<CR>": "Enter",
  "<BS>": "BSpace",
  "<Tab>": "Tab",
  " ": "Space",
  "<ArrowUp>": "Up",
  "<ArrowDown>": "Down",
  "<ArrowLeft>": "Left",
  "<ArrowRight>": "Right",
};
const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;
/** The command that presses a key, or null for a key that tmux cannot press. */
export const keyCommand = (token: string) => {
  const name = NAMES[token] ?? (/^<[CA]-.>$/.test(token) ? token.slice(1, -1).replace("A-", "M-") : undefined);
  return name
    ? `send-keys ${quote(name)}`
    : token.length > 1 && token.startsWith("<")
      ? null
      : `send-keys -l ${quote(token)}`;
};

export function createControl(client: ChildProcessByStdio<Writable, Readable, null>) {
  let ended = false;
  // Answers come in the order of the commands. The first one belongs to new-session itself.
  const waiting: ((lines: string[]) => void)[] = [() => {}];
  let block: { end: RegExp; lines: string[] } | null = null;
  createInterface({ input: client.stdout }).on("line", (line) => {
    if (block?.end.test(line)) {
      waiting.shift()!(block.lines);
      block = null;
    } else if (block) block.lines.push(line);
    else if (line.startsWith("%begin ")) block = { end: new RegExp(`^%(end|error) ${line.slice(7)}$`), lines: [] };
  });
  const over = () => {
    ended = true;
    for (const answer of waiting.splice(0)) answer([]);
  };
  client.on("error", over).on("close", over);
  client.stdin.on("error", () => {});

  return {
    hasEnded: () => ended,
    /** Runs a command and returns the lines of its answer, or none once tmux has ended. */
    ask: (line: string) =>
      new Promise<string[]>((answer) => {
        if (ended) return answer([]);
        waiting.push(answer);
        client.stdin.write(`${line}\n`);
      }),
    end: async () => {
      client.stdin.end();
      if (!ended) await new Promise((done) => client.on("close", done));
    },
  };
}

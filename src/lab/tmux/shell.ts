import { serverLog } from "../project.ts";
import { namesIn, resolve, textOf } from "./files.ts";
import git from "./git.json" with { type: "json" };

const PROMPT = "$ ";
const HELP = [
  "This is a small shell with a sample project. It knows:",
  "  ls  cd  cat  pwd  echo  seq  history  clear  exit",
  "  git status, log, log --oneline, diff, branch and stash list",
  "  npm start, which goes on until ctrl+c",
  "  tmux ls, tmux new -s name, tmux attach -t name, and other tmux commands",
];

/** What a shell can do outside of itself. */
type Host = {
  /** Runs a command of tmux, and returns what it prints. */
  tmux(command: string): string[];
  exit(): void;
};

/** A shell with a few harmless commands. */
export class Shell {
  lines: string[];
  folder: string;
  typed = "";
  /** Where the cursor is in what is typed. */
  at = 0;
  /** The commands that ran, the oldest first. */
  past: string[] = [];
  /** How far back the arrows went in them. */
  #back = 0;
  /** A command goes on until ctrl+c, so there is no prompt. */
  #running = false;
  readonly #host: Host;

  constructor(host: Host, lines: string[] = [], folder = "") {
    this.#host = host;
    this.lines = lines;
    this.folder = folder;
  }

  /** Everything on the screen and above it, in rows of this width, and where the cursor is in them. */
  rows(width: number) {
    if (this.#running) {
      const rows = [...wrap(this.lines, width), ""];
      return { rows, x: 0, y: rows.length - 1 };
    }
    const rows = wrap([...this.lines, PROMPT + this.typed], width);
    const typedRows = wrap([PROMPT + this.typed], width).length;
    const cursor = PROMPT.length + this.at;
    // A full row leaves the cursor at the start of the next one.
    const y = rows.length - typedRows + Math.floor(cursor / width);
    return { rows: y === rows.length ? [...rows, ""] : rows, x: cursor % width, y };
  }

  press(key: string) {
    if (this.#running) {
      if (key !== "<C-c>") return;
      this.lines.push("^C");
      this.#running = false;
      return;
    }
    if (key.length === 1) return this.#insert(key);
    this.#editing[key]?.();
  }
  /** Starts the server of the project, which prints this. */
  #serve(log: string) {
    this.#running = true;
    return log.trimEnd().split("\n");
  }
  /** Types a text, such as a pasted one. The end of a line runs it. */
  paste(text: string) {
    for (const char of text) this.press(char === "\n" ? "<CR>" : char);
  }

  // ---- Editing the line

  #insert(text: string) {
    this.typed = this.typed.slice(0, this.at) + text + this.typed.slice(this.at);
    this.at += text.length;
  }
  #replace(typed: string, at = typed.length) {
    this.typed = typed;
    this.at = at;
  }
  /** Goes to an older command, or back to a newer one. */
  #recall(step: number) {
    this.#back = Math.min(Math.max(this.#back + step, 0), this.past.length);
    this.#replace(this.#back ? this.past.at(-this.#back)! : "");
  }
  readonly #editing: Record<string, () => void> = {
    "<CR>": () => this.#enter(),
    "<BS>": () =>
      this.#replace(
        this.typed.slice(0, Math.max(this.at - 1, 0)) + this.typed.slice(this.at),
        Math.max(this.at - 1, 0),
      ),
    "<Left>": () => (this.at = Math.max(this.at - 1, 0)),
    "<Right>": () => (this.at = Math.min(this.at + 1, this.typed.length)),
    "<Up>": () => this.#recall(1),
    "<Down>": () => this.#recall(-1),
    "<Tab>": () => this.#complete(),
    "<C-a>": () => (this.at = 0),
    "<C-e>": () => (this.at = this.typed.length),
    "<C-u>": () => this.#replace(this.typed.slice(this.at), 0),
    "<C-w>": () => {
      const before = this.typed.slice(0, this.at).replace(/\S*\s*$/, "");
      this.#replace(before + this.typed.slice(this.at), before.length);
    },
    "<C-c>": () => {
      this.lines.push(`${PROMPT}${this.typed}^C`);
      this.#replace("");
    },
    "<C-l>": () => (this.lines = []),
    "<C-d>": () => this.typed || this.#host.exit(),
  };
  /** Finishes the name of a file, as far as only one name fits. */
  #complete() {
    const word = /\S*$/.exec(this.typed.slice(0, this.at))![0];
    const start = word.slice(word.lastIndexOf("/") + 1);
    const folder = resolve(this.folder, word.slice(0, word.length - start.length));
    const names = namesIn(folder).filter((name) => name.startsWith(start));
    if (names.length === 1) this.#insert(names[0]!.slice(start.length));
  }

  // ---- Commands

  #enter() {
    const line = this.typed;
    this.lines.push(PROMPT + line);
    this.#replace("");
    this.#back = 0;
    const [name, ...words] = line.trim().split(/\s+/);
    if (!name) return;
    this.past.push(line);
    const run = Object.hasOwn(this.#commands, name) ? this.#commands[name] : undefined;
    const printed = run ? run(words) : [`sh: ${name}: not in this lab. Type help to see what is.`];
    this.lines.push(...printed);
  }
  readonly #commands: Record<string, (words: string[]) => string[]> = {
    help: () => HELP,
    ls: (words) => {
      const [path = "."] = words.filter((word) => !word.startsWith("-"));
      const full = resolve(this.folder, path);
      const names = textOf(full) === undefined ? namesIn(full) : [path];
      if (!names.length) return [`ls: ${path}: No such file or folder`];
      const hidden = words.some((word) => /^-\w*a/.test(word));
      return [names.filter((name) => hidden || !name.startsWith(".")).join("  ")];
    },
    cd: ([path = "~"]) => {
      const folder = resolve(this.folder, path);
      if (!namesIn(folder).length) return [`cd: ${path}: No such folder`];
      this.folder = folder;
      return [];
    },
    cat: (paths) =>
      paths.flatMap(
        (path) => textOf(resolve(this.folder, path))?.trimEnd().split("\n") ?? [`cat: ${path}: No such file`],
      ),
    pwd: () => [`~/shop/${this.folder}`.replace(/\/$/, "")],
    echo: (words) => [words.join(" ").replace(/["']/g, "")],
    seq: ([last = "10"]) => Array.from({ length: Math.min(Number(last) || 0, 1000) }, (_, i) => String(i + 1)),
    history: () => this.past.map((line, i) => `${String(i + 1).padStart(4)}  ${line}`),
    clear: () => {
      this.lines = [];
      return [];
    },
    exit: () => {
      this.#host.exit();
      return [];
    },
    git: (words) => (git as Record<string, string[]>)[words.join(" ")] ?? [`git ${words.join(" ")}: not in this lab`],
    // The one that has run for a while, and a new one.
    serve: () => this.#serve(serverLog),
    npm: (words) =>
      words.join(" ") === "start"
        ? this.#serve(serverLog.split("\n")[0]!)
        : [`npm ${words.join(" ")}: not in this lab`],
    tmux: (words) => this.#host.tmux(words.join(" ")),
  };
}

const wrap = (lines: string[], width: number) =>
  lines.flatMap((line) => line.match(new RegExp(`.{1,${width}}`, "gu")) ?? [""]);

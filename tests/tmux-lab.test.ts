import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { tokens } from "../src/keys.ts";
import { draw } from "../src/lab/tmux/draw.ts";
import { openShop } from "../src/lab/tmux/index.ts";
import { bindingOf } from "../src/lab/tmux/keys.ts";
import { tasks } from "../src/lab/tmux/tasks.ts";
import type { Tmux } from "../src/lab/tmux/tmux.ts";
import { lessons } from "../src/lessons/index.ts";
import exercises from "../src/data/exercises.json" with { type: "json" };

/** A lab after these keys. */
function after(...steps: string[]) {
  const tmux = openShop();
  steps.forEach((keys) => press(tmux, keys));
  return tmux;
}
/** Presses keys, slowly enough that none of them repeats. */
let now = 0;
function press(tmux: Tmux, keys: string) {
  for (const key of tokens(keys)) tmux.press(key, (now += 1000));
}
const rowsOf = (tmux: Tmux) =>
  draw(tmux).rows.map((runs) =>
    runs
      .filter((_, i) => i % 2 === 0)
      .join("")
      .trimEnd(),
  );
const bottom = (tmux: Tmux) => rowsOf(tmux).at(-1);

// ---- The lab against the lessons

test("every tmux key of the lessons works in the lab", () => {
  const taught = exercises
    .filter(({ lessonId }) => lessons.find(({ id }) => id === lessonId)?.panel === "tmux")
    .map(({ keys }) => tokens(keys))
    .filter(([first]) => first === "<C-b>");
  expect(taught.length).toBeGreaterThan(40);
  for (const [, key] of taught) expect(bindingOf(key!), key).toBeDefined();
});

test("the keys of public/tmux.conf run the same command in the lab", () => {
  const lines = readFileSync("public/tmux.conf", "utf8").matchAll(/^bind (-r )?-N "[^"]*" (\S+) (\S+)/gm);
  const bound = [...lines];
  expect(bound.length).toBeGreaterThan(12);
  for (const [, repeats, name, command] of bound) {
    const key = name!.replace(/^(C-.|Tab)$/, "<$1>");
    expect(bindingOf(key)?.command.split(" ")[0], key).toBe(command);
    expect(bindingOf(key)?.repeats, key).toBe(Boolean(repeats));
  }
});

test("doing what the hints say finishes every task", () => {
  const steps = [
    "<C-b>2",
    "<C-b>[kkVy",
    "<C-b>|",
    "cat src/cart.ts<CR>",
    "<C-b>z",
    "<C-b>z",
    "<C-b>h<C-c>npm start<CR>",
    "<C-b>l<C-b>xy",
    "<C-b>c<C-b>,<C-u>report<CR>",
    "<C-b>]",
    "<C-b>3git diff<CR>",
    "<C-b>sk<CR>",
    "<C-b>sj<CR>",
    "<C-b>:new -s api<CR>",
    "<C-b>d",
    "tmux attach -t shop<CR>",
  ];
  expect(steps).toHaveLength(tasks.length);
  const tmux = openShop();
  tasks.forEach(({ prompt, goal }, i) => {
    expect(goal(tmux), `${prompt}: before`).toBe(false);
    press(tmux, steps[i]!);
    expect(goal(tmux), `${prompt}: after`).toBe(true);
  });
});

// ---- tmux

test("the bottom line names the session and its windows", () => {
  expect(bottom(after())).toBe("[shop] 1:code* 2:server  3:git");
  expect(bottom(after("<C-b>n"))).toBe("[shop] 1:code- 2:server* 3:git");
  expect(bottom(after("<C-b>|<C-b>z"))).toBe("[shop] 1:code*Z 2:server  3:git");
  expect(bottom(after("<C-b>c<C-b>,<C-u>logs<CR>"))).toBe("[shop] 1:code- 2:server  3:git  4:logs*");
});

test("lines between panes join, and a pane shows the end of its text", () => {
  const rows = rowsOf(after("<C-b>|<C-b>-"));
  expect(rows[0]).toMatch(/^import \{ save \} .*│\$$/);
  expect(rows[12]).toMatch(/├─+$/);
  expect(draw(after("<C-b>|<C-b>-")).cursor).toEqual([53, 13, 0]);
});

test("some keys work again without the prefix, for half a second", () => {
  const tmux = after("<C-b>|");
  const width = () => tmux.boxes.get(tmux.pane)!.width;
  const before = width();
  tmux.press("<C-b>", 1e6);
  tmux.press("H", 1e6);
  tmux.press("H", 1e6 + 400);
  expect(width()).toBe(before + 10);
  tmux.press("H", 1e6 + 2000);
  expect(width()).toBe(before + 10);
  expect(tmux.pane.shell.typed).toBe("H");
});

test("the last pane takes its window along, and the last window its session", () => {
  const tmux = after("<C-b>3", "exit<CR>");
  expect(bottom(tmux)).toBe("[shop] 1:code* 2:server");
  press(tmux, "<C-b>&y<C-b>xn");
  expect(tmux.attached?.name).toBe("shop");
  press(tmux, "<C-b>xy");
  expect(tmux.sessions.map(({ name }) => name)).toEqual(["blog"]);
  press(tmux, "tmux kill-session -t blog<CR>tmux ls<CR>");
  expect(tmux.outside.lines.slice(-2)).toEqual(["$ tmux ls", "no sessions"]);
  press(tmux, "tmux new -s next<CR>");
  expect(bottom(tmux)).toBe("[next] 1:sh*");
});

test("panes keep their place in the window when the others turn", () => {
  const tmux = after("<C-b>|<C-b>-<C-b>h");
  const [first, second, third] = tmux.panes;
  press(tmux, "<C-b>}");
  expect(tmux.panes).toEqual([second, first, third]);
  expect(tmux.pane).toBe(first);
  press(tmux, "<C-b><C-o>");
  expect(tmux.panes).toEqual([first, third, second]);
  press(tmux, "<C-b>!");
  expect(tmux.session.windows.map(({ name }) => name)).toEqual(["code", "server", "git", "sh"]);
});

test("the command line and the shells run the same commands", () => {
  const tmux = after("<C-b>:splitw -h<CR>", "tmux split-window -v<CR>");
  expect(tmux.panes).toHaveLength(3);
  press(tmux, "<C-b>:kill-s<CR>");
  expect(bottom(tmux)).toBe("ambiguous command: kill-s, could be: kill-session, kill-server");
  press(tmux, "<C-b>:constructor<CR>");
  expect(bottom(tmux)).toBe("unknown command: constructor");
  press(tmux, "tmux new -s blog<CR>");
  expect(tmux.pane.shell.lines.at(-1)).toMatch(/^sessions should be nested with care/);
  press(tmux, "tmux new -d -s blog<CR><C-b>(");
  expect(tmux.attached?.name).toBe("blog");
  press(tmux, "<C-b>$<C-u>shop<CR>");
  expect(bottom(tmux)).toBe("duplicate session: shop");
});

test("a key that the lab does not have says so", () => {
  expect(bottom(after("<C-b>D"))).toMatch(/^This lab does not have that key/);
  expect(bottom(after("<C-b>D", "x"))).toMatch(/^\[shop\]/);
});

test("the numbers of the panes take you there, and go away by themselves", () => {
  const tmux = after("<C-b>|<C-b>q");
  expect(rowsOf(tmux)[0]).toMatch(/50x25│\$ +49x25$/);
  press(tmux, "1");
  expect(tmux.pane).toBe(tmux.panes[0]);
  press(tmux, "<C-b>q");
  expect(tmux.rests).toBe(false);
  tmux.rest();
  expect(tmux.mode).toBeUndefined();
});

test("the lists choose windows, sessions and copies", () => {
  const tmux = after("<C-b>w");
  expect(rowsOf(tmux).slice(2, 6)).toEqual([
    "(2) - shop: 3 windows (attached)",
    "(3) ├─> + 1: code*",
    "(4) ├─> + 2: server",
    "(5) └─> + 3: git",
  ]);
  press(tmux, "4");
  expect(tmux.window.name).toBe("server");
  press(tmux, "<C-b>slj<CR>");
  expect(tmux.window.name).toBe("code");
  press(tmux, "<C-b>fReferenceError<CR><CR>");
  expect(tmux.window.name).toBe("server");
  press(tmux, "<C-b>=");
  expect(bottom(tmux)).toBe("no buffers");
});

// ---- Copy mode

test("copy mode moves, selects and copies as in Vim", () => {
  const copied = (keys: string) => after(`<C-b>[${keys}`).copied[0]?.text;
  expect(copied("gVy")).toBe("$ cat src/cart.ts\n");
  expect(copied("gwve<CR>")).toBe("cat");
  expect(copied("gj0vjy")).toBe('import { save } from "./api/orders";\ni');
  expect(copied("gj0<C-v>vjllly")).toBe("impo\nimpo");
  expect(copied("gwvwoby")).toBe("$ cat s");
  expect(copied("gv<Esc>y")).toBeUndefined();
});

test("a search in copy mode goes on at the other end", () => {
  const tmux = after("<C-b>[g/sum<CR>");
  const row = () => rowsOf(tmux)[draw(tmux).cursor![1]];
  expect(row()).toMatch(/const sum/);
  press(tmux, "nn");
  expect(row()).toMatch(/return sum/);
  press(tmux, "n");
  expect(row()).toMatch(/const sum/);
  press(tmux, "N");
  expect(row()).toMatch(/return sum/);
  press(tmux, "/nowhere<CR>");
  expect(bottom(tmux)).toBe("No match");
});

test("copy mode scrolls, and q goes back to the shell", () => {
  const tmux = after("seq 100<CR><C-b>[<C-u>");
  expect(rowsOf(tmux)[0]).toMatch(/\[12\/101\]$/);
  press(tmux, "q");
  expect(tmux.pane.mode).toBeUndefined();
  expect(rowsOf(tmux).at(-2)).toBe("$");
});

// ---- The shell

test("the shell shows the sample project", () => {
  const run = (...lines: string[]) => after("<C-b>c", ...lines.map((line) => `${line}<CR>`)).pane.shell.lines;
  expect(run("cd src/api", "ls").at(-1)).toBe("client.ts  orders.ts  users.ts");
  expect(run("cd src", "cd ..", "pwd").at(-1)).toBe("~/shop");
  expect(run("cd nowhere").at(-1)).toBe("cd: nowhere: No such folder");
  expect(run("cat src/views/header.tsx").at(-1)).toBe(`export const Header = () => "Shop";`);
  expect(run("vim").at(-1)).toMatch(/^sh: vim: not in this lab/);
  expect(run("constructor").at(-1)).toMatch(/^sh: constructor: not in this lab/);
});

test("the line of the shell can be edited, finished and called back", () => {
  const typed = (keys: string) => after(`<C-b>c${keys}`).pane.shell;
  expect(typed("cat src/ma<Tab>").typed).toBe("cat src/main.ts");
  expect(typed("ls sr<BS><BS>docs<C-w>tests").typed).toBe("ls tests");
  expect(typed("pwd<CR>ls<CR>").past).toEqual(["pwd", "ls"]);
  const shell = typed("pwd<CR>ls<CR>");
  for (const [key, expected] of [
    ["<Up>", "ls"],
    ["<Up>", "pwd"],
    ["<Up>", "pwd"],
    ["<Down>", "ls"],
    ["<Down>", ""],
  ] as const) {
    shell.press(key);
    expect(shell.typed).toBe(expected);
  }
});

// Plays every exam question in Neovim and Chrome, and says what it leads to.
import { findGoals, type CommandsFor } from "./find-goals.ts";
import { usesLazyVim } from "./draft-exercises.ts";
import { openChrome } from "./play-in-chrome.ts";
import { exportKeys } from "../keymaps/read-lazyvim-keys.ts";
import { exportTmuxKeys } from "../keymaps/read-tmux-keys.ts";
import { FILE_KEYS } from "../../src/data/file-keys.ts";
import { tokens } from "../../src/keys.ts";
import { lessonById, courses } from "../../src/lessons/index.ts";
import { existsSync, writeFileSync } from "node:fs";
const sets: any = {};
for (const c of ["vim", "lazyvim", "tmux"]) {
  const f = new URL(`../../src/lessons/exams/${c}.ts`, import.meta.url);
  if (!existsSync(f)) continue;
  const m: any = await import(f.href);
  sets[c] = m[`${c}Exams`];
}
const lazyvim = await exportKeys();
const panels: any = { ...lazyvim.panels, ...exportTmuxKeys() };
const commandsFor: CommandsFor = (id) => { const l = lessonById.get(id); if (!l) throw new Error("no lesson " + id); return l.panel ? panels[l.panel] : usesLazyVim({ lessonId: id }) ? lazyvim.keys : FILE_KEYS; };
const all: any[] = [];
for (const [c, exams] of Object.entries<any>(sets)) {
  const sections = [...new Set((courses as any)[c].map((l: any) => l.section))] as string[];
  for (const s of sections) if (!exams[s]) console.log(`${c}: no exam for ${s}`);
  for (const [s, qs] of Object.entries<any>(exams)) {
    const at = sections.indexOf(s);
    if (at < 0) console.log("unknown chapter", s);
    for (const l of (courses as any)[c].filter((l: any) => l.section === s && l.keys !== "mixed")) if (!qs.some((q: any) => q.lessonId === l.id)) console.log(`${c}/${s}: nothing on ${l.id}`);
    qs.forEach((q: any, i: number) => {
      const l = lessonById.get(q.lessonId);
      if (!l) return console.log("no lesson", q.lessonId);
      if (sections.indexOf(l.section) > at || (l.course ?? "vim") !== c) console.log(`${c}/${s} ${i + 1}: ${q.lessonId} comes later`);
      const { setup, ...rest } = q;
      all.push({ ...rest, ...(setup && { setup: { cursor: q.cursor, keys: setup } }), where: `${s} ${i + 1}` });
    });
  }
}
const goals = await findGoals(all, commandsFor);
const chrome = await openChrome();
const ready = all.flatMap((q, i) => goals[i] ? [{ q, d: { id: "", par: tokens(q.keys).length, ...q, ...goals[i] } }] : []);
all.forEach((q, i) => { if (!goals[i]) console.log(`NO GOAL ${q.where}: ${q.prompt} | ${q.keys}`); });
const problems = await chrome.playAll(ready.map((r) => r.d));
ready.forEach((r, i) => { if (problems[i]) console.log(`CHROME ${r.q.where}: ${r.q.prompt} | ${r.q.keys} | ${problems[i]!.slice(0, 220).replaceAll("\n", "⏎")}`); });
await chrome.close();
const show = (d: any) => {
  const g = d.goal, pos = (p: number, doc = d.doc) => { const b = doc.slice(0, p).split("\n"); const line = doc.split("\n")[b.length - 1]; const c = b.at(-1).length; return `L${b.length} ${line.slice(0, c)}▮${line.slice(c)}`; };
  if (g.kind === "cursor" || g.kind === "mark") return pos(g.pos);
  if (g.kind === "text") { const A = d.doc.split("\n"), B = g.doc.split("\n"); let s = 0; while (s < Math.min(A.length, B.length) && A[s] === B[s]) s++; let e = 0; while (e < Math.min(A.length, B.length) - s && A.at(-1 - e) === B.at(-1 - e)) e++; return `L${s + 1} -[${A.slice(s, A.length - e).join("⏎")}] +[${B.slice(s, B.length - e).join("⏎")}]`; }
  if (g.kind === "select") return `${g.mode} [${d.doc.slice(g.from, g.to + 1).replaceAll("\n", "⏎")}]`;
  if (g.kind === "register") return `reg ${JSON.stringify(g.text)}`;
  if (g.kind === "view") return `top ${g.top} (from ${d.top})`;
  return g.name;
};
writeFileSync(new URL("./exams.wip.txt", import.meta.url), ready.map(({ q, d }) => `${q.where} [${q.lessonId}] ${q.prompt}\n    ${pos0(d)}  ${d.keys}  =>  ${show(d)}`).join("\n"));
function pos0(d: any) { const b = d.doc.slice(0, d.cursor).split("\n"); const line = d.doc.split("\n")[b.length - 1]; const c = b.at(-1).length; return `L${b.length} ${line.slice(0, c)}▮${line.slice(c)}`; }
console.log(`${all.length} questions, ${ready.length} with a goal, ${problems.filter(Boolean).length} problems in Chrome`);
process.exit();

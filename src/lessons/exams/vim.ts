import type { Question } from "../types.ts";
import { about, run } from "./kit.ts";

const list = about(`Shopping list

2 apple
bread and buter
milk and egs
coffee beans

Pay wth the blue card.`);

const server = about(`const name = "shop"
const port = 30000;
const debug = tru; // slow
const tries = 3;

function start() {
  log("starting", name);
  listen(port) // old code
}

stop(name);`);

const url = about(`  const url = "https://shop.app/cart?id=42&lang=en";
  const next = items.filter((i) => i.count > 0).length;
  const text = total(net, tax, tip) + " euro"

show(url, next, text);`);

const order = about(`const order = await api.load(id, true);
const old = order.items.length;
const old = order.items.length;
send(order, "draft", user);
check("draft");
log("order", order, old, now);

delete temp;
delete cache;
finish();`);

/** Longer than the screen, for questions about moving far. */
const report = about(`// shop/report.js
import { load, save } from "./store.js";
import { euro } from "./money.js";

const DAYS = 30;
const MAX = 100;

function byDate(a, b) {
  return a.date - b.date;
}

function inRange(order, days) {
  const age = Date.now() - order.date;
  return age < days * 86400000;
}

export async function report(shop) {
  const orders = await load(shop);
  const recent = orders.filter((o) => inRange(o, DAYS));
  recent.sort(byDate);

  let total = 0;
  for (const order of recent) {
    total += order.price;
  }

  return {
    shop,
    count: recent.length,
    total: euro(total),
  };
}

export async function saveReport(shop) {
  const data = await report(shop);
  await save("report.json", data);
}

// TODO: send the report by email
// TODO: test with an empty shop
export { DAYS };`);

const form = about(`const fields = ["name", "email", "phone"];
const rules = { name: 3, email: 6 };

function check(form, strict) {
  if (form.valid === false) return show(errors);
  const bad = fields.filter((f) => !form[f]);
  send(form, { retry: true, wait: 500 });
  return bad.length;
}
check(data, true);`);

const page = about(`const title = "Welcom back";
const button = "Buy now";
const link = "/cart?from=home";
const color = "red";

show(title, "top", color);
track("click", button, "header");
render({ text: "Loading...", size: 12 });
print("done");`);

const user = about(`const userName = getUserName(account);
const isActive = account.active && !account.locked;
let message = "Hello dear " + userName;

if (isActive) greet(userName, message);
else log("locked account", account.id);`);

const readme = about(`# Shop

Install it with npm, then
open the settings file and
add your key.

This part is old.
Nobody needs it.
Please remove it.

Run the tests with npm test.
They take a minute.

Questions?
Ask Sam.`);

const cafe = about(`const menu = { open: "9:00", close: "21:00" };
const dishes = ["soup", "salad", "old pasta"];

function price(dish, guests) {
  const base = prices[dish] * guests;
  return round(base, 2);
}

// This note is old.
// Delete it.

print("Today: " + dishes.join(", "));`);

const tips = about(`const tips = load("tips");

if (tips.length > 0) {
const first = tips[0];
show(first.title, first.text);
}

// debug
console.log(tips);
console.log("end of file");
stop(now, later);`);

const messy = about(`const max_users = 19;
const title = "hello";
const tags = ["a",
  "b"];

function run() {
debug(max_users);
    stop(4);
}
run();`);

const colors = about(`let bg = "red";
let line = "red " + "red";

paint(red, bg);
paint(red, line);
await save(bg);
await save(line);
close();
log("done");`);

const rows = about(`// one();
// two();
// three();

milk
eggs
bread
apples

var a = 1
var b = 2
var c = 3`);

const html = about(`const shop = (
<main>
<header>
  <h1>Old title</h1>
  <a href="/home">Home</a>
</header>
<p>This is <b>very</b> long.</p>
<ul>
  <li>Tea</li>
  <li>Honey</li>
</ul>
<button>Buy</button>
</main>
);`);

/** The exam of each chapter. The first questions are on the chapter itself, the rest on the chapters before it. */
export const vimExams: Record<string, Question[]> = {
  "First steps": [
    list("modes", 'Type "fresh " in front of "bread"', { at: "bread", keys: "ifresh <Esc>" }),
    list("modes", 'Fix "egs". Make it "eggs"', { at: "gs\n", keys: "ig<Esc>" }),
    list("hjkl", "Go to the marked letter", { at: "bread", keys: "jjl" }),
    list("hjkl", "Go to the marked letter", { at: "beans", keys: "kkhh" }),
    list("words", 'Go to the word "blue"', { at: "Pay", keys: "www" }),
    list("words", 'Go to the last letter of "egs"', { at: "milk", keys: "eee" }),
    list("words", 'Go back to the word "wth"', { at: "card", keys: "bbb" }),
    list("insert-append", 'There are two of them. Make "apple" say "apples"', { at: "e\nbread", keys: "as<Esc>" }),
    list("insert-append", 'Put a comma after "milk"', { at: "milk", keys: "ea,<Esc>" }),
    list("insert-append", 'Fix "wth". Make it "with"', { at: "Pay", keys: "wai<Esc>" }),
  ],
  "Into insert mode": [
    server("line-ends", "The ; at the end of this line is missing. Add it", { at: "name", keys: "A;<Esc>" }),
    server("line-ends", 'Turn this line into a comment. Put "// " in front of it', {
      at: "tries",
      keys: "I// <Esc>",
    }),
    server("open-lines", 'Add the line "let open = 0;" below this one', { at: "tries", keys: "olet open = 0;<Esc>" }),
    server("open-lines", 'Add the line "// settings" above this one', { at: "name", keys: "O// settings<Esc>" }),
    server("small-fixes", "The port should be 3000. Delete one 0", { at: "0000;", keys: "x" }),
    server("small-fixes", "The port should start with 8, not with 3", { at: "30000", keys: "r8" }),
    server("substitute", "Three tries are too few. Change the 3 to 15", { at: "3;\n\nf", keys: "s15<Esc>" }),
    server("substitute", 'Replace everything from the cursor to the end of the line with ";"', {
      at: " // old",
      keys: "C;<Esc>",
    }),
    server("insert-append", 'Fix "tru". Make it "true"', { at: "debug", keys: "wweae<Esc>" }),
    server("words", 'Go back to the word "port"', { at: "code", keys: "bbbb" }),
  ],
  "Along the line": [
    url("big-words", 'Go to "i.count"', { at: "items", keys: "WW" }),
    url("big-words", 'Go back to "i.count"', { at: "length", keys: "BBB" }),
    url("line-jumps", 'Go to the "const" at the start of this line', { at: "lang", keys: "^" }),
    url("find-char", "Go to the ? in the address", { at: "const url", keys: "f?" }),
    url("find-char", "Go back to the marked /", { at: "lang", keys: "F/;" }),
    url("till-char", "Go to the last letter in front of the )", { at: "total(", keys: "t)" }),
    url("till-char", "Go back to the first letter after the (", { at: "tip)", keys: "T(" }),
    url("small-fixes", 'The id should be 7. Change "42" to "7"', { at: "const url", keys: "f4xr7" }),
    url("line-ends", "The ; at the end of this line is missing. Add it", { at: "net, tax, tip)", keys: "A;<Esc>" }),
    url("open-lines", 'Add the line "// links" above this one', { at: "show", keys: "O// links<Esc>" }),
  ],
  Operators: [
    order("operator-motion", 'Remove ", true" and keep the )', { at: ", true", keys: "dt)" }),
    order("delete-words", 'Remove the word "await" and the space after it', { at: "await", keys: "dw" }),
    order("change-words", 'Rename "temp" to "user"', { at: "temp", keys: "cwuser<Esc>" }),
    order("whole-lines", "This line is there twice. Delete it", { at: "old = order", keys: "dd" }),
    order("counts", "Delete this line and the one below it", { at: "delete temp", keys: "dj" }),
    order("copy-paste", "Swap this line with the one below it", { at: "send", keys: "ddp" }),
    order("repeat", 'Change "draft" to "final" on both lines', {
      at: "draft",
      keys: "cwfinal<Esc>j0fd.",
      every: "draft",
    }),
    order("find-char", 'Go to the marked "u"', { at: "send", keys: "fu" }),
    order("substitute", 'Replace everything after "order." with "size;"', {
      at: "items.length;\nsend",
      keys: "Csize;<Esc>",
    }),
    order("open-lines", 'Add the line "save(order);" above this one', { at: "send", keys: "Osave(order);<Esc>" }),
  ],
  "Between lines": [
    report("relative-jumps", 'Go down to the marked "return"', { at: "let total", keys: "5j" }),
    report("absolute-jumps", "The error is on line 24. Go to that line", { at: "const DAYS", keys: "24G" }),
    report("absolute-jumps", 'Add the line "// done" at the end of the file', {
      at: "const DAYS",
      keys: "Go// done<Esc>",
    }),
    report("paragraph-jumps", "Go down to the marked empty line", { at: "const orders", keys: "}}" }),
    report("half-pages", "Move one full screen up", { at: "const data", keys: "<C-u><C-u>" }),
    report("absolute-jumps", "Go to the first line of the file", { at: "recent.sort", keys: "gg" }),
    report("counts", "Delete both of the TODO lines", { at: "// TODO: send", keys: "dj" }),
    report("operator-motion", "Delete the rest of this line", { at: ": send", keys: "d$" }),
    report("change-words", 'Change "100" to "50"', { at: "const MAX", keys: "f1cw50<Esc>" }),
    report("delete-words", 'Remove the word "await" and the space after it', { at: "const orders", keys: "fadw" }),
  ],
  Search: [
    report("search", 'Go to "sort"', { at: "const DAYS", keys: "/sort<CR>" }),
    report("search", 'Go back up to "now"', { at: "const data", keys: "?now<CR>" }),
    report("search-again", 'Go to the marked "recent". It is the second one below you', {
      at: "const orders",
      keys: "/recent<CR>n",
    }),
    report("search-again", 'You searched for "shop" and went one match too far. Go back to the last one', {
      at: "shop/report",
      setup: "*n",
      keys: "N",
    }),
    report("search-word", 'Go to the function "inRange", from the place that calls it', {
      at: "inRange(o,",
      keys: "#",
    }),
    report("search-word", 'Go to the next use of "order"', { at: "order, days", keys: "*" }),
    report("absolute-jumps", "Go to line 12", { at: "let total", keys: "12G" }),
    report("paragraph-jumps", "Go up to the marked empty line", { at: "count: recent", keys: "{{" }),
    report("copy-paste", "Make a copy of this line, right below it", { at: "recent.sort", keys: "yyp" }),
    report("change-words", 'Change "price" to "total"', { at: "total += order", keys: "fpcwtotal<Esc>" }),
  ],
  Brackets: [
    form("parens", "Call show without anything in its ( )", { at: "errors", keys: "di(" }),
    form("parens", "Delete the condition of this if, and its ( ) too", { at: "valid", keys: "da(" }),
    form("square-curly", "Empty the list of fields, and keep the [ ]", { at: "email", keys: "di[" }),
    form("square-curly", "Empty the rules, and keep the { }", { at: "name: 3", keys: "di{" }),
    form("change-brackets", 'Give check only "form" in its ( )', { at: "strict", keys: "ci(form<Esc>" }),
    form("change-brackets", 'Change what is inside these [ ] to "0"', { at: "f]);", keys: "ci[0<Esc>" }),
    form("search", 'Find "500" and change it to "100"', { at: "const fields", keys: "/500<CR>r1" }),
    form("search-word", 'Go to the next use of "form"', { at: "form, strict", keys: "*" }),
    form("counts", "Delete the whole function, which has 6 lines", { at: "function", keys: "6dd" }),
    form("whole-lines", 'Replace the text of this line with "return bad;"', {
      at: "return bad",
      keys: "ccreturn bad;<Esc>",
    }),
  ],
  Quotes: [
    page("delete-quotes", "Empty the text of the button, and keep the quotes", { at: "now", keys: 'di"' }),
    page("around-quotes", 'Remove "done" and its quotes', { at: "done", keys: 'da"' }),
    page("change-quotes", 'Change the link to "/shop"', { at: "from", keys: 'ci"/shop<Esc>' }),
    page("change-quotes", 'Replace "click" and its quotes with the name event', { at: "click", keys: 'ca"event<Esc>' }),
    page("quotes-review", 'Change "Loading..." to "Wait". You do not have to go there first', {
      at: "render",
      keys: 'ci"Wait<Esc>',
    }),
    page("change-brackets", 'Give show only "title" in its ( )', { at: "top", keys: "ci(title<Esc>" }),
    page("delete-quotes", "Empty the text on both marked lines, and keep the quotes", {
      at: "const title",
      keys: 'di"j.',
    }),
    page("find-char", 'Fix "Welcom". Make it "Welcome"', { at: "const title", keys: "fmae<Esc>" }),
    page("absolute-jumps", "Move this line to the end of the file", { at: "const color", keys: "ddGp" }),
    page("search", 'Go to "header"', { at: "const title", keys: "/header<CR>" }),
  ],
  "Words as objects": [
    user("delete-word-object", 'Delete the word "dear", and one of the spaces next to it', { at: 'ar "', keys: "daw" }),
    user("delete-word-object", 'Delete the word "locked", and keep the space', { at: "cked account", keys: "diw" }),
    user("change-word-object", 'Rename "message" to "text"', { at: "ssage =", keys: "ciwtext<Esc>" }),
    user("change-word-object", 'Change "Hello" to "Hi"', { at: "llo dear", keys: "ciwHi<Esc>" }),
    user("words-review", 'Change "active" to "open"', { at: "tive &&", keys: "ciwopen<Esc>" }),
    user("change-word-object", 'Change "locked" to "closed" inside the message', {
      at: "cked account",
      keys: "ciwclosed<Esc>",
    }),
    user("parens", "Call greet without anything in its ( )", { at: "message);", keys: "di(" }),
    user("search-word", 'Go back to the line that sets "isActive"', { at: "isActive)", keys: "#" }),
    user("operator-motion", "Delete everything from the cursor to the ;, but keep the ;", { at: " &&", keys: "dt;" }),
    user("copy-paste", "Move this line below the next one", { at: "const userName", keys: "ddp" }),
  ],
  Paragraphs: [
    readme("delete-paragraph", "Delete the old part, and the empty line after it", { at: "Nobody", keys: "dap" }),
    readme("delete-paragraph", "Delete the part about the tests, and keep both empty lines", {
      at: "They take",
      keys: "dip",
    }),
    readme("change-paragraph", 'Replace the part about installing with "Run npm install."', {
      at: "open the",
      keys: "cipRun npm install.<Esc>",
    }),
    readme("paragraphs-review", 'Go to the last part and replace it with "Bye."', {
      at: "# Shop",
      keys: "GcipBye.<Esc>",
    }),
    readme("paragraphs-review", "Find the old part, then delete it with the empty line after it", {
      at: "# Shop",
      keys: "/old<CR>dap",
    }),
    readme("delete-paragraph", "Delete the two marked parts, and the empty line after each", {
      at: "Install",
      keys: "dap.",
    }),
    readme("change-word-object", 'Change "minute" to "second"', { at: "nute", keys: "ciwsecond<Esc>" }),
    readme("delete-word-object", 'Delete the word "it", and the space next to it', { at: "it with", keys: "daw" }),
    readme("line-ends", 'Make the title say "# Shop app"', { at: "# Shop", keys: "A app<Esc>" }),
    readme("search-again", 'Go to the second "npm"', { at: "# Shop", keys: "/npm<CR>n" }),
  ],
  "All text objects": [
    cafe("objects-review", "Empty the menu, and keep the { }", { at: "close", keys: "di{" }),
    cafe("objects-review", "Delete the list of dishes, and its [ ] too", { at: "salad", keys: "da[" }),
    cafe("objects-review", 'Give price only "dish" in its ( )', { at: "guests)", keys: "ci(dish<Esc>" }),
    cafe("objects-review", 'Change "9:00" to "noon"', { at: "const menu", keys: 'ci"noon<Esc>' }),
    cafe("objects-review", "Delete the old note, and the empty line after it", { at: "Delete it", keys: "dap" }),
    cafe("objects-review", 'Rename "base" to "sum" on this line', { at: "se = prices", keys: "ciwsum<Esc>" }),
    cafe("change-brackets", 'Change what is inside these [ ] to "0"', { at: "ish] *", keys: "ci[0<Esc>" }),
    cafe("search-again", 'Go to the second "guests"', { at: "const menu", keys: "/guests<CR>n" }),
    cafe("counts", "Delete the 4 lines of this function", { at: "function", keys: "4dd" }),
    cafe("till-char", "Go to the last letter in front of the ;", { at: "const base", keys: "t;" }),
  ],
  "Visual mode": [
    tips("visual", 'Select "first.title"', { at: "first.title", keys: "vt," }),
    tips("visual-other-end", 'Select "now, later". Start with the word under the cursor', {
      at: "later",
      keys: "veobb",
    }),
    tips("visual-lines", "Select the three marked lines", { at: "// debug", keys: "V2j" }),
    tips("visual-lines-act", "Indent the two lines inside the if", { at: "const first", keys: "Vj>" }),
    tips("visual-act", 'Replace "tips.length > 0" with "tips"', { at: "tips.length", keys: "vt)ctips<Esc>" }),
    tips("visual-review", "Copy the two marked lines, and paste them above", {
      at: "console.log(tips",
      keys: "VjyP",
      every: 'console.log(tips);\nconsole.log("end of file");',
    }),
    tips("change-quotes", 'Load "news" in place of "tips"', { at: "const tips", keys: 'ci"news<Esc>' }),
    tips("parens", "Call stop without anything in its ( )", { at: "later", keys: "di(" }),
    tips("find-char", 'Put "await " in front of "load"', { at: "const tips", keys: "f=a await<Esc>" }),
    tips("delete-paragraph", "Delete this whole part, and the empty line after it", { at: "show", keys: "dap" }),
  ],
  "Small edits": [
    messy("redo", 'You deleted "hello", then undid that. Delete it again with redo', {
      at: "hello",
      setup: "dwu",
      keys: "<C-r>",
    }),
    messy("join-lines", "Put the whole list on one line", { at: "const tags", keys: "J" }),
    messy("change-case", 'Write "max_users" in capital letters', { at: "users = 19", keys: "gUiw" }),
    messy("change-case", 'Make the first letter of "hello" a capital letter', { at: "hello", keys: "~" }),
    messy("indent-lines", "This line is inside the function. Indent it one step", { at: "debug", keys: ">>" }),
    messy("indent-lines", "This line is indented too far. Move it one step back", { at: "stop", keys: "<<" }),
    messy("numbers", "Add 5 to the number on this line", { at: "const max", keys: "5<C-a>" }),
    messy("visual-lines-act", "Select the four lines of this function, and delete them", {
      at: "function",
      keys: "V3jd",
    }),
    messy("change-quotes", 'Change "hello" to "Shop"', { at: "const title", keys: 'ci"Shop<Esc>' }),
    messy("change-word-object", 'Rename "debug" to "log"', { at: "bug(", keys: "ciwlog<Esc>" }),
  ],
  "Find your way back": [
    report("jump-list", "You jumped to the end of the file. Go back to where you were", {
      at: "const DAYS",
      setup: "G",
      keys: "<C-o>",
    }),
    report("jump-list", "You jumped to the end, then to the top. Go back to where you were first", {
      at: "let total",
      setup: "Ggg",
      keys: "2<C-o>",
    }),
    report("match-bracket", "Go to the } that ends this function", { at: "{\n  const orders", keys: "%" }),
    report("match-bracket", "Delete the ( ) of filter and everything in them", { at: "((o)", keys: "d%" }),
    report("marks", "Set mark b here, so that you can come back", { at: "recent.sort", keys: "mb", watch: "'b" }),
    report("marks", "Delete all lines from here up to the line of mark a", {
      at: "let total",
      setup: "ma25G",
      keys: "d'a",
    }),
    report("numbers", "Add 10 to the number on this line", { at: "const DAYS", keys: "10<C-a>" }),
    report("join-lines", "Put the three lines of this function on one line", { at: "function byDate", keys: "3J" }),
    report("search", 'Go to "sort"', { at: "const DAYS", keys: "/sort<CR>" }),
    report("change-quotes", 'Change "report.json" to "out.json"', { at: "await save", keys: 'ci"out.json<Esc>' }),
  ],
  "On the screen": [
    report("scroll-line", "You want to see what is around this line. Move it to the middle of the screen", {
      at: "let total",
      top: 11,
      keys: "zz",
      watch: "view",
    }),
    report("scroll-line", "You want to read on from this line. Move it to the top of the screen", {
      at: "export async function report",
      top: 7,
      keys: "zt",
      watch: "view",
    }),
    report("screen-lines", "Go to the last line you can see", { at: "function inRange", top: 10, keys: "L" }),
    report("screen-lines", "Go to the first line you can see", { at: "let total", top: 12, keys: "H" }),
    report("screen-lines", "Go to the line in the middle of the screen", { at: "function byDate", top: 8, keys: "M" }),
    report("match-bracket", "Go to the } that ends this loop", { at: "{\n    total +=", keys: "%" }),
    report("marks", "You set mark a, then went to the end of the file. Go to the exact place of mark a", {
      at: "recent.sort",
      setup: "maG",
      keys: "`a",
    }),
    report("scroll-line", "Move this line to the bottom of the screen", {
      at: "let total",
      top: 19,
      keys: "zb",
      watch: "view",
    }),
    report("change-case", 'Write "report" in capital letters', { at: "report(shop) {\n  const orders", keys: "gUiw" }),
    report("visual-lines-act", "Select both of the TODO lines, and delete them", { at: "// TODO: send", keys: "Vjd" }),
  ],
  Registers: [
    order("registers", "Copy this line to register a", { at: "send", keys: '"ayy', watch: '"a' }),
    order("registers", "Paste register a below this line", { at: "send", setup: '"ayyjyy', keys: '"ap' }),
    order("registers", "You copied line 1, then deleted this line and put it back. Paste the copy above this line", {
      at: "const order",
      setup: "yyjddP",
      keys: '"0P',
    }),
    order("clipboard", 'Copy the word "cache" to the clipboard', { at: "che;", keys: '"+yiw', watch: '"+' }),
    order("clipboard", "Paste the clipboard below this line", { at: "log", setup: '"+yykyy', keys: '"+p' }),
    order("visual-lines-act", "Copy this line and the one below it, then paste them above", {
      at: "send",
      keys: "VjyP",
      every: 'send(order, "draft", user);\ncheck("draft");',
    }),
    order("jump-list", "You jumped to the end of the file. Go back to where you were", {
      at: "send",
      setup: "G",
      keys: "<C-o>",
    }),
    order("join-lines", "Put this line and the next one on one line", { at: "delete temp", keys: "J" }),
    order("change-quotes", 'Change "order" to "new"', { at: "log", keys: 'ci"new<Esc>' }),
    order("registers", 'Copy the word "user" into register b', { at: "user);", keys: '"byiw', watch: '"b' }),
  ],
  "Find and replace": [
    colors("replace-line", 'Change the first "red" on this line to "blue"', {
      at: "let line",
      keys: ":s/red/blue/<CR>",
    }),
    colors("replace-line", 'Change every "red" on this line to "blue"', {
      at: "let line",
      keys: ":s/red/blue/g<CR>",
    }),
    colors("replace-file", 'Change every "red" in the file to "blue"', {
      at: "paint",
      keys: ":%s/red/blue/g<CR>",
      every: "red",
    }),
    colors("replace-file", 'Change every "paint" in the file to "draw"', {
      at: "close",
      keys: ":%s/paint/draw/g<CR>",
      every: "paint",
    }),
    colors("replace-file", 'Remove every "await " in the file', {
      at: "let bg",
      keys: ":%s/await //g<CR>",
      every: "await ",
    }),
    colors("registers", "Copy this line to register b", { at: "close", keys: '"byy', watch: '"b' }),
    colors("clipboard", 'Copy the word "close" to the clipboard', { at: "close", keys: '"+yiw', watch: '"+' }),
    colors("change-case", 'Write "bg" in capital letters', { at: "bg", keys: "gUiw" }),
    colors("replace-line", 'Change both uses of "red" on this line to "tan"', {
      at: "let line",
      keys: ":s/red/tan/g<CR>",
    }),
    colors("absolute-jumps", "Move this line to the top of the file", { at: "close", keys: "ddggP" }),
  ],
  "Many lines at once": [
    rows("visual-block", 'Turn these three comments back into code. Delete each "// "', {
      at: "// one",
      keys: "<C-v>2jlld",
      every: "// ",
    }),
    rows("visual-block", 'Change each "var" to "let"', { at: "var", keys: "<C-v>2jeclet<Esc>", every: "var" }),
    rows("block-insert", 'Put "- " in front of this line and the next 3', { at: "milk", keys: "<C-v>3jI- <Esc>" }),
    rows("block-insert", 'Add ";" at the end of this line and the next 2', { at: "var a", keys: "<C-v>2j$A;<Esc>" }),
    rows("play-macro", 'Macro a adds ";" to a line and moves down. Run it on this line and the next 2', {
      at: "var a",
      setup: "qaA;<Esc>jqu",
      keys: "3@a",
    }),
    rows("record-macro", 'Put " in front of this line and the next 3, and " after each', {
      at: "milk",
      keys: 'qaI"<Esc>A"<Esc>jq3@a',
    }),
    rows("replace-file", 'Change every "var" in the file to "const"', {
      at: "milk",
      keys: ":%s/var/const/g<CR>",
      every: "var",
    }),
    rows("indent-lines", "Indent this line and the next two", { at: "milk", keys: "3>>" }),
    rows("numbers", "Subtract 1 from the number on this line", { at: "var c", keys: "<C-x>" }),
    rows("delete-paragraph", "Delete the shopping list, and the empty line after it", { at: "bread", keys: "dap" }),
  ],
  "Tags and files": [
    html("tags", 'Change the title to "Shop"', { at: "title", keys: "citShop<Esc>" }),
    html("tags", 'Delete "very" and the <b> tags around it', { at: "very", keys: "dat" }),
    html("tags", "Empty the button, and keep its tags", { at: "Buy", keys: "dit" }),
    run("save-quit", "Save your work, and keep the file open", ":w<CR>"),
    run("save-quit", "You are done. Save the file and close it with one command", ":wq<CR>"),
    run("save-quit", "You broke this file. Close it without saving", ":q!<CR>"),
    html("block-insert", 'Put "- " in front of the two marked lines', {
      at: "<li>Tea",
      keys: "<C-v>jI- <Esc>",
      every: "<li>",
    }),
    html("change-quotes", 'Change the link to "/shop"', { at: "<a", keys: 'ci"/shop<Esc>' }),
    html("replace-file", 'Change every "li" in the file to "dt"', {
      at: "<header",
      keys: ":%s/li/dt/g<CR>",
      every: "li",
    }),
    html("copy-paste", "Swap this line with the one below it", { at: "<li>Tea", keys: "ddp" }),
  ],
  "All the power keys": [
    rows("record-macro", "Put ( in front of this line and the next 3, and ) after each", {
      at: "milk",
      keys: "qaI(<Esc>A)<Esc>jq3@a",
    }),
    colors("replace-file", 'Change every "line" in the file to "border"', {
      at: "close",
      keys: ":%s/line/border/g<CR>",
      every: "line",
    }),
    html("tags", 'Change "Home" to "Shop"', { at: "Home", keys: "citShop<Esc>" }),
    order("registers", "Paste register a below this line", { at: "send", setup: '"ayyjyy', keys: '"ap' }),
    messy("numbers", "Subtract 9 from the number on this line", { at: "const max", keys: "9<C-x>" }),
    report("marks", "Delete all lines from here up to the line of mark a", {
      at: "// TODO: send",
      setup: "ma40G",
      keys: "d'a",
    }),
    report("match-bracket", "Delete the { } of this function and everything in them", {
      at: "{\n  const age",
      keys: "d%",
    }),
    report("objects-review", 'Give inRange only "o" in its ( )', { at: "o, DAYS", keys: "ci(o<Esc>" }),
    readme("paragraphs-review", "Find the old part, then delete it with the empty line after it", {
      at: "# Shop",
      keys: "/old<CR>dap",
    }),
    tips("visual-lines-act", "Indent the two lines inside the if", { at: "const first", keys: "Vj>" }),
  ],
};

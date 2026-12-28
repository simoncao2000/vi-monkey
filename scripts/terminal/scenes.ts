/**
 * What to do before a recording. Without an entry it starts in src/cart.ts, on `total` in the last function, with the
 * files orders.ts, cart.ts and tax.ts open. tmux starts in window 1 of the session "shop". Keys are written as in the lessons. Each step of `before` waits until the
 * screen is still. `wait` is text to wait for.
 */
export type Scene = { before?: string | string[]; env?: Record<string, string>; wait?: string };

const TREE = [" e"];
const FOLDER = [" e", "kk"];
const FILES = ["  "];
const GREP = [" /", "total"];
const MENU = ["o", "cart", "."];
const DOCS = ["o", "document", ".", "addEv"];
const README = ":e README.md<CR>";
const LIST = ":silent grep! total<CR>";
const PLACES = ":silent lgrep! total<CR>";
const TABS = " <Tab><Tab>:e src/tax.ts<CR> <Tab><Tab>:e README.md<CR>";
const SESSION = [`:lua require("persistence").save()<CR>:%bd<CR>`, " un"];
const NOTICE = [":lua vim.notify('Saved 3 files')<CR>", " un"];
const PANES = ["<C-b>|", "git log --oneline<CR>", "<C-b>-"];
const COPY = ["git log<CR>", "<C-b>["];
const COPIED = [...COPY, "k", "V", "y", "<C-b>[", "?", "git log<CR>", "vee", "y"];

export const scenes: Record<string, Scene> = {
  " sR": { before: ["  ", "cart", "<Esc>", "<Esc>"] },
  " bP": { before: " bp" },
  " bD": { before: " |" },
  " wd": { before: " |" },
  " wm": { before: " |" },
  "<C-h>": { before: " |" },
  "<C-l>": { before: " |<C-h>" },
  "<C-k>": { before: " -" },
  "<C-j>": { before: " -<C-k>" },
  "<C-s>": { before: "O// ready<Esc>" },
  " cf": { before: ">>" },
  " qs": { before: SESSION },
  " ql": { before: SESSION },
  " qS": { before: SESSION },
  gy: { before: "bb" },
  gK: { before: "j" },
  "[[": { before: "hl" },
  "]]": { before: ["hl", "[["] },
  "[e": { before: "G" },
  "]w": { before: "gg" },
  "]t": { before: "gg" },
  " cd": { before: "j" },
  " ca": { before: "j" },
  " ghp": { before: "j" },
  " ghs": { before: "j" },
  " ghr": { before: "j" },
  " ghu": { before: "j ghs" },
  " s/": { before: "/price<CR>/total<CR>" },
  " sc": { before: ":set wrap<CR>:set nowrap<CR>" },
  " sm": { before: "ma" },
  " sj": { before: "gg''" },
  " su": { before: "O// ready<Esc>u" },
  ' s"': { before: "yiwyy" },
  // The first time it downloads the list of icons.
  " si": { before: [" si", "<Esc>", "<Esc>", ":lua vim.wait(3000)<CR>", " un"] },
  " sq": { before: LIST },
  " xq": { before: LIST },
  " xQ": { before: LIST },
  "]q": { before: LIST },
  "[q": { before: `${LIST}]q]q` },
  " sl": { before: PLACES },
  " xl": { before: PLACES },
  " xL": { before: PLACES },
  " <Tab>d": { before: TABS },
  " <Tab>]": { before: `${TABS} <Tab>f` },
  " <Tab>[": { before: TABS },
  " <Tab>f": { before: TABS },
  " <Tab>l": { before: `${TABS} <Tab>f` },
  " <Tab>o": { before: TABS },
  " S": { before: [" .", "iAsk Mia about prices<Esc>", "q"] },
  " cc": { before: [" cC", "k"], env: { SCREEN_LENS: "1" }, wait: "references" },
  " cC": { env: { SCREEN_LENS: "1" } },
  " uh": { env: { SCREEN_HINTS: "1" }, wait: "price: number" },
  " uw": { before: README },
  " uc": { before: README },
  " cF": { before: README },
  gx: { before: `${README}/https<CR>` },
  " K": { before: `${README}/open<CR>` },
  " ur": { before: "/total<CR>" },
  " n": { before: [" uf", " un"] },
  " un": { before: " uf uf" },
  " snl": { before: NOTICE },
  " snh": { before: NOTICE },
  " sna": { before: NOTICE },
  " snt": { before: NOTICE },
  " snd": { before: NOTICE[0] },
  " dph": { before: " dpp" },
  " dps": { before: [" dpp", " dpp", " un"] },

  tree: { before: TREE },
  "tree m": { before: [...TREE, "<Tab>", "kkk"] },
  "tree p": { before: [...TREE, "y", "kk", " un"] },
  "tree .": { before: FOLDER },
  "tree  /": { before: FOLDER },
  "tree <C-t>": { before: FOLDER },
  "tree <C-c>": { before: FOLDER },
  "tree <BS>": { before: [...FOLDER, "."] },
  "tree [g": { before: [...TREE, "jjjj"] },
  "tree [d": { before: [...TREE, "jjjj"] },
  "tree [e": { before: [...TREE, "jjjj"] },
  "tree [w": { before: [...TREE, "jjjj"] },
  "tree ]g": { before: [...TREE, "kkkk"] },
  "tree ]d": { before: [...TREE, "kkkk"] },
  "tree ]e": { before: [...TREE, "kkkk"] },
  "tree ]w": { before: [...TREE, "kkkk"] },

  picker: { before: FILES },
  "picker <C-k>": { before: [...FILES, "<C-j><C-j>"] },
  "picker <C-u>": { before: [...FILES, "<C-d>"] },
  "picker <C-f>": { before: [...FILES, "cart.ts"] },
  "picker <C-b>": { before: [...FILES, "cart.ts", "<C-f>"] },
  "picker <A-r>": { before: GREP },
  "picker <C-g>": { before: GREP },
  "picker <C-q>": { before: GREP },
  "picker <A-t>": { before: GREP },
  "picker <A-c>": { before: [":cd src<CR>", ...FILES] },

  menu: { before: MENU, wait: "Cart.items" },
  "menu <C-p>": { before: [...MENU, "<C-n>"], wait: "Cart.total" },
  "menu <C-k>": { before: "jf,i" },
  "tmux <C-b>h": { before: PANES },
  "tmux <C-b>j": { before: [...PANES, "<C-b>k"] },
  "tmux <C-b>k": { before: PANES },
  "tmux <C-b>l": { before: [...PANES, "<C-b>h"] },
  "tmux <C-b>;": { before: PANES },
  "tmux <C-b>o": { before: PANES },
  "tmux <C-b>q": { before: PANES },
  "tmux <C-b>x": { before: PANES },
  "tmux <C-b>z": { before: PANES },
  "tmux <C-b>H": { before: PANES },
  "tmux <C-b>J": { before: PANES },
  "tmux <C-b>K": { before: PANES },
  "tmux <C-b>L": { before: PANES },
  "tmux <C-b>E": { before: [...PANES, "<C-b>H", "<C-b>K"] },
  "tmux <C-b> ": { before: PANES },
  "tmux <C-b>{": { before: PANES },
  "tmux <C-b>}": { before: [...PANES, "<C-b>k"] },
  "tmux <C-b><C-o>": { before: PANES },
  "tmux <C-b>!": { before: PANES },
  "tmux <C-b>1": { before: "<C-b>2" },
  "tmux <C-b>p": { before: "<C-b>2" },
  "tmux <C-b><Tab>": { before: ["<C-b>3", "<C-b>1"] },
  "tmux <C-b>]": { before: COPIED },
  "tmux <C-b>=": { before: COPIED },
  "tmux <C-b>#": { before: COPIED },
  "tmux tmux a<CR>": { before: "<C-b>d" },
  "tmux tmux ls<CR>": { before: "<C-b>d" },
  "tmux tmux new -s work<CR>": { before: "<C-b>d" },
  "tmux tmux a -t blog<CR>": { before: "<C-b>d" },

  copy: { before: COPY },
  "copy <C-d>": { before: [...COPY, "g"] },
  "copy G": { before: [...COPY, "g"] },
  "copy /": { before: [...COPY, "g"] },
  "copy n": { before: [...COPY, "?", "commit<CR>"] },
  "copy N": { before: [...COPY, "?", "commit<CR>", "n"] },
  "copy <C-v>": { before: [...COPY, "kkk", "v", "kkllllllll"] },
  "copy o": { before: [...COPY, "k", "V", "kk"] },
  "copy y": { before: [...COPY, "k", "V", "kk"] },
  "copy <Esc>": { before: [...COPY, "k", "V", "kk"] },
  "copy v": { before: [...COPY, "k"] },
  "copy V": { before: [...COPY, "k"] },

  "menu <C-f>": { before: DOCS, wait: "The addEventListener() method" },
  "menu <C-b>": { before: [...DOCS, "<C-f>"] },
};

/** Names of recordings inside a window start with it, as made by screenId. */
const PANEL = /^(tree|picker|menu|tmux|copy) /;
export const inTmux = (id: string) => /^(tmux|copy) /.test(id);
export const keysOf = (id: string) => id.replace(PANEL, "");
export const sceneOf = (id: string): Scene => scenes[id] ?? scenes[PANEL.exec(id)?.[1] ?? ""] ?? {};

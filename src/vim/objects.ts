import { jsxLanguage } from "@codemirror/lang-javascript";

/** From the first character to just past the last one. */
export type Span = readonly [from: number, to: number];
/** `whole` decides which object is nearest, and `take` is the part that gets selected. */
type Found = { whole: Span; take: Span };
type Node = ReturnType<typeof jsxLanguage.parser.parse>["topNode"];

const BRACKETS = ["()", "[]", "{}"];
const QUOTES = ["'", '"', "`"];

const covers = ([from, to]: Span, [a, b]: Span) => from !== to && from <= a && (a === b ? b < to : b <= to);

/** Where the bracket at `from` closes, one past the end, or -1. */
const closing = (text: string, from: number, [open, close]: string) => {
  for (let i = from, depth = 0; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i + 1;
  }
  return -1;
};
const pairsOf = (text: string, pair: string): Span[] =>
  [...text].flatMap((c, i): Span[] => {
    const to = c === pair[0] ? closing(text, i, pair) : -1;
    return to < 0 ? [] : [[i, to]];
  });
const quotesOf = (text: string, quote: string): Span[] =>
  [...text.matchAll(new RegExp(`${quote}[^${quote}]*${quote}`, "g"))].map((m) => [m.index, m.index + m[0].length]);
const matches = (text: string, re: RegExp): Found[] =>
  [...text.matchAll(re)].map((m) => ({
    whole: [m.index, m.index + m[0].length],
    take: [m.index, m.index + m[0].length],
  }));
const trimmed = (text: string, [from, to]: Span): Span => {
  const part = text.slice(from, to);
  const start = from + part.length - part.trimStart().length;
  return [start, Math.max(start, to - (part.length - part.trimEnd().length))];
};
const inEdges = (spans: Span[], inner: boolean): Found[] =>
  spans.map((whole) => ({ whole, take: inner ? [whole[0] + 1, whole[1] - 1] : whole }));

/** Arguments, list items and object fields. Around one also takes one comma. */
function args(text: string, inner: boolean): Found[] {
  return BRACKETS.flatMap((pair) => pairsOf(text, pair)).flatMap(([from, to]) => {
    const [start, end] = [from + 1, to - 1];
    if (start === end) return [];
    const nested: Span[] = [];
    for (const quote of QUOTES.slice(0, 2))
      for (const [a, b] of quotesOf(text.slice(start, end), quote)) nested.push([start + a, start + b]);
    for (const pair of BRACKETS)
      for (const [a, b] of pairsOf(text.slice(start, end), pair)) nested.push([start + a, start + b]);
    const commas = [...text.slice(start, end).matchAll(/,/g)]
      .map((m) => start + m.index)
      .filter((at) => !nested.some(([a, b]) => a <= at && at < b));
    const edges = [from, ...commas, end];
    return edges.slice(1).map((right, i): Found => {
      const [first, last] = [i === 0, i === edges.length - 2];
      const content = trimmed(text, [edges[i]! + 1, right]);
      const whole: Span = [first ? start : edges[i]!, first && !last ? right + 1 : right];
      if (inner) return { whole, take: content };
      return { whole, take: first ? (last ? whole : [content[0], right + 1]) : [edges[i]!, content[1]] };
    });
  });
}

const childrenOf = (node: Node) => {
  const out: Node[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) out.push(child);
  return out;
};
/** Everything between the braces, or null when there is nothing. */
const between = (node: Node): Span | null => {
  const inside = childrenOf(node).slice(1, -1);
  return inside.length ? [inside[0]!.from, inside.at(-1)!.to] : null;
};
const every = (doc: string, visit: (node: Node) => (Span | null)[]) => {
  const out: Span[] = [];
  jsxLanguage.parser.parse(doc).iterate({
    enter: ({ node }) => {
      for (const span of visit(node)) if (span) out.push(span);
    },
  });
  return out;
};
const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunction", "MethodDeclaration"]);
const LISTS = new Set(["ArgList", "ParamList", "ArrayExpression", "ObjectExpression", "ArrayPattern", "ObjectPattern"]);
const BLOCKS = new Set(["Block", "IfStatement", "ForStatement", "WhileStatement", "DoStatement", "SwitchStatement"]);

/** The parts of the code that need a syntax tree: functions, classes and blocks. */
const CODE: Record<string, (node: Node, inner: boolean) => (Span | null)[]> = {
  f: (node, inner) => {
    if (!inner)
      return FUNCTIONS.has(node.name) || (node.name === "ExportDeclaration" && node.getChild("FunctionDeclaration"))
        ? [[node.from, node.to]]
        : [];
    const body = FUNCTIONS.has(node.name) ? node.lastChild : null;
    if (!body) return [];
    return [node.name === "ArrowFunction" ? [body.from, body.to] : null, body.name === "Block" ? between(body) : null];
  },
  c: (node, inner) => {
    if (inner) return node.name === "ClassBody" ? [between(node)] : [];
    return node.name === "ClassDeclaration" || (node.name === "ExportDeclaration" && node.getChild("ClassDeclaration"))
      ? [[node.from, node.to]]
      : [];
  },
  o: (node, inner) => {
    if (inner)
      return node.name === "Block" ? [between(node)] : node.name === "SwitchBody" ? [[node.from, node.to]] : [];
    return BLOCKS.has(node.name) ? [[node.from, node.to]] : [];
  },
};
/** Each item of a list, without the commas. */
const items = (node: Node): Span[] => {
  if (!LISTS.has(node.name)) return [];
  const groups: Node[][] = [[]];
  for (const child of childrenOf(node).slice(1, -1))
    if (child.name === ",") groups.push([]);
    else groups.at(-1)!.push(child);
  return groups.filter((g) => g.length).map((g) => [g[0]!.from, g.at(-1)!.to]);
};

const PATTERNS: Record<string, (text: string, inner: boolean) => Found[]> = {
  a: args,
  b: (text, inner) =>
    inEdges(
      BRACKETS.flatMap((pair) => pairsOf(text, pair)),
      inner,
    ),
  q: (text, inner) =>
    inEdges(
      QUOTES.flatMap((quote) => quotesOf(text, quote)),
      inner,
    ),
  d: (text) => matches(text, /\d+/g),
  e: (text) => matches(text, /(?:[A-Z]|(?<![A-Za-z\d]))[a-z\d]+/g),
  u: (text, inner) => calls(text, /(?<![\w.])[\w.]+(?=\()/g, inner),
  U: (text, inner) => calls(text, /(?<!\w)\w+(?=\()/g, inner),
};
for (const quote of QUOTES) PATTERNS[quote] = (text, inner) => inEdges(quotesOf(text, quote), inner);
for (const pair of [...BRACKETS, "<>"]) {
  // The opening bracket leaves out the spaces next to the brackets.
  PATTERNS[pair[0]!] = (text, inner) =>
    pairsOf(text, pair).map((whole) => ({ whole, take: inner ? trimmed(text, [whole[0] + 1, whole[1] - 1]) : whole }));
  PATTERNS[pair[1]!] = (text, inner) => inEdges(pairsOf(text, pair), inner);
}
const calls = (text: string, name: RegExp, inner: boolean): Found[] =>
  [...text.matchAll(name)].flatMap((m) => {
    const open = m.index + m[0].length;
    const to = closing(text, open, "()");
    return to < 0 ? [] : [{ whole: [m.index, to], take: inner ? [open + 1, to - 1] : [m.index, to] }];
  });

export const OBJECTS = [...Object.keys(CODE), ...Object.keys(PATTERNS), "g"];
export type Side = "" | "n" | "l";

type Kind = { inner: boolean; side?: Side };

const same = (a: Span, b: Span) => a[0] === b[0] && a[1] === b[1];
const isAfter = (span: Span, other: Span) => other[0] <= span[0] && other[1] <= span[1];

/** The smallest find around a span, or else the closest one beside it. With a side, only the closest one there. */
function closest(finds: Found[], from: Span, side: Side): Found | undefined {
  const others = finds.filter(({ whole }) => !covers(from, whole) && !same(from, whole));
  const around = others.filter(({ whole }) => covers(whole, from));
  const size = ({ whole }: Found) => whole[1] - whole[0];
  if (!side && around.length) return around.reduce((a, b) => (size(b) < size(a) ? b : a));
  const beside = others.filter(
    ({ whole }) => !covers(whole, from) && (side === "l" ? isAfter(from, whole) : isAfter(whole, from)),
  );
  const far = ({ whole }: Found) => (side === "l" ? from[1] - whole[1] : whole[0] - from[0]);
  return beside.length ? beside.reduce((a, b) => (far(b) < far(a) ? b : a)) : undefined;
}

/** All objects of this kind on the lines of the cursor, and a way to get those of the whole file. */
function findsFor(doc: string, cursor: Span, id: string, inner: boolean) {
  const text = `${doc}\n`;
  const [start, end] = [
    text.lastIndexOf("\n", cursor[0] - 1) + 1,
    text.indexOf("\n", Math.max(cursor[0], cursor[1] - 1)) + 1,
  ];
  if (CODE[id]) {
    const all = every(doc, (node) => CODE[id]!(node, inner)).map((span) => ({ whole: span, take: span }));
    return { near: all.filter(({ whole }) => start <= whole[0] && whole[1] <= end), all: () => all };
  }
  const moved = ([from, to]: Span): Span => [from + start, to + start];
  const near = PATTERNS[id]!(text.slice(start, end), inner);
  return {
    near: near.map(({ whole, take }): Found => ({ whole: moved(whole), take: moved(take) })),
    all: () => PATTERNS[id]!(text, inner),
  };
}

/**
 * What a LazyVim text object selects, by the rules of its plugin mini.ai: the smallest one around the cursor, or else
 * the next one, looking at the cursor's line before the rest of the file. `side` asks for the next or last one instead.
 * `cursor` is an empty span in Normal mode and the selection in Visual mode.
 */
export function textObject(doc: string, cursor: Span, id: string, { inner, side = "" }: Kind): Span | null {
  if (id === "g") return inner ? trimmed(doc, [0, doc.length]) : [0, doc.length];
  const { near, all } = findsFor(doc, cursor, id, inner);
  const nearest = (from: Span) => closest(near, from, side) ?? closest(all(), from, side);
  let found = nearest(cursor);
  // Doing the same again on what is already selected takes the next larger one.
  if (found && covers(cursor, found.take)) found = nearest(found.whole);
  return found && !covers(cursor, found.take) ? found.take : null;
}

export const MOVES = ["f", "F", "c", "C", "a", "A"];
/** Where `]f` and the like lead: the start of the next function, class or argument, or its end for a capital letter. */
export function codeMove(doc: string, pos: number, key: string, forward: boolean): number | null {
  const id = key.toLowerCase();
  const spans = every(doc, (node) => (id === "a" ? items(node) : CODE[id]!(node, false)));
  const places = spans
    .map(([from, to]) => (key === id ? from : to - 1))
    .filter((at) => (forward ? at > pos : at < pos));
  return places.length ? (forward ? Math.min(...places) : Math.max(...places)) : null;
}

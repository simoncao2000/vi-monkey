type Child = Node | string | null | false;
type Prop = string | number | boolean | null | undefined | ((event: never) => void);

/** Builds an element. Text children are always inserted as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, Prop> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === false || value === undefined || value === null) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value as unknown as EventListener);
    else node.setAttribute(name, value === true ? "" : String(value));
  }
  node.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return node;
}

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Turns `x` in lesson text into a key. */
export const withKeys = (text: string) => text.split("`").map((part, i) => (i % 2 ? el("kbd", {}, part) : part));

/** Shows key names as separate keys, such as "d w". */
export const keyList = (keys: string) => el("span", { class: "keys" }, ...keys.split(" ").map((k) => el("kbd", {}, k)));

import { expect, test } from "vitest";
import { labKeyOf } from "../src/keys.ts";

const pressed = (
  key: string,
  held: { ctrlKey?: true; altKey?: true; shiftKey?: true; altGraph?: true; code?: string } = {},
) =>
  labKeyOf({
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    code: "",
    ...held,
    key,
    getModifierState: (name: string) => name === "AltGraph" && Boolean(held.altGraph),
  } as unknown as KeyboardEvent);

test("a lab gets the names that Neovim has for the keys", () => {
  expect(pressed("a")).toBe("a");
  expect(pressed("H", { shiftKey: true })).toBe("H");
  expect(pressed("s", { ctrlKey: true })).toBe("<C-s>");
  expect(pressed(" ", { ctrlKey: true })).toBe("<C-Space>");
  expect(pressed("Enter")).toBe("<CR>");
  expect(pressed("Escape")).toBe("<Esc>");
  expect(pressed("Delete")).toBe("<Del>");
  expect(pressed("ArrowLeft")).toBe("<Left>");
  expect(pressed("ArrowLeft", { ctrlKey: true, shiftKey: true })).toBe("<C-S-Left>");
});

test("on a Mac, option and a letter count as alt and that letter", () => {
  expect(pressed("∆", { altKey: true, code: "KeyJ" })).toBe("<A-j>");
});

test("a sign that some keyboards type with ctrl and alt is that sign", () => {
  expect(pressed("|", { ctrlKey: true, altKey: true, altGraph: true })).toBe("|");
});

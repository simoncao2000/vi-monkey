import { press } from "../../generators/exercises/press-keys.ts";
import { answer, expect, openLesson, test } from "./app.ts";

test("the tmux course exercises its keys, with either prefix, and shows examples", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "tmux", exact: true }).click();
  await page.getByRole("link", { name: "start: leave and come back" }).click();
  await expect(page.locator("h1")).toHaveText("Leave and come back");
  await page.getByRole("button", { name: "show example: tmux ls" }).click();
  const example = page.locator(".example:visible");
  await expect(example.locator(".screen")).toContainText("shop: 3 windows", { timeout: 12_000 });
  await openLesson(page, "tmux-split");
  await expect(page.locator(".screen")).toContainText("[shop]");
  await press(page, (await answer(page)).replace("<C-b>", "<C-a>"));
  await expect(page.locator(".message")).toContainText("Clean: ");
  await expect(page.locator(".status")).toContainText(/^2\//);
});

test("a shell command can be typed again after a mistake", async ({ page }) => {
  await expect(async () => {
    await page.goto("/");
    await openLesson(page, "tmux-leave");
    expect(await answer(page)).toBe("tmux ls<CR>");
  }).toPass();
  await press(page, "tmux lx<CR>");
  await expect(page.locator(".status")).toContainText(/^1\//);
  await press(page, "tmux ls<CR>");
  await expect(page.locator(".message")).toContainText("Solved, 8 over par: List your sessions");
});

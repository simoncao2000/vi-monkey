import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { judge } from "../src/practice/judge.ts";
import { createPause } from "../src/practice/pause.ts";

const alone = { helped: false, retried: false };

test("an exercise is clean only without help, without another try and without a key too many", () => {
  expect(judge(3, 3, alone)).toEqual({ clean: true, text: "Clean" });
  expect(judge(2, 3, alone).clean).toBe(true);
  expect(judge(5, 3, alone)).toEqual({ clean: false, text: "Solved, 2 over par" });
  expect(judge(3, 3, { helped: true, retried: true })).toEqual({ clean: false, text: "Solved with the keys shown" });
  expect(judge(3, 3, { helped: false, retried: true })).toEqual({ clean: false, text: "Solved on another try" });
});

const key = (name: string, repeat = false) => ({ key: name, repeat }) as KeyboardEvent;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.stubGlobal("window", globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a pause ends by itself, and only once", () => {
  const next = vi.fn();
  const pause = createPause();
  pause.start(1000, next, true);
  vi.advanceTimersByTime(999);
  expect(next).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  pause.skip();
  expect(next).toHaveBeenCalledOnce();
});

test("a key ends a pause sooner, but not right away", () => {
  const next = vi.fn();
  const pause = createPause();
  pause.start(1000, next, true);
  vi.advanceTimersByTime(200);
  pause.skipWith(key("a"));
  vi.advanceTimersByTime(200);
  pause.skipWith(key("Shift"));
  pause.skipWith(key("a", true));
  expect(next).not.toHaveBeenCalled();
  pause.skipWith(key("a"));
  vi.advanceTimersByTime(1000);
  expect(next).toHaveBeenCalledOnce();
});

test("a pause that is stopped, or may not be skipped, does nothing with a key", () => {
  const next = vi.fn();
  const pause = createPause();
  pause.start(1000, next, false);
  vi.advanceTimersByTime(500);
  pause.skipWith(key("a"));
  pause.stop();
  vi.advanceTimersByTime(1000);
  expect(next).not.toHaveBeenCalled();
});

import { expect, test, vi } from "vitest";
import { follow } from "../src/lab/follow.ts";

const task = (goal: string) => ({ prompt: goal, hint: "", goal });
const program = (meets: (goal: string) => boolean | Promise<boolean>) => ({ press() {}, stop: vi.fn(), meets });

test("a task counts once its goal was not met at first, and then is", async () => {
  const tasks = [task("open"), task("save")];
  const done: string[] = [];
  const met = new Set(["open"]);
  const following = follow(
    program((goal) => met.has(goal)),
    () => tasks[done.length],
    ({ goal }) => done.push(goal),
  );
  await following.check();
  expect(done).toEqual([]);
  met.clear();
  await following.check();
  met.add("open").add("save");
  await following.check();
  // The next task is met already, so it has to be undone first.
  expect(done).toEqual(["open"]);
});

test("only one question is open at a time, and the last screen still gets one", async () => {
  const answers: ((met: boolean) => void)[] = [];
  const done = vi.fn();
  const following = follow(
    program(() => new Promise((answer) => answers.push(answer))),
    () => task("open"),
    done,
  );
  void following.check();
  void following.check();
  void following.check();
  expect(answers).toHaveLength(1);
  answers[0]!(false);
  await vi.waitFor(() => expect(answers).toHaveLength(2));
  answers[1]!(true);
  await vi.waitFor(() => expect(done).toHaveBeenCalledOnce());
});

test("an answer that comes after the program is closed does not count", async () => {
  let answer = (_met: boolean) => {};
  const done = vi.fn();
  const closed = program(() => new Promise((resolve) => (answer = resolve)));
  const following = follow(closed, () => task("open"), done);
  const first = following.check();
  answer(false);
  await first;
  const second = following.check();
  following.stop();
  answer(true);
  await second;
  expect(done).not.toHaveBeenCalled();
  expect(closed.stop).toHaveBeenCalledOnce();
});

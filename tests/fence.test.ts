import { execFile, spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { fenced } from "../generators/screens/fence.ts";

const here = mkdtempSync("/tmp/vm-fence-");
const outside = mkdtempSync("/tmp/vm-outside-");
const secret = join(homedir(), `.vimonkey-fence-test-${process.pid}`);
const bystander = spawn("sleep", ["60"]);
const servers: Server[] = [];
let port = 0;

const listen = (at: number | string) =>
  new Promise<Server>((done) => {
    const server = createServer((socket) => socket.end("hello"));
    servers.push(server);
    server.listen(at as never, () => done(server));
  });

beforeAll(async () => {
  writeFileSync(secret, "secret");
  port = ((await listen(0)).address() as { port: number }).port;
  await listen(join(outside, "socket"));
});
afterAll(() => {
  for (const server of servers) server.close();
  bystander.kill();
  for (const path of [here, outside, secret]) rmSync(path, { recursive: true, force: true });
});

const run = ([command, ...args]: string[]) =>
  new Promise<{ failed: boolean; stdout: string }>((done) => {
    execFile(command!, args, { cwd: here, timeout: 5000 }, (error, stdout) => done({ failed: error !== null, stdout }));
  });
const shell = (line: string) => ["/bin/sh", "-c", line];

describe.skipIf(process.platform !== "darwin")("the fence around the recorder", () => {
  test("lets programs work in their own folder", async () => {
    expect((await run(fenced(here, shell("echo hi > a.txt && cat a.txt && node -p 6*7")))).stdout).toBe("hi\n42\n");
  });

  // Every command must work outside the fence, or being refused inside would prove nothing.
  test.each<[string, () => string]>([
    ["write to another folder", () => `echo x > ${outside}/file && rm ${outside}/file`],
    ["write to the home folder", () => `echo secret > ${secret}`],
    ["read the home folder", () => `cat ${secret}`],
    ["use the network", () => `nc -w 1 127.0.0.1 ${port} | grep hello`],
    ["reach another program's socket", () => `nc -w 1 -U ${outside}/socket | grep hello`],
    ["signal another program", () => `kill -0 ${bystander.pid}`],
    ["see the clipboard or other apps", () => `lsappinfo list | grep -q Finder`],
  ])("does not let them %s", async (_, line) => {
    expect((await run(shell(line()))).failed, "without the fence").toBe(false);
    expect((await run(fenced(here, shell(line())))).failed, "inside the fence").toBe(true);
  });

  test("leaves your files alone", async () => {
    await run(fenced(here, shell(`rm -rf ${outside} ${secret}`)));
    expect(existsSync(join(outside, "socket")) && existsSync(secret)).toBe(true);
  });
});

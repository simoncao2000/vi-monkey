import { beforeEach, expect, test, vi } from "vitest";
import { onRequestPost } from "../functions/api/feedback.ts";

const sendMail = vi.hoisted(() => vi.fn<(mail: object) => Promise<void>>());
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail }) }));

type Env = Parameters<typeof onRequestPost>[0]["env"];
const gmail: Env = { GMAIL_USER: "us@example.com", GMAIL_APP_PASSWORD: "secret" };
const post = async (fields: Record<string, string>, origin = "https://example.com", env = gmail) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  const request = new Request("https://example.com/api/feedback", { method: "POST", body, headers: { origin } });
  return (await onRequestPost({ request, env })).status;
};

beforeEach(() => void sendMail.mockReset().mockResolvedValue());

test("a message goes to our own mailbox, and an answer goes to its writer", async () => {
  expect(await post({ message: " dw does nothing ", email: "reader@example.com" })).toBe(204);
  expect(sendMail).toHaveBeenCalledWith({
    from: "us@example.com",
    to: "us@example.com",
    replyTo: "reader@example.com",
    subject: "Vi-monkey feedback",
    text: "dw does nothing",
  });
  expect(await post({ message: "hi", email: "" })).toBe(204);
});

test("nothing is sent for a robot, another site or a form that makes no sense", async () => {
  expect(await post({ message: "buy this", website: "https://spam.example" })).toBe(204);
  expect(await post({ message: "hi" }, "https://other.example")).toBe(403);
  expect(await post({ message: "  " })).toBe(400);
  expect(await post({ message: "a".repeat(10_001) })).toBe(400);
  for (const email of ["reader", "a@b.example, c@d.example", "a@b.example\nBcc: c@d.example", "<a@b.example>"])
    expect(await post({ message: "hi", email }), email).toBe(400);
  expect(sendMail).not.toHaveBeenCalled();
});

test("the form hears about it when the mail does not go out", async () => {
  const log = vi.spyOn(console, "error").mockReturnValue();
  expect(await post({ message: "hi" }, undefined, {})).toBe(503);
  sendMail.mockRejectedValue(new Error("535 wrong password"));
  expect(await post({ message: "hi" })).toBe(502);
  expect(log).toHaveBeenCalledTimes(2);
});

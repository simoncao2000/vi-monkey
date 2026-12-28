import { el } from "../dom.ts";

export function feedback(root: HTMLElement) {
  const status = el("p", { role: "status" });
  const send = el("button", { class: "button" }, "send");
  const form = el(
    "form",
    {
      class: "feedback",
      onsubmit: async (e: SubmitEvent) => {
        e.preventDefault();
        send.disabled = true;
        status.textContent = "Sending…";
        // A host without functions/ may answer with a page, so only the function's own status counts.
        const sent = await fetch("/api/feedback", { method: "POST", body: new FormData(form) }).then(
          (response) => response.status === 204,
          () => false,
        );
        send.disabled = false;
        status.textContent = sent
          ? "Thank you! Your message was sent."
          : "Your message was not sent. It is still here, so you can try again.";
        if (sent) form.reset();
      },
    },
    el("p", {}, "Found a mistake, or is something missing? Write it here."),
    el(
      "label",
      {},
      "message",
      el("textarea", { name: "message", required: true, rows: 8, maxlength: 5000, "aria-describedby": "hint" }),
    ),
    el("p", { id: "hint" }, "If it is about a lesson, name the lesson and the keys you pressed."),
    el(
      "label",
      {},
      "your email, if you want an answer",
      el("input", { name: "email", type: "email", maxlength: 254, autocomplete: "email" }),
    ),
    // Robots fill in every field, and the function drops a message that has this one.
    el("input", { name: "website", hidden: true, autocomplete: "off" }),
    el("div", { class: "actions" }, send, status),
  );
  root.append(
    el("h1", {}, "Feedback"),
    form,
    el(
      "p",
      {},
      "You can also ",
      el(
        "a",
        { class: "text-link", href: "https://github.com/simoncao2000/vi-monkey/issues/new", target: "_blank" },
        "open an issue on GitHub",
      ),
      ", which everyone can read.",
    ),
  );
}

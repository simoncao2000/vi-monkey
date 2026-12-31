/** What the learner did besides typing: `helped` by the hints, or `retried` after a reset. */
export type Help = { helped: boolean; retried: boolean };

/** Whether an exercise was solved without help and without a key too many, and what to say about it. */
export function judge(typed: number, par: number, { helped, retried }: Help): { clean: boolean; text: string } {
  const over = typed - par;
  if (over > 0) return { clean: false, text: `Solved, ${over} over par` };
  if (helped) return { clean: false, text: "Solved with the keys shown" };
  if (retried) return { clean: false, text: "Solved on another try" };
  return { clean: true, text: "Clean" };
}

import { beforeEach, expect, it, vi } from "vitest";

import { clearSession, establishSession, getSessionGeneration } from "@/lib/auth/session-storage";
import { inTurn } from "./reports";

function pending() {
  let answer!: (value: string) => void;
  let refuse!: (error: Error) => void;
  const promise = new Promise<string>((resolve, reject) => { answer = resolve; refuse = reject; });
  return { send: vi.fn(() => promise), answer, refuse };
}

/** Everything that can happen without another answer has happened. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => { clearSession(); });

it("sends a report only after the one before it has been answered", async () => {
  const first = pending(), second = pending();
  const reports = Promise.all([inTurn(first.send), inTurn(second.send)]);
  await settled();
  expect(first.send).toHaveBeenCalledTimes(1);
  expect(second.send).not.toHaveBeenCalled();
  first.answer("first");
  await settled();
  expect(second.send).toHaveBeenCalledTimes(1);
  second.answer("second");
  await expect(reports).resolves.toEqual(["first", "second"]);
});

it("goes on after a refused report and does not repeat it", async () => {
  const first = pending(), second = pending();
  const refused = inTurn(first.send), next = inTurn(second.send);
  first.refuse(new Error("busy"));
  second.answer("second");
  await expect(refused).rejects.toThrow("busy");
  await expect(next).resolves.toBe("second");
  await settled();
  expect(first.send).toHaveBeenCalledTimes(1);
});

it("does not send a waiting report after its page has been left", async () => {
  let open = true;
  const running = pending(), waiting = pending(), other = pending();
  const first = inTurn(running.send, () => open);
  const second = expect(inTurn(waiting.send, () => open)).rejects.toMatchObject({ code: "ERR_CANCELED" });
  const third = inTurn(other.send);
  await settled();
  open = false;
  await settled();
  // The API still calculates the report that was sent, so the next page waits for its end.
  expect(other.send).not.toHaveBeenCalled();
  running.answer("running");
  other.answer("other");
  await expect(first).resolves.toBe("running");
  await second;
  await expect(third).resolves.toBe("other");
  expect(waiting.send).not.toHaveBeenCalled();
});

it("does not let a new account wait for the reports of the former one", async () => {
  establishSession("synthetic-former", getSessionGeneration());
  const running = pending(), waiting = pending(), own = pending();
  const first = inTurn(running.send);
  const second = expect(inTurn(waiting.send)).rejects.toMatchObject({ code: "ERR_CANCELED" });
  await settled();
  clearSession();
  establishSession("synthetic-new", getSessionGeneration());
  own.answer("own");
  await expect(inTurn(own.send)).resolves.toBe("own");
  running.answer("running");
  await first;
  await second;
  expect(waiting.send).not.toHaveBeenCalled();
});

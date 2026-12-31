import { CanceledError } from "axios";

import { getSessionGeneration, isCurrentSession } from "@/lib/auth/session-storage";

/** Whether the page that asked for a report is still open. */
export type Wanted = () => boolean;

let line = { session: -1, end: Promise.resolve() as Promise<unknown> };

/**
 * Sends the reports of this tab one after another. The API calculates one report per account at a
 * time and refuses more, so that purchases always find a free worker.
 *
 * A report that still waits is not sent when its page no longer wants it (`wanted`) or its session
 * has ended. One that was sent is not interrupted, because the API would go on calculating it.
 * Nothing is repeated here: a refusal belongs to the page, which offers a button.
 */
export function inTurn<T>(send: () => Promise<T>, wanted: Wanted = () => true): Promise<T> {
  const session = getSessionGeneration();
  // A new account has a turn of its own.
  if (line.session !== session) line = { session, end: Promise.resolve() };
  const report = line.end.then(() => {
    if (!wanted() || !isCurrentSession(session)) throw new CanceledError();
    return send();
  });
  line.end = report.catch(() => {});
  return report;
}

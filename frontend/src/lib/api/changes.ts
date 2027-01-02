import type { InternalAxiosRequestConfig } from "axios";

let changes = 0;

/** Called for every finished request. A change whose answer was lost counts too, because it may have been made. */
export function countChange(request: InternalAxiosRequestConfig) {
  if (!/^(get|head|options)$/i.test(request.method ?? "get")) changes += 1;
}

/** How many changes this tab has sent to the API. */
export function getChangeCount() {
  return changes;
}

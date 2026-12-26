import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { invalidateSession } from "@/lib/auth/session-storage";
import type { ListParams } from "@/lib/api/list-page";
import { page } from "@/test/page";
import { useServerPage } from "../server-page";

it("resets the page and ignores late responses after filtering or switching accounts", async () => {
  const calls: { params: ListParams; signal: AbortSignal; finish: (value: string) => void }[] = [];
  function fetchPage(params: ListParams, signal: AbortSignal) {
    return new Promise<ReturnType<typeof page<string>>>(resolve => {
      calls.push({ params, signal, finish: value => resolve(page([value])) });
    });
  }
  const { result, rerender, unmount } = renderHook(
    (search: string) => useServerPage(fetchPage, { search }),
    { initialProps: "old" },
  );
  act(() => result.current.go(3));
  rerender("new");
  act(() => invalidateSession("external"));
  expect(calls.map(call => call.params)).toEqual([
    { search: "old", page: 1 }, { search: "old", page: 3 },
    { search: "new", page: 1 }, { search: "new", page: 1 },
  ]);
  expect(calls.map(call => call.signal.aborted)).toEqual([true, true, true, false]);
  await act(async () => calls[3].finish("current"));
  await act(async () => calls.slice(0, 3).forEach(call => call.finish("stale")));
  expect(result.current.data?.results).toEqual(["current"]);
  unmount();
  expect(calls[3].signal.aborted).toBe(true);
});

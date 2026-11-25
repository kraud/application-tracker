// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useStatusChange } from "@/components/applications/useStatusChange";

function deferred() {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useStatusChange", () => {
  it("exposes the new status immediately and until the save finishes", async () => {
    const save = deferred();
    const onError = vi.fn();
    const { result } = renderHook(() => useStatusChange(() => save.promise, onError));

    act(() => result.current.changeStatus("app-1", "Offer"));
    expect(result.current.savingStatus).toEqual({ "app-1": "Offer" });

    await act(async () => save.resolve());
    await waitFor(() => expect(result.current.savingStatus).toEqual({}));
    expect(onError).not.toHaveBeenCalled();
  });

  it("drops the new status and reports it when the save fails", async () => {
    const save = deferred();
    const onError = vi.fn();
    const { result } = renderHook(() => useStatusChange(() => save.promise, onError));

    act(() => result.current.changeStatus("app-1", "Offer"));
    await act(async () => save.reject(new Error("offline")));

    await waitFor(() => expect(result.current.savingStatus).toEqual({}));
    expect(onError).toHaveBeenCalledOnce();
  });
});

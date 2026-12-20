import { afterEach, expect, it, vi } from "vitest";
import { finishSignIn } from "./finish-sign-in";

afterEach(() => vi.unstubAllGlobals());

it.each(["/create", "/dashboard"])("navigates the browser to %s after sync", async (destination) => {
  const replace = vi.fn();
  vi.stubGlobal("window", { location: { replace } });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ destination })));
  await finishSignIn(new AbortController().signal);
  expect(replace).toHaveBeenCalledWith(destination);
});

it("rejects an unexpected destination", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ destination: "/sync-user" })));
  await expect(finishSignIn(new AbortController().signal)).rejects.toThrow("Invalid workspace destination");
});

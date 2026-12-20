import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getUser: vi.fn(),
  upsert: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
  clerkClient: async () => ({ users: { getUser: mocks.getUser } }),
}));

vi.mock("~/server/db", () => ({
  db: { user: { upsert: mocks.upsert }, project: { findFirst: mocks.findFirst } },
}));

describe("post-authentication redirect", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ userId: "user_1" });
    mocks.getUser.mockResolvedValue({
      id: "user_1",
      emailAddresses: [{ emailAddress: "test@example.com" }],
    });
  });

  it.each([[0, "/create"], [2, "/dashboard"]])(
    "routes accounts with %i projects to %s",
    async (count, destination) => {
      mocks.findFirst.mockResolvedValue(count ? { id: "project" } : null);
      const response = await POST();
      expect(mocks.upsert).toHaveBeenCalledOnce();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ destination });
    },
  );

  it("does not sync a user without a session", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    const response = await POST();
    expect(response.status).toBe(401);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});

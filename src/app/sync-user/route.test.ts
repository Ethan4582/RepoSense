import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getUser: vi.fn(),
  upsert: vi.fn(),
  count: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
  clerkClient: async () => ({ users: { getUser: mocks.getUser } }),
}));

vi.mock("~/server/db", () => ({
  db: { user: { upsert: mocks.upsert }, project: { count: mocks.count } },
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
    "redirects accounts with %i projects to %s",
    async (count, destination) => {
      mocks.count.mockResolvedValue(count);
      const response = await GET();
      expect(mocks.upsert).toHaveBeenCalledOnce();
      expect(response.status).toBe(307);
      expect(response.headers.get("Location")).toBe(destination);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    },
  );

  it("does not sync a user without a session", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    const response = await GET();
    expect(response.headers.get("Location")).toBe("/sign-in");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});

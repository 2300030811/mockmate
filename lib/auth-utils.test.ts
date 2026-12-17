import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAdmin } from "./auth-utils";

const { mockGetUser, mockGetProfileFields, mockConstants } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockGetProfileFields: vi.fn(),
  mockConstants: {
    ADMIN_EMAIL: "",
  },
}));

vi.mock("@/utils/supabase/server", () => ({
  createClient: vi.fn(() => ({
    auth: { getUser: mockGetUser },
  })),
}));

vi.mock("@/lib/db/profile-repository", () => ({
  profileRepository: {
    getProfileFields: mockGetProfileFields,
  },
}));

vi.mock("@/lib/constants", () => mockConstants);

describe("requireAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConstants.ADMIN_EMAIL = "";
    mockGetProfileFields.mockResolvedValue({ role: "user" });
  });

  it("denies access when ADMIN_EMAIL is unset even if user has an empty or fallback email", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u1", email: "admin@mockmate.dev", email_confirmed_at: "2026-01-01" } },
      error: null,
    });

    expect(await requireAdmin()).toBe(false);
  });

  it("grants access when user email matches configured ADMIN_EMAIL case-insensitively", async () => {
    mockConstants.ADMIN_EMAIL = "Admin@Example.com";
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u1", email: "admin@example.com", email_confirmed_at: "2026-01-01" } },
      error: null,
    });

    expect(await requireAdmin()).toBe(true);
    expect(mockGetProfileFields).not.toHaveBeenCalled();
  });
});

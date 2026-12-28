import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosClient from "./axiosClient";
import {
  banUser,
  canAccessModeration,
  getModerationReports,
  moderationError,
  normalizeModerationReports,
  reinstateUser,
  reviewModerationReport,
  suspendUser,
  targetPublicIdFromReport,
} from "./moderationService";

vi.mock("./axiosClient", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(axiosClient.post).mockResolvedValue({ data: {} } as never);
});

describe("canAccessModeration", () => {
  it("only ADMIN sees the moderation entry", () => {
    expect(canAccessModeration("ADMIN")).toBe(true);
    expect(canAccessModeration("USER")).toBe(false);
    expect(canAccessModeration(undefined)).toBe(false);
    expect(canAccessModeration(null)).toBe(false);
  });
});

describe("targetPublicIdFromReport", () => {
  it("extracts the publicId for registered-user targets", () => {
    expect(targetPublicIdFromReport({ target: "u:abc-123" })).toBe("abc-123");
    expect(targetPublicIdFromReport({ targetPublicId: "xyz" })).toBe("xyz");
  });

  it("returns null for guest and AI targets (no account to suspend/ban)", () => {
    expect(targetPublicIdFromReport({ target: "g:guest-1" })).toBeNull();
    expect(targetPublicIdFromReport({ target: "ai:mira" })).toBeNull();
    expect(targetPublicIdFromReport({})).toBeNull();
  });
});

describe("normalizeModerationReports", () => {
  it("accepts a Spring Page response", () => {
    const reports = normalizeModerationReports({
      content: [
        {
          id: 7,
          reporter: "u:reporter-1",
          target: "u:target-1",
          reason: "Harassment",
          evidence: "…",
          createdAt: "2026-12-28T10:00:00Z",
          reviewed: false,
        },
      ],
    });
    expect(reports).toEqual([
      {
        id: 7,
        reporter: "u:reporter-1",
        target: "u:target-1",
        targetPublicId: "target-1",
        reason: "Harassment",
        evidence: "…",
        createdAt: "2026-12-28T10:00:00Z",
        reviewed: false,
      },
    ]);
  });

  it("accepts a plain array and tolerates unknown shapes", () => {
    expect(normalizeModerationReports([{ id: 1, reason: "Spam", status: "REVIEWED" }])[0].reviewed).toBe(true);
    expect(normalizeModerationReports(null)).toEqual([]);
    expect(normalizeModerationReports({})).toEqual([]);
  });
});

describe("moderation API calls", () => {
  it("lists reports", async () => {
    vi.mocked(axiosClient.get).mockResolvedValue({ data: [] } as never);
    await expect(getModerationReports()).resolves.toEqual([]);
    expect(axiosClient.get).toHaveBeenCalledWith("/moderation/reports", { params: { page: 0 } });
  });

  it("reviews a report", async () => {
    await reviewModerationReport(7);
    expect(axiosClient.post).toHaveBeenCalledWith("/moderation/reports/7/review", {});
  });

  it("suspends with reason and optional days, bans and reinstates", async () => {
    await suspendUser("target-1", "Repeated harassment", 7);
    expect(axiosClient.post).toHaveBeenCalledWith("/moderation/users/target-1/suspend", {
      reason: "Repeated harassment",
      days: 7,
    });
    await suspendUser("target-1", "Repeated harassment");
    expect(axiosClient.post).toHaveBeenLastCalledWith("/moderation/users/target-1/suspend", {
      reason: "Repeated harassment",
    });
    await banUser("target-1", "Severe abuse");
    expect(axiosClient.post).toHaveBeenLastCalledWith("/moderation/users/target-1/ban", {
      reason: "Severe abuse",
    });
    await reinstateUser("target-1");
    expect(axiosClient.post).toHaveBeenLastCalledWith("/moderation/users/target-1/reinstate", {});
  });

  it("explains a 403 without treating it as a session expiry", () => {
    expect(moderationError({ response: { status: 403 } }, "fallback")).toMatch(/Admin access required/);
    expect(
      moderationError({ response: { status: 400, data: { message: "Reason required" } } }, "fallback"),
    ).toBe("Reason required");
    expect(moderationError(new Error("offline"), "fallback")).toBe("fallback");
  });
});

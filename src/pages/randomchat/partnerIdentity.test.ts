import { describe, expect, it } from "vitest";
import {
  buildRandomJoinPreferences,
  partnerLabel,
  resolvePartnerKind,
} from "./partnerIdentity";

describe("resolvePartnerKind / partnerLabel", () => {
  it("labels an AI match as a fictional AI companion, never a registered member", () => {
    const kind = resolvePartnerKind({ partnerKind: "AI" });
    expect(kind).toBe("AI");
    expect(partnerLabel(kind)).toBe("AI companion — fictional character");
    expect(partnerLabel(kind)).not.toMatch(/registered/i);
  });

  it("AI wins even if a stray partnerGuest flag is present", () => {
    expect(resolvePartnerKind({ partnerKind: "AI", partnerGuest: false })).toBe("AI");
    expect(resolvePartnerKind({ partnerKind: "AI", partnerGuest: true })).toBe("AI");
  });

  it("labels a human guest as Guest (backend: HUMAN + partnerGuest)", () => {
    const kind = resolvePartnerKind({ partnerKind: "HUMAN", partnerGuest: true });
    expect(kind).toBe("GUEST");
    expect(partnerLabel(kind)).toBe("Guest");
    expect(resolvePartnerKind({ partnerKind: "GUEST" })).toBe("GUEST");
  });

  it("labels a human member as Registered member", () => {
    const kind = resolvePartnerKind({ partnerKind: "HUMAN", partnerGuest: false });
    expect(kind).toBe("HUMAN");
    expect(partnerLabel(kind)).toBe("Registered member");
  });

  it("falls back to partnerGuest for older events without partnerKind", () => {
    expect(resolvePartnerKind({ partnerGuest: true })).toBe("GUEST");
    expect(resolvePartnerKind({})).toBe("HUMAN");
  });

  it("never guesses Registered member for an unrecognised kind", () => {
    const kind = resolvePartnerKind({ partnerKind: "SOMETHING_NEW" });
    expect(kind).toBe("UNKNOWN");
    expect(partnerLabel(kind)).toBe("Chat partner");
  });
});

describe("buildRandomJoinPreferences — AI opt-in", () => {
  it("sends aiFallback: false by default (AI mode off)", () => {
    expect(
      buildRandomJoinPreferences({ language: "", interests: "", aiCompanionEnabled: false }),
    ).toEqual({ language: "", interests: [], aiFallback: false });
  });

  it("sends aiFallback: true only when AI companion mode is explicitly enabled", () => {
    expect(
      buildRandomJoinPreferences({
        language: " Hindi ",
        interests: "music, travel,,",
        aiCompanionEnabled: true,
      }),
    ).toEqual({ language: "Hindi", interests: ["music", "travel"], aiFallback: true });
  });
});

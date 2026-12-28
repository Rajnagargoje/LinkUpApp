/**
 * Who the random-chat partner actually is, and how they must be labelled.
 *
 * Backend event shapes (linkup-api RandomChatService):
 *  - Human member: { partnerKind: "HUMAN", partnerGuest: false }
 *  - Human guest:  { partnerKind: "HUMAN", partnerGuest: true }
 *  - AI companion: { partnerKind: "AI", personaId, personaProfile, ... }
 *    (no partnerGuest field)
 *
 * An AI companion is a fictional character, never a registered member, and
 * is only ever matched when the user explicitly opts in (aiFallback: true,
 * default off — see buildRandomJoinPreferences).
 */

export type PartnerKind = "HUMAN" | "GUEST" | "AI" | "UNKNOWN";

export interface PartnerEventFields {
  partnerKind?: string;
  partnerGuest?: boolean;
}

export function resolvePartnerKind(event: PartnerEventFields): PartnerKind {
  switch (event.partnerKind) {
    case "AI":
      return "AI";
    case "GUEST":
      return "GUEST";
    case "HUMAN":
      return event.partnerGuest ? "GUEST" : "HUMAN";
    case undefined:
      // Older backend events without partnerKind: guest flag is all we have.
      return event.partnerGuest ? "GUEST" : "HUMAN";
    default:
      // Unrecognised kind: never guess "registered member".
      return "UNKNOWN";
  }
}

/** Persistent, user-visible identity label for a matched partner. */
export function partnerLabel(kind: PartnerKind): string {
  switch (kind) {
    case "AI":
      return "AI companion — fictional character";
    case "GUEST":
      return "Guest";
    case "HUMAN":
      return "Registered member";
    default:
      return "Chat partner";
  }
}

export interface RandomJoinPreferences {
  language: string;
  interests: string[];
  aiFallback: boolean;
}

/**
 * Join payload for /app/random/join. aiFallback is explicit opt-in only:
 * it is true solely when the user has turned the separate AI companion
 * mode toggle on; the default (and any non-true value) sends false, so
 * the user is matched with people only.
 */
export function buildRandomJoinPreferences(input: {
  language: string;
  interests: string;
  aiCompanionEnabled: boolean;
}): RandomJoinPreferences {
  return {
    language: input.language.trim(),
    interests: input.interests
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, 10),
    aiFallback: input.aiCompanionEnabled === true,
  };
}

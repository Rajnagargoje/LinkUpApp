import axiosClient from "./axiosClient";
import type { Role } from "../common/user.model";

/**
 * Admin moderation API (backend enforces ADMIN on /api/moderation/**;
 * hiding the UI entry for non-admins is only a convenience).
 *
 *   GET  /api/moderation/reports
 *   POST /api/moderation/reports/{id}/review
 *   POST /api/moderation/users/{publicId}/suspend   { reason, days? }
 *   POST /api/moderation/users/{publicId}/ban       { reason }
 *   POST /api/moderation/users/{publicId}/reinstate
 *
 * axiosClient's base URL already ends in /api, so paths here omit it.
 */

export interface ModerationReport {
  id: number | string;
  reporter: string | null;
  /** Raw target identity as stored, e.g. "u:<publicId>", "g:<guestId>", "ai:<personaId>". */
  target: string | null;
  /** Registered user's publicId when the target is an account, else null. */
  targetPublicId: string | null;
  reason: string;
  evidence: string | null;
  createdAt: string | null;
  reviewed: boolean;
}

export function canAccessModeration(role: Role | string | null | undefined): boolean {
  return role === "ADMIN";
}

/**
 * Extract a registered user's publicId from a report target. Guest ("g:")
 * and AI ("ai:") targets have no account to suspend/ban, so they return
 * null and the UI disables account actions for them.
 */
export function targetPublicIdFromReport(report: {
  target?: unknown;
  targetPublicId?: unknown;
}): string | null {
  if (typeof report.targetPublicId === "string" && report.targetPublicId) {
    return report.targetPublicId;
  }
  if (typeof report.target === "string" && report.target.startsWith("u:")) {
    const publicId = report.target.slice(2);
    return publicId || null;
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

/** Normalise one report from either the entity shape or a DTO shape. */
export function normalizeModerationReport(raw: Record<string, unknown>): ModerationReport {
  const target = asString(raw.target) ?? asString(raw.targetId);
  return {
    id: (raw.id as number | string) ?? "",
    reporter: asString(raw.reporter) ?? asString(raw.reporterId),
    target,
    targetPublicId: targetPublicIdFromReport({
      target,
      targetPublicId: raw.targetPublicId,
    }),
    reason: asString(raw.reason) ?? "",
    evidence: asString(raw.evidence),
    createdAt: asString(raw.createdAt),
    reviewed:
      raw.reviewed === true ||
      raw.status === "REVIEWED" ||
      raw.status === "RESOLVED",
  };
}

/** Accept a plain array or a Spring Page ({ content: [...] }) response. */
export function normalizeModerationReports(data: unknown): ModerationReport[] {
  const list = Array.isArray(data)
    ? data
    : Array.isArray((data as { content?: unknown })?.content)
      ? ((data as { content: unknown[] }).content)
      : [];
  return list
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map(normalizeModerationReport);
}

export async function getModerationReports(page = 0): Promise<ModerationReport[]> {
  const { data } = await axiosClient.get("/moderation/reports", { params: { page } });
  return normalizeModerationReports(data);
}

export async function reviewModerationReport(id: number | string): Promise<void> {
  await axiosClient.post(`/moderation/reports/${encodeURIComponent(String(id))}/review`, {});
}

export async function suspendUser(
  publicId: string,
  reason: string,
  days?: number,
): Promise<void> {
  const body: { reason: string; days?: number } = { reason };
  if (days !== undefined && Number.isFinite(days) && days > 0) body.days = Math.floor(days);
  await axiosClient.post(`/moderation/users/${encodeURIComponent(publicId)}/suspend`, body);
}

export async function banUser(publicId: string, reason: string): Promise<void> {
  await axiosClient.post(`/moderation/users/${encodeURIComponent(publicId)}/ban`, { reason });
}

export async function reinstateUser(publicId: string): Promise<void> {
  await axiosClient.post(`/moderation/users/${encodeURIComponent(publicId)}/reinstate`, {});
}

export function isForbidden(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 403;
}

export function moderationError(error: unknown, fallback: string): string {
  if (isForbidden(error)) {
    return "Admin access required. Your account does not have the ADMIN role, or the backend rejected this action.";
  }
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data
    ?.message;
  return typeof message === "string" && message.length < 300 ? message : fallback;
}

import { useCallback, useEffect, useState } from "react";
import { IonIcon, IonSpinner } from "@ionic/react";
import { shieldCheckmarkOutline } from "ionicons/icons";
import toast from "react-hot-toast";
import { useAuth } from "../../../contexts/AuthContext";
import {
  ModerationReport,
  banUser,
  canAccessModeration,
  getModerationReports,
  moderationError,
  reinstateUser,
  reviewModerationReport,
  suspendUser,
} from "../../../service/moderationService";
import { SettingsError, SettingsLayout, SettingsLoading } from "./SettingsLayout";

/**
 * Minimal admin moderation queue: list reports, mark reviewed, and
 * suspend / ban / reinstate the reported account. The entry point is
 * hidden unless the current user has role ADMIN, and the backend still
 * enforces ADMIN on every /api/moderation/** call (403s are shown here,
 * not treated as a logout).
 */
export default function ModerationPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setReports(await getModerationReports());
    } catch (failure) {
      setError(moderationError(failure, "Could not load moderation reports."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (key: string, action: () => Promise<void>, success: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
      toast.success(success);
      await load();
    } catch (failure) {
      toast.error(moderationError(failure, "Action failed. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  const trimmedReason = reason.trim();
  const parsedDays = days.trim() ? Number(days) : undefined;
  const daysValid =
    parsedDays === undefined ||
    (Number.isInteger(parsedDays) && parsedDays > 0 && parsedDays <= 3650);

  if (!canAccessModeration(user?.role)) {
    return (
      <SettingsLayout title="Moderation">
        <div className="settings-empty">
          <IonIcon icon={shieldCheckmarkOutline} />
          <h2>Admin access required</h2>
          <p>
            Moderation is available only to accounts with the ADMIN role. The
            backend enforces this on every moderation request.
          </p>
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout title="Moderation">
      <div className="settings-intro">
        <span className="settings-eyebrow">ADMIN</span>
        <h1>Moderation queue.</h1>
        <p>Review reports and restrict accounts that break the rules.</p>
      </div>

      <section className="settings-card settings-form">
        <label htmlFor="moderation-reason">Reason (required to suspend or ban)</label>
        <textarea
          id="moderation-reason"
          value={reason}
          maxLength={500}
          placeholder="Why is this account being restricted?"
          onChange={(event) => setReason(event.target.value)}
        />
        <label htmlFor="moderation-days">Suspension length in days (optional)</label>
        <input
          id="moderation-days"
          type="number"
          min={1}
          max={3650}
          value={days}
          placeholder="Leave blank for the backend default"
          onChange={(event) => setDays(event.target.value)}
        />
        {!daysValid && (
          <p className="settings-status" role="alert">
            Enter a whole number of days between 1 and 3650, or leave it blank.
          </p>
        )}
      </section>

      <button
        className="settings-outline settings-full"
        disabled={loading || busy !== null}
        onClick={() => void load()}
      >
        Refresh reports
      </button>

      {loading ? (
        <SettingsLoading text="Loading reports…" />
      ) : error && reports.length === 0 ? (
        <SettingsError text={error} retry={() => void load()} />
      ) : reports.length === 0 ? (
        <div className="settings-empty">
          <IonIcon icon={shieldCheckmarkOutline} />
          <h2>No reports</h2>
          <p>New user reports will appear here for review.</p>
        </div>
      ) : (
        <section className="settings-card">
          {reports.map((report) => {
            const publicId = report.targetPublicId;
            const accountActionDisabled =
              busy !== null || !publicId || !trimmedReason || !daysValid;
            return (
              <article className="moderation-report" key={String(report.id)}>
                <strong>
                  Report #{String(report.id)}
                  {report.reviewed ? " · Reviewed" : " · Open"}
                </strong>
                <small>
                  Target: {report.target ?? "unknown"}
                  {report.reporter ? ` · Reporter: ${report.reporter}` : ""}
                  {report.createdAt
                    ? ` · ${new Date(report.createdAt).toLocaleString()}`
                    : ""}
                </small>
                <p>{report.reason || "(no reason given)"}</p>
                {report.evidence && (
                  <details>
                    <summary>Evidence</summary>
                    <p className="moderation-evidence">{report.evidence}</p>
                  </details>
                )}
                {!publicId && (
                  <p className="settings-footnote">
                    Guest/AI target — no registered account to suspend or ban.
                  </p>
                )}
                <div className="moderation-actions">
                  <button
                    className="settings-outline compact"
                    disabled={busy !== null || report.reviewed}
                    onClick={() =>
                      void act(
                        `review-${report.id}`,
                        () => reviewModerationReport(report.id),
                        "Report marked reviewed",
                      )
                    }
                  >
                    {busy === `review-${report.id}` ? <IonSpinner /> : "Mark reviewed"}
                  </button>
                  <button
                    className="settings-outline compact"
                    disabled={accountActionDisabled}
                    onClick={() =>
                      publicId &&
                      void act(
                        `suspend-${report.id}`,
                        () => suspendUser(publicId, trimmedReason, parsedDays),
                        "User suspended",
                      )
                    }
                  >
                    Suspend
                  </button>
                  <button
                    className="settings-outline compact"
                    disabled={accountActionDisabled}
                    onClick={() =>
                      publicId &&
                      void act(
                        `ban-${report.id}`,
                        () => banUser(publicId, trimmedReason),
                        "User banned",
                      )
                    }
                  >
                    Ban
                  </button>
                  <button
                    className="settings-outline compact"
                    disabled={busy !== null || !publicId}
                    onClick={() =>
                      publicId &&
                      void act(
                        `reinstate-${report.id}`,
                        () => reinstateUser(publicId),
                        "User reinstated",
                      )
                    }
                  >
                    Reinstate
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
      {error && reports.length > 0 && (
        <p className="settings-status" role="alert">
          {error}
        </p>
      )}
      <p className="settings-footnote">
        Suspend/ban use the reason above. Every action is authorised
        by the backend; this screen only sends the request.
      </p>
    </SettingsLayout>
  );
}

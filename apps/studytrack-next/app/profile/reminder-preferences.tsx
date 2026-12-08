"use client";

import { useEffect, useState, type FormEvent } from "react";
import { dateKey } from "@/domain/study/planning";
import { defaultReminderPreferences, reminderLabels } from "@/domain/study/reminders";
import { reminderCategories, type ReminderPreferences as Settings } from "@/domain/study/schema";

type ReminderSnapshot = { reminderPreferences: Settings | null; csrf: string; revision: string };

async function loadReminders(signal?: AbortSignal): Promise<ReminderSnapshot> {
  const response = await fetch("/api?view=reminders&date=" + dateKey(), { cache: "no-store", signal });
  if (!response.ok) throw new Error("Reminder preferences could not be loaded.");
  return response.json();
}

export function ReminderPreferences() {
  const [snapshot, setSnapshot] = useState<ReminderSnapshot | null>(null);
  const [draft, setDraft] = useState(defaultReminderPreferences);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const changed = reminderCategories.some((category) => draft[category] !==
    (snapshot?.reminderPreferences ?? defaultReminderPreferences)[category]);

  useEffect(() => {
    const abort = new AbortController();
    void loadReminders(abort.signal).then((value) => {
      if (abort.signal.aborted) return;
      setSnapshot(value);
      setDraft(value.reminderPreferences ?? defaultReminderPreferences);
    }).catch(() => {
      if (!abort.signal.aborted) setError("Reminder preferences could not be loaded.");
    });
    return () => abort.abort();
  }, [attempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!snapshot || busy || !changed) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api?date=" + dateKey(), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": snapshot.csrf, "If-Match": snapshot.revision },
        body: JSON.stringify({ reminderPreferences: draft }),
      });
      if (response.status === 409) {
        setSnapshot(null);
        const latest = await loadReminders();
        if (latest.csrf !== snapshot.csrf) throw new Error("Sign in again to edit your reminder preferences.");
        setSnapshot(latest);
        setDraft(latest.reminderPreferences ?? defaultReminderPreferences);
        throw new Error("Your workspace changed. Review your saved preferences before trying again.");
      }
      const revision = response.headers.get("etag");
      if (!response.ok || !revision) throw new Error("Reminder preferences could not be saved.");
      setSnapshot({ ...snapshot, reminderPreferences: draft, revision });
      setSaved(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Reminder preferences could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="profile-reminders" id="notification-preferences" aria-labelledby="profile-reminders-title">
      <h2 id="profile-reminders-title">Notification preferences</h2>
      <p>Choose which reminders appear in your workspace bell.</p>
      {snapshot && <form onSubmit={submit}>
        <fieldset disabled={busy} aria-label="Reminder categories">
          {reminderCategories.map((category) => (
            <label key={category}>
              <input type="checkbox" checked={draft[category]} onChange={(event) => {
                setDraft({ ...draft, [category]: event.target.checked });
                setSaved(false);
              }} />
              {reminderLabels[category]}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="btn btn-white btn-small" disabled={busy || !changed}>
          {busy ? "Saving…" : "Save preferences"}
        </button>
      </form>}
      {!snapshot && !error && <p role="status">Loading reminder preferences…</p>}
      {error && <p role="alert">{error}</p>}
      {error && !snapshot && <button type="button" className="account-profile-link" onClick={() => {
        setError("");
        setAttempt((value) => value + 1);
      }}>Retry loading preferences</button>}
      {saved && <p role="status">Notification preferences saved.</p>}
    </section>
  );
}

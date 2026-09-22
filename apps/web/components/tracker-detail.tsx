"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, Mail, MessageSquare, Pause, Play, RefreshCw, Trash2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import {
  displayCondition,
  displayFrequency,
  displayStatus,
  displayValueType,
  formatRelativeDate,
  latestValue,
  numericHistory,
  previousValue,
  type Tracker,
  type TrackerNotificationSettings
} from "../lib/trackers";
import { Badge, StatCard } from "./ui";
import { HistoryChart } from "./history-chart";

const watchedTypes = [
  ["PRICE", "Prix"],
  ["AVAILABILITY", "Stock"],
  ["TEXT", "Texte"],
  ["NUMBER", "Nombre"],
  ["RATING", "Note"],
  ["DATE", "Date"]
] as const;

export function TrackerDetail({ id }: { id: string }) {
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [notificationSettings, setNotificationSettings] = useState<TrackerNotificationSettings | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadTracker() {
    setMessage(null);
    setLoading(true);
    try {
      const [nextTracker, nextSettings] = await Promise.all([
        apiFetch<Tracker>(`/trackers/${id}`),
        apiFetch<TrackerNotificationSettings>(`/trackers/${id}/notification-settings`)
      ]);
      setTracker(nextTracker);
      setNotificationSettings(nextSettings);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Impossible de charger cette surveillance");
    } finally {
      setLoading(false);
    }
  }

  async function checkNow() {
    setMessage("Checking page...");
    try {
      const result = await apiFetch<{ rawValue?: string }>(`/trackers/${id}/check`, { method: "POST" });
      setMessage(result.rawValue ? `Valeur actuelle trouvée: ${result.rawValue}` : "Vérification terminée");
      await loadTracker();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "La vérification a échoué");
    }
  }

  async function togglePause() {
    if (!tracker) {
      return;
    }
    const nextStatus = tracker.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    setTracker(await apiFetch<Tracker>(`/trackers/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) }));
  }

  async function deleteTracker() {
    if (!confirm("Supprimer cette surveillance et son historique ?")) {
      return;
    }
    await apiFetch(`/trackers/${id}`, { method: "DELETE" });
    window.location.href = "/dashboard";
  }

  async function saveNotificationSettings(nextSettings: TrackerNotificationSettings) {
    setNotificationSettings(nextSettings);
    const saved = await apiFetch<TrackerNotificationSettings>(`/trackers/${id}/notification-settings`, {
      method: "PATCH",
      body: JSON.stringify(nextSettings)
    });
    setNotificationSettings(saved);
    setMessage("Réglages d'alerte enregistrés.");
  }

  useEffect(() => {
    void loadTracker();
  }, [id]);

  const chartData = useMemo(() => (tracker ? numericHistory(tracker) : []), [tracker]);
  const lastCapturedAt = tracker?.values[0]?.capturedAt;

  if (loading && !tracker) {
    return <p className="text-sm text-muted">Chargement...</p>;
  }

  if (!tracker) {
    return <p className="rounded bg-rose-100 p-3 text-sm text-rose-800">{message ?? "Surveillance introuvable"}</p>;
  }

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-semibold">{tracker.name}</h1>
            <Badge tone={tracker.status === "ACTIVE" ? "good" : "warn"}>{displayStatus(tracker.status)}</Badge>
          </div>
          <p className="mt-1 max-w-3xl break-all text-sm text-muted">{tracker.url}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={togglePause} className="focus-ring inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm">
            {tracker.status === "ACTIVE" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {tracker.status === "ACTIVE" ? "Mettre en pause" : "Reprendre"}
          </button>
          <button onClick={checkNow} className="focus-ring inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white">
            <RefreshCw className="h-4 w-4" />
            Vérifier maintenant
          </button>
          <button onClick={deleteTracker} className="focus-ring inline-flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            <Trash2 className="h-4 w-4" />
            Supprimer
          </button>
        </div>
      </div>

      {message ? <p className="mt-5 rounded bg-amber-100 p-3 text-sm text-amber-900">{message}</p> : null}

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <StatCard label="Valeur actuelle" value={latestValue(tracker)} detail={displayValueType(tracker.valueType)} />
        <StatCard label="Valeur précédente" value={previousValue(tracker)} detail={displayCondition(tracker.conditionOperator)} />
        <StatCard label="Dernière vérification" value={formatRelativeDate(lastCapturedAt)} detail={lastCapturedAt ? new Date(lastCapturedAt).toLocaleString("fr-FR") : "Aucune vérification"} />
        <StatCard label="Rythme" value={displayFrequency(tracker.frequency)} detail={tracker.conditionValue ? `Objectif ${tracker.conditionValue}` : "Aucun objectif"} />
      </div>

      {tracker.lastError ? <p className="mt-5 rounded bg-rose-100 p-3 text-sm text-rose-800">{tracker.lastError}</p> : null}

      <section className="mt-6 rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Historique</h2>
          <Badge tone="neutral">{tracker.values.length} valeurs</Badge>
        </div>
        <HistoryChart data={chartData} />
      </section>

      {notificationSettings ? (
        <section className="mt-6 rounded-md border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <Bell className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-xl font-semibold">Alertes de ce suivi</h2>
              <p className="text-sm text-muted">Utilisez les réglages généraux ou choisissez des alertes propres à ce suivi.</p>
            </div>
          </div>
          <label className="mt-5 flex items-center justify-between rounded-md border border-border px-4 py-3 text-sm">
            <span>Réglages personnalisés</span>
            <input
              type="checkbox"
              checked={notificationSettings.useCustomSettings}
              onChange={(event) => void saveNotificationSettings({ ...notificationSettings, useCustomSettings: event.target.checked })}
              className="h-4 w-4 accent-emerald-600"
            />
          </label>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <button
              onClick={() => void saveNotificationSettings({ ...notificationSettings, useCustomSettings: true, emailEnabled: !notificationSettings.emailEnabled })}
              className="focus-ring flex items-center justify-between rounded-md border border-border p-4 text-left"
            >
              <span className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-primary" />
                Email
              </span>
              <Badge tone={notificationSettings.emailEnabled ? "good" : "neutral"}>{notificationSettings.emailEnabled ? "Activé" : "Désactivé"}</Badge>
            </button>
            <button
              onClick={() => void saveNotificationSettings({ ...notificationSettings, useCustomSettings: true, smsEnabled: !notificationSettings.smsEnabled })}
              className="focus-ring flex items-center justify-between rounded-md border border-border p-4 text-left"
            >
              <span className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-primary" />
                SMS
              </span>
              <Badge tone={notificationSettings.smsEnabled ? "good" : "neutral"}>{notificationSettings.smsEnabled ? "Activé" : "Désactivé"}</Badge>
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {watchedTypes.map(([key, label]) => (
              <label key={key} className="flex items-center justify-between rounded-md border border-border px-4 py-3 text-sm">
                <span>{label} change</span>
                <input
                  type="checkbox"
                  checked={notificationSettings.notifyOn[key] ?? true}
                  onChange={(event) =>
                    void saveNotificationSettings({
                      ...notificationSettings,
                      useCustomSettings: true,
                      notifyOn: { ...notificationSettings.notifyOn, [key]: event.target.checked }
                    })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-6 rounded-md border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Valeurs enregistrées</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2">Valeur</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {tracker.values.map((value) => (
                <tr key={`${value.capturedAt}-${value.rawValue}`} className="border-t border-border">
                  <td className="py-3 font-medium">{value.rawValue}</td>
                  <td className="text-muted">{new Date(value.capturedAt).toLocaleString("fr-FR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

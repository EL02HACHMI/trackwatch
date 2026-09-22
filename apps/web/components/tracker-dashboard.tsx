"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bell, RefreshCw, Search } from "lucide-react";
import { apiFetch } from "../lib/api";
import { displayStatus, formatRelativeDate, latestValue, numericHistory, type Notification, type Tracker } from "../lib/trackers";
import { Badge, StatCard } from "./ui";
import { HistoryChart } from "./history-chart";

export function TrackerDashboard() {
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadTrackers() {
    setError(null);
    setLoading(true);
    try {
      const searchParams = new URLSearchParams();
      if (query) {
        searchParams.set("q", query);
      }
      if (status !== "ALL") {
        searchParams.set("status", status);
      }
      const suffix = searchParams.toString() ? `?${searchParams.toString()}` : "";
      const [trackerResult, notificationResult] = await Promise.all([
        apiFetch<Tracker[]>(`/trackers${suffix}`),
        apiFetch<Notification[]>("/notifications")
      ]);
      setTrackers(trackerResult);
      setNotifications(notificationResult);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Impossible de charger les surveillances");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTrackers();
  }, [query, status]);

  const activeCount = trackers.filter((tracker) => tracker.status === "ACTIVE").length;
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const latestTracker = trackers[0];
  const chartData = useMemo(() => (latestTracker ? numericHistory(latestTracker) : []), [latestTracker]);
  const checksCount = trackers.reduce((sum, tracker) => sum + tracker.values.length, 0);
  const latestCheck = trackers
    .flatMap((tracker) => tracker.values.map((value) => value.capturedAt))
    .sort()
    .at(-1);

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Tableau de bord</h1>
          <p className="mt-1 text-sm text-muted">Vos surveillances et alertes en cours.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadTrackers} className="focus-ring inline-flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-semibold">
            <RefreshCw className="h-4 w-4" />
            Actualiser
          </button>
          <Link href="/dashboard/trackers/new" className="focus-ring rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white">Nouvelle surveillance</Link>
        </div>
      </div>

      {error ? <p className="mt-5 rounded bg-rose-100 p-3 text-sm text-rose-800">{error}</p> : null}

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr_180px]">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher par nom ou lien" className="focus-ring h-11 w-full rounded-md border border-border bg-card pl-10 pr-3 text-sm" />
        </label>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="focus-ring h-11 rounded-md border border-border bg-card px-3 text-sm">
          <option value="ALL">Tous les états</option>
          <option value="ACTIVE">Actif</option>
          <option value="PAUSED">En pause</option>
          <option value="ERROR">En erreur</option>
        </select>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Surveillances" value={`${trackers.length} / 50`} detail={`${activeCount} actives`} />
        <StatCard label="Vérifications" value={String(checksCount)} detail="Valeurs enregistrées" />
        <StatCard label="Dernière valeur" value={latestTracker ? latestValue(latestTracker) : "n/a"} detail={latestTracker?.name ?? "Aucune surveillance"} />
        <StatCard label="Dernière vérification" value={formatRelativeDate(latestCheck)} detail="Mise à jour récente" />
        <StatCard label="Problèmes" value={String(trackers.filter((tracker) => tracker.status === "ERROR").length)} detail="À vérifier" />
        <StatCard label="Alertes" value={String(unreadCount)} detail="Non lues" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_0.9fr]">
        <section className="rounded-md border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">{latestTracker ? `Historique de ${latestTracker.name}` : "Historique"}</h2>
          <HistoryChart data={chartData} />
        </section>
        <section className="rounded-md border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">Surveillances</h2>
          {loading ? <p className="mt-4 text-sm text-muted">Chargement...</p> : null}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-2">Nom</th>
                  <th>Lien</th>
                  <th>Valeur actuelle</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {trackers.map((tracker) => (
                  <tr key={tracker.id} className="border-t border-border">
                    <td className="py-3"><Link className="font-medium text-primary" href={`/dashboard/trackers/${tracker.id}`}>{tracker.name}</Link></td>
                    <td className="max-w-[240px] truncate text-muted">{tracker.url}</td>
                    <td>{latestValue(tracker)}</td>
                    <td><Badge tone={tracker.status === "ACTIVE" ? "good" : "warn"}>{displayStatus(tracker.status)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && trackers.length === 0 ? <p className="py-6 text-sm text-muted">Aucune surveillance pour le moment.</p> : null}
          </div>
        </section>
      </div>
      <section className="mt-6 rounded-md border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Alertes</h2>
        </div>
        <div className="mt-4 grid gap-3">
          {notifications.slice(0, 6).map((notification) => (
            <article key={notification.id} className="rounded border border-border p-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{notification.title}</p>
                <Badge tone={notification.read ? "neutral" : "good"}>{notification.read ? "Lue" : "Nouvelle"}</Badge>
              </div>
              <p className="mt-1 text-muted">{notification.body}</p>
              <p className="mt-2 text-xs text-muted">{new Date(notification.createdAt).toLocaleString("fr-FR")}</p>
            </article>
          ))}
          {notifications.length === 0 ? <p className="text-sm text-muted">Aucune alerte pour le moment.</p> : null}
        </div>
      </section>
    </>
  );
}

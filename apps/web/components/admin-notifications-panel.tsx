"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { Badge, StatCard } from "./ui";

type AdminNotifications = {
  totals: {
    emails: number;
    sms: number;
    failed: number;
    pending: number;
    providerErrors: number;
  };
  queue: Record<string, number>;
  usage: Array<{ userId: string; month: string; emailCount: number; smsCount: number }>;
  recentFailures: Array<{
    id: string;
    channel: string;
    provider?: string | null;
    attempts: number;
    failedAt?: string | null;
    type?: string;
  }>;
};

export function AdminNotificationsPanel() {
  const [data, setData] = useState<AdminNotifications | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AdminNotifications>("/admin/notifications")
      .then(setData)
      .catch((error) => setMessage(error instanceof Error ? error.message : "Accès admin indisponible."));
  }, []);

  if (message) {
    return <p className="mt-6 rounded bg-rose-100 p-3 text-sm text-rose-800">{message}</p>;
  }

  if (!data) {
    return <p className="mt-6 text-sm text-muted">Chargement...</p>;
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 md:grid-cols-5">
        <StatCard label="Emails envoyés" value={String(data.totals.emails)} detail="Canal email" />
        <StatCard label="SMS envoyés" value={String(data.totals.sms)} detail="Canal SMS" />
        <StatCard label="En attente" value={String(data.totals.pending)} detail="Queue" />
        <StatCard label="Échecs" value={String(data.totals.failed)} detail="À surveiller" />
        <StatCard label="Providers" value={String(data.totals.providerErrors)} detail="Erreurs" />
      </div>

      <section className="rounded-md border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Queue</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(data.queue).map(([key, value]) => (
            <Badge key={key} tone={value > 0 ? "warn" : "neutral"}>
              {key} : {value}
            </Badge>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Échecs récents</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2">Canal</th>
                <th>Provider</th>
                <th>Essais</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.recentFailures.map((item) => (
                <tr key={item.id} className="border-t border-border">
                  <td className="py-3">{item.channel}</td>
                  <td>{item.provider ?? "-"}</td>
                  <td>{item.attempts}</td>
                  <td>{item.failedAt ? new Date(item.failedAt).toLocaleString("fr-FR") : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.recentFailures.length === 0 ? <p className="mt-3 text-sm text-muted">Aucun échec récent.</p> : null}
        </div>
      </section>
    </div>
  );
}

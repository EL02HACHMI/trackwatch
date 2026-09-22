"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink, Mail, MessageSquare } from "lucide-react";
import { apiFetch } from "../lib/api";
import { displayNotificationStatus, type NotificationEvent } from "../lib/trackers";
import { Badge } from "./ui";

export function NotificationDetail({ id }: { id: string }) {
  const [event, setEvent] = useState<NotificationEvent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<NotificationEvent>(`/notification-events/${id}`)
      .then(setEvent)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <p className="text-sm text-muted">Chargement...</p>;
  }

  if (!event) {
    return <p className="rounded bg-rose-100 p-3 text-sm text-rose-800">Alerte introuvable.</p>;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm text-muted">Alerte détectée le {new Date(event.detectedAt).toLocaleString("fr-FR")}</p>
            <h1 className="mt-1 text-3xl font-semibold">{event.trackerName}</h1>
          </div>
          <Link href={`/dashboard/trackers/${event.trackerId}`} className="focus-ring inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold">
            Voir le suivi
          </Link>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-border p-4">
            <p className="text-sm text-muted">Avant</p>
            <p className="mt-2 text-xl font-semibold">{event.previousValue}</p>
          </div>
          <div className="rounded-md border border-border p-4">
            <p className="text-sm text-muted">Après</p>
            <p className="mt-2 text-xl font-semibold">{event.currentValue}</p>
          </div>
        </div>
        <div className="mt-5 text-sm">
          <p className="font-medium">{event.targetName}</p>
          <a href={event.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-2 break-all text-primary">
            {event.url}
            <ExternalLink className="h-4 w-4 shrink-0" />
          </a>
        </div>
      </section>

      <section className="rounded-md border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Envois</h2>
        <div className="mt-4 space-y-3">
          {event.jobs.length === 0 ? <p className="text-sm text-muted">Aucun canal n'était activé pour ce changement.</p> : null}
          {event.jobs.map((job) => (
            <article key={job.id} className="flex flex-col gap-3 rounded-md border border-border p-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3">
                {job.channel === "EMAIL" ? <Mail className="h-5 w-5 text-primary" /> : <MessageSquare className="h-5 w-5 text-primary" />}
                <div>
                  <p className="font-semibold">{job.channel === "EMAIL" ? "Email" : "SMS"}</p>
                  <p className="text-sm text-muted">{job.sentAt ? `Envoyé le ${new Date(job.sentAt).toLocaleString("fr-FR")}` : `${job.attempts} essai(s)`}</p>
                </div>
              </div>
              <Badge tone={job.status === "SENT" ? "good" : job.status === "FAILED" ? "bad" : "warn"}>{displayNotificationStatus(job.status)}</Badge>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

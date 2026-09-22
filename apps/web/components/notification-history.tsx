"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Mail, MessageSquare } from "lucide-react";
import { apiFetch } from "../lib/api";
import { displayNotificationStatus, type NotificationEvent } from "../lib/trackers";
import { Badge } from "./ui";

export function NotificationHistory() {
  const [events, setEvents] = useState<NotificationEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<NotificationEvent[]>("/notification-events")
      .then(setEvents)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-muted">Chargement...</p>;
  }

  if (events.length === 0) {
    return (
      <section className="rounded-md border border-border bg-card p-5">
        <p className="text-sm text-muted">Aucun changement envoyé pour le moment.</p>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {events.map((event) => (
        <Link key={event.id} href={`/dashboard/notifications/${event.id}`} className="block rounded-md border border-border bg-card p-5 hover:bg-black/5">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm text-muted">{new Date(event.detectedAt).toLocaleString("fr-FR")}</p>
              <h2 className="mt-1 text-lg font-semibold">{event.trackerName}</h2>
              <p className="mt-1 text-sm">
                {event.targetName} : <span className="font-medium">{event.previousValue}</span> → <span className="font-medium">{event.currentValue}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {event.jobs.length === 0 ? <Badge tone="neutral">Aucun envoi</Badge> : null}
              {event.jobs.map((job) => (
                <Badge key={job.id} tone={job.status === "SENT" ? "good" : job.status === "FAILED" ? "bad" : "warn"}>
                  <span className="inline-flex items-center gap-1">
                    {job.channel === "EMAIL" ? <Mail className="h-3 w-3" /> : <MessageSquare className="h-3 w-3" />}
                    {job.channel === "EMAIL" ? "Email" : "SMS"} · {displayNotificationStatus(job.status)}
                  </span>
                </Badge>
              ))}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

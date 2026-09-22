import type { Metadata } from "next";
import { DashboardShell } from "../../../components/dashboard-shell";
import { NotificationHistory } from "../../../components/notification-history";

export const metadata: Metadata = {
  title: "Alertes | TrackWatch",
  robots: { index: false, follow: false }
};

export default function NotificationsPage() {
  return (
    <DashboardShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold">Alertes</h1>
        <p className="mt-2 text-sm text-muted">Retrouvez les changements détectés et les envois email ou SMS.</p>
      </div>
      <NotificationHistory />
    </DashboardShell>
  );
}

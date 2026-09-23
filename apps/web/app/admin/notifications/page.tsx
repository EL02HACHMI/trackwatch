import type { Metadata } from "next";
import { DashboardShell } from "../../../components/dashboard-shell";
import { AdminNotificationsPanel } from "../../../components/admin-notifications-panel";

export const metadata: Metadata = {
  title: "Admin alertes | TrackWatch",
  robots: { index: false, follow: false }
};

export default function AdminNotificationsPage() {
  return (
    <DashboardShell>
      <h1 className="text-3xl font-semibold">Admin alertes</h1>
      <p className="mt-2 text-sm text-muted">Vue de santé des envois, de la queue et des erreurs providers.</p>
      <AdminNotificationsPanel />
    </DashboardShell>
  );
}

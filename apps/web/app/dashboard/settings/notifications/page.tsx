import type { Metadata } from "next";
import { DashboardShell } from "../../../../components/dashboard-shell";
import { NotificationSettingsForm } from "../../../../components/notification-settings-form";

export const metadata: Metadata = {
  title: "Réglages des alertes | TrackWatch",
  robots: { index: false, follow: false }
};

export default function NotificationSettingsPage() {
  return (
    <DashboardShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold">Réglages des alertes</h1>
        <p className="mt-2 text-sm text-muted">Choisissez quand et comment TrackWatch vous prévient.</p>
      </div>
      <NotificationSettingsForm />
    </DashboardShell>
  );
}

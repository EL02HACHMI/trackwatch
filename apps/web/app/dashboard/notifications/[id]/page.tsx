import type { Metadata } from "next";
import { DashboardShell } from "../../../../components/dashboard-shell";
import { NotificationDetail } from "../../../../components/notification-detail";

export const metadata: Metadata = {
  title: "Détail d'alerte | TrackWatch",
  robots: { index: false, follow: false }
};

export default async function NotificationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <DashboardShell>
      <NotificationDetail id={id} />
    </DashboardShell>
  );
}

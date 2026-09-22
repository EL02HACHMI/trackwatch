import { DashboardShell } from "../../../../components/dashboard-shell";
import { TrackerDetail } from "../../../../components/tracker-detail";

export default async function TrackerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <DashboardShell>
      <TrackerDetail id={id} />
    </DashboardShell>
  );
}

import { DashboardShell } from "../../components/dashboard-shell";
import { TrackerDashboard } from "../../components/tracker-dashboard";

export default function DashboardPage() {
  return (
    <DashboardShell>
      <TrackerDashboard />
    </DashboardShell>
  );
}

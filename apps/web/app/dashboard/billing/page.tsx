import { DashboardShell } from "../../../components/dashboard-shell";
import { BillingPanel } from "../../../components/billing-panel";

export default function BillingPage() {
  return (
    <DashboardShell>
      <h1 className="text-3xl font-semibold">Abonnement</h1>
      <p className="mt-2 text-sm text-muted">Choisissez une offre selon votre volume de surveillances et vos alertes SMS.</p>
      <BillingPanel />
    </DashboardShell>
  );
}

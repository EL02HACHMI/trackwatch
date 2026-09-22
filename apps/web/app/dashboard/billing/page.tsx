import { DashboardShell } from "../../../components/dashboard-shell";
import { Badge } from "../../../components/ui";

export default function BillingPage() {
  return (
    <DashboardShell>
      <h1 className="text-3xl font-semibold">Abonnement</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          ["Gratuit", "5 surveillances", "Vérification chaque jour", "0 €"],
          ["Pro", "100 surveillances", "Vérification toutes les 15 minutes", "19 €"],
          ["Entreprise", "500 surveillances", "Équipe et alertes avancées", "99 €"]
        ].map(([name, trackers, checks, price]) => (
          <section key={name} className="rounded-md border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">{name}</h2>
              {name === "Gratuit" ? <Badge tone="good">Actuel</Badge> : null}
            </div>
            <p className="mt-4 text-3xl font-semibold">{price}</p>
            <p className="mt-3 text-sm text-muted">{trackers}</p>
            <p className="mt-1 text-sm text-muted">{checks}</p>
            <button className="focus-ring mt-5 w-full rounded-md border border-border px-4 py-2 text-sm font-semibold">Choisir cette offre</button>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}

import Link from "next/link";
import { DashboardShell } from "../../../components/dashboard-shell";
import { SettingsActions } from "../../../components/settings-actions";

const sections = ["Profil", "Sécurité", "Confidentialité", "Accès", "Abonnement", "Suppression"];

export default function SettingsPage() {
  return (
    <DashboardShell>
      <h1 className="text-3xl font-semibold">Réglages</h1>
      <section className="mt-6 rounded-md border border-border bg-card p-5">
        <h2 className="font-semibold">Alertes</h2>
        <p className="mt-2 text-sm text-muted">Choisissez Email, SMS et les changements qui doivent vous prévenir.</p>
        <Link href="/dashboard/settings/notifications" className="focus-ring mt-4 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white">
          Ouvrir les réglages
        </Link>
      </section>
      <SettingsActions />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {sections.map((section) => (
          <section key={section} className="rounded-md border border-border bg-card p-5">
            <h2 className="font-semibold">{section}</h2>
            <p className="mt-2 text-sm text-muted">Gérez vos préférences et les actions importantes de votre compte.</p>
          </section>
        ))}
      </div>
    </DashboardShell>
  );
}

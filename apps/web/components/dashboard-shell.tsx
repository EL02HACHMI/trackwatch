import Link from "next/link";
import { Bell, CreditCard, Gauge, KeyRound, Settings, ShieldCheck, Target } from "lucide-react";

const nav = [
  { href: "/dashboard", label: "Tableau de bord", icon: Gauge },
  { href: "/dashboard/trackers/new", label: "Nouvelle surveillance", icon: Target },
  { href: "/dashboard/notifications", label: "Alertes", icon: Bell },
  { href: "/dashboard/billing", label: "Abonnement", icon: CreditCard },
  { href: "/dashboard/settings", label: "Réglages", icon: Settings }
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-card p-5 md:block">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-5 w-5 text-primary" />
          TrackWatch
        </Link>
        <nav className="mt-8 space-y-1">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="focus-ring flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted hover:bg-black/5 hover:text-foreground">
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-8 rounded-md border border-border p-4 text-sm text-muted">
          <KeyRound className="mb-3 h-4 w-4 text-primary" />
          Vos accès sont protégés et ne sont jamais affichés deux fois.
        </div>
      </aside>
      <main className="md:pl-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:px-8">
          <Link href="/dashboard" className="font-semibold md:hidden">
            TrackWatch
          </Link>
          <p className="hidden text-sm text-muted md:block">Espace de surveillance</p>
          <Link href="/dashboard/notifications" aria-label="Alertes" className="focus-ring rounded-md border border-border bg-card p-2">
            <Bell className="h-4 w-4" />
          </Link>
        </header>
        <div className="p-4 md:p-8">{children}</div>
      </main>
    </div>
  );
}

import Link from "next/link";
import { clsx } from "clsx";

export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link
      href={href}
      className={clsx(
        "focus-ring inline-flex h-11 items-center justify-center rounded-md px-5 text-sm font-semibold transition",
        variant === "primary" && "bg-primary text-white hover:opacity-90",
        variant === "secondary" && "border border-border bg-card text-foreground hover:bg-black/5"
      )}
    >
      {children}
    </Link>
  );
}

export function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <section className="rounded-md border border-border bg-card p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      <p className="mt-2 text-sm text-muted">{detail}</p>
    </section>
  );
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" | "bad" }) {
  return (
    <span
      className={clsx(
        "inline-flex rounded px-2 py-1 text-xs font-medium",
        tone === "neutral" && "bg-black/5 text-foreground",
        tone === "good" && "bg-emerald-100 text-emerald-800",
        tone === "warn" && "bg-amber-100 text-amber-800",
        tone === "bad" && "bg-rose-100 text-rose-800"
      )}
    >
      {children}
    </span>
  );
}

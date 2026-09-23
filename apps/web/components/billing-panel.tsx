"use client";

import { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Badge } from "./ui";

type BillingPlan = {
  code: "FREE" | "PRO" | "BUSINESS";
  name: string;
  trackerLimit: number;
  minFrequency: string;
  historyDays: number | null;
  monthlyPriceCents: number;
  checkoutEnabled: boolean;
};

type BillingState = {
  currentPlan: string;
  subscriptionStatus: string;
  plans: BillingPlan[];
};

export function BillingPanel() {
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<BillingState>("/billing/plans")
      .then(setBilling)
      .catch((error) => setMessage(error instanceof Error ? error.message : "Impossible de charger les offres."));
  }, []);

  async function choose(plan: BillingPlan) {
    if (plan.code === "FREE") {
      setMessage("Vous êtes déjà sur l'offre gratuite.");
      return;
    }
    const result = await apiFetch<{ url?: string }>("/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan: plan.code })
    });
    if (result.url) {
      window.location.href = result.url;
      return;
    }
    setMessage("Paiement non configuré sur cet environnement.");
  }

  async function manage() {
    const result = await apiFetch<{ url?: string }>("/billing/portal", { method: "POST", body: JSON.stringify({}) });
    if (result.url) {
      window.location.href = result.url;
      return;
    }
    setMessage("Portail client non configuré sur cet environnement.");
  }

  if (!billing) {
    return <p className="mt-6 text-sm text-muted">Chargement...</p>;
  }

  return (
    <>
      {message ? <p className="mt-5 rounded bg-amber-100 p-3 text-sm text-amber-900">{message}</p> : null}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Badge tone="neutral">Offre actuelle : {billing.currentPlan}</Badge>
        <button onClick={manage} className="focus-ring inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold">
          <CreditCard className="h-4 w-4" />
          Gérer le paiement
        </button>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {billing.plans.map((plan) => (
          <section key={plan.code} className="rounded-md border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">{plan.name}</h2>
              {billing.currentPlan === plan.code ? <Badge tone="good">Actuel</Badge> : null}
            </div>
            <p className="mt-4 text-3xl font-semibold">{formatPrice(plan.monthlyPriceCents)}</p>
            <p className="mt-3 text-sm text-muted">{plan.trackerLimit} surveillances</p>
            <p className="mt-1 text-sm text-muted">Rythme minimum : {displayFrequency(plan.minFrequency)}</p>
            <p className="mt-1 text-sm text-muted">{plan.historyDays ? `${plan.historyDays} jours d'historique` : "Historique étendu"}</p>
            <button
              onClick={() => void choose(plan)}
              disabled={billing.currentPlan === plan.code || (plan.code !== "FREE" && !plan.checkoutEnabled)}
              className="focus-ring mt-5 w-full rounded-md border border-border px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {plan.code !== "FREE" && !plan.checkoutEnabled ? "Stripe à configurer" : "Choisir cette offre"}
            </button>
          </section>
        ))}
      </div>
    </>
  );
}

function formatPrice(cents: number) {
  if (cents === 0) {
    return "0 €";
  }
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

function displayFrequency(frequency: string) {
  const labels: Record<string, string> = {
    ONE_DAY: "chaque jour",
    FIFTEEN_MINUTES: "15 minutes",
    THIRTY_MINUTES: "30 minutes",
    ONE_HOUR: "1 heure",
    SIX_HOURS: "6 heures",
    TWELVE_HOURS: "12 heures"
  };
  return labels[frequency] ?? frequency;
}

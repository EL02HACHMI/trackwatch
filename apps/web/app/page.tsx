import { ArrowRight, CheckCircle2, Lock, Radar, Workflow } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { BrandLogo } from "../components/brand-logo";
import { ButtonLink } from "../components/ui";
import { absoluteUrl, siteConfig } from "../lib/seo";

export const metadata: Metadata = {
  title: "Surveillance de prix, stock et changements de pages web",
  description:
    "Créez une alerte pour suivre un prix, un stock, une annonce ou tout changement visible sur une page web publique.",
  alternates: {
    canonical: absoluteUrl("/")
  }
};

const featureCards: Array<[string, string, LucideIcon]> = [
  ["Analysez", "Collez un lien et choisissez l'information importante à suivre.", Radar],
  ["Surveillez", "TrackWatch vérifie régulièrement la page pour vous.", Workflow],
  ["Recevez une alerte", "Vous êtes prévenu quand votre règle est atteinte.", CheckCircle2]
];

const faqItems = [
  {
    question: "Que peut surveiller TrackWatch ?",
    answer: "TrackWatch peut suivre un prix, un stock, une disponibilité, une note, un nombre d'avis, une date ou un texte visible sur une page publique."
  },
  {
    question: "Est-ce que je dois installer quelque chose ?",
    answer: "Non. Vous collez simplement un lien, vous choisissez l'information à suivre, puis TrackWatch s'occupe des vérifications."
  },
  {
    question: "Puis-je suivre n'importe quel site ?",
    answer: "TrackWatch est prévu pour les pages publiques accessibles sans compte, sans paiement et sans contournement de protection."
  },
  {
    question: "Quand suis-je prévenu ?",
    answer: "Vous choisissez la règle: changement, prix inférieur à un montant, texte contenant un mot, retour en stock ou autre condition simple."
  }
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: siteConfig.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: absoluteUrl("/"),
    description: siteConfig.description,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EUR"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer
      }
    }))
  }
];

export default function HomePage() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="border-b border-border bg-[linear-gradient(120deg,hsl(210_24%_98%),hsl(174_30%_91%))]">
        <div className="mx-auto grid min-h-[86vh] max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="mb-8">
              <BrandLogo />
            </div>
            <p className="mb-4 inline-flex rounded bg-white px-3 py-1 text-sm font-medium text-primary shadow-sm">Surveillance simple des pages publiques</p>
            <h1 className="max-w-3xl text-4xl font-bold leading-tight md:text-6xl">Surveillez n'importe quelle information importante sur le Web.</h1>
            <p className="mt-6 max-w-2xl text-lg text-muted">Créez une alerte en moins d'une minute et recevez une notification lorsqu'un prix, un stock, une annonce ou une information change.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/register">Commencer gratuitement</ButtonLink>
              <ButtonLink href="/dashboard" variant="secondary">Voir comment ça marche</ButtonLink>
            </div>
          </div>
          <div className="rounded-md border border-border bg-card p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <p className="text-sm text-muted">iPhone 17 Pro</p>
                <p className="text-2xl font-semibold">799 €</p>
              </div>
              <span className="rounded bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800">Alerte</span>
            </div>
            <div className="mt-5 h-48 rounded bg-[linear-gradient(180deg,rgba(20,184,166,0.18),rgba(249,115,22,0.12))] p-5">
              <div className="h-full rounded border border-dashed border-primary/50 bg-white/70 p-4">
                <div className="mb-6 h-3 w-32 rounded bg-primary/60" />
                <div className="mb-3 h-3 w-44 rounded bg-foreground/15" />
                <div className="mb-3 h-3 w-56 rounded bg-foreground/15" />
                <div className="mt-9 grid grid-cols-7 items-end gap-2">
                  {[38, 46, 42, 50, 55, 44, 31].map((height) => (
                    <div key={height} className="rounded-t bg-primary" style={{ height }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-3xl font-semibold">Comment fonctionne la surveillance de page web ?</h2>
          <p className="mt-3 text-muted">TrackWatch transforme une page produit, une annonce ou une fiche publique en alerte claire. Vous gardez l'historique et voyez chaque nouvelle valeur détectée.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {featureCards.map(([title, copy, Icon]) => (
            <article key={String(title)} className="rounded-md border border-border bg-card p-6">
              <Icon className="h-5 w-5 text-primary" />
              <h2 className="mt-4 text-xl font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-muted">{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-2">
          <div>
            <Lock className="h-6 w-6 text-primary" />
            <h2 className="mt-4 text-3xl font-semibold">Pensé pour protéger vos données</h2>
            <p className="mt-3 text-muted">Les liens dangereux ou privés sont refusés avant toute vérification.</p>
          </div>
          <div className="grid gap-3 text-sm">
            {["Gratuit: 5 surveillances, vérification quotidienne, 7 jours d'historique", "Pro: 100 surveillances, vérification toutes les 15 minutes, 1 an d'historique", "Entreprise: plus de surveillances, équipe et historique étendu"].map((item) => (
              <div key={item} className="rounded border border-border p-4">{item}</div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold">Exemples d'alertes utiles</h2>
          <p className="mt-3 text-muted">Quelques cas simples que vous pouvez créer dès maintenant.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[
            ["Prix inférieur à 800 €", "Recevoir une alerte quand un produit passe sous votre budget."],
            ["Retour en stock", "Savoir quand une disponibilité change sur une page produit."],
            ["Annonce modifiée", "Suivre un changement de texte dans une annonce immobilière ou une offre."],
            ["Nombre d'avis en hausse", "Voir quand une fiche gagne de nouveaux avis ou une nouvelle note."]
          ].map(([title, copy]) => (
            <article key={title} className="rounded-md border border-border bg-card p-5">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-3xl font-semibold">Questions fréquentes</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {faqItems.map((item) => (
              <article key={item.question} className="rounded-md border border-border bg-background p-5">
                <h3 className="font-semibold">{item.question}</h3>
                <p className="mt-2 text-sm text-muted">{item.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <footer className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted md:flex-row md:items-center md:justify-between">
        <BrandLogo compact={false} />
        <div className="flex gap-4">
          <a href="/privacy">Confidentialité</a>
          <a href="/terms">Conditions</a>
          <a href="/cookies">Cookies</a>
        </div>
      </footer>
    </main>
  );
}

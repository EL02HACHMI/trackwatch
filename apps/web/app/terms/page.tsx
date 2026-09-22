import type { Metadata } from "next";
import { absoluteUrl } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Conditions d'utilisation",
  description: "Les règles d'utilisation de TrackWatch pour surveiller des pages publiques de façon responsable.",
  alternates: {
    canonical: absoluteUrl("/terms")
  }
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="text-3xl font-semibold">Conditions d'utilisation</h1>
      <p className="mt-4 text-muted">
        TrackWatch sert à surveiller des pages publiques accessibles sans compte et sans contournement. Chaque utilisateur
        reste responsable du respect des règles des sites qu'il choisit de suivre.
      </p>
    </main>
  );
}

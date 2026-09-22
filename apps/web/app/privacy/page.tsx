import type { Metadata } from "next";
import { absoluteUrl } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Confidentialité",
  description: "Découvrez quelles données TrackWatch conserve et comment les exporter ou les supprimer.",
  alternates: {
    canonical: absoluteUrl("/privacy")
  }
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="text-3xl font-semibold">Confidentialité</h1>
      <p className="mt-4 text-muted">
        TrackWatch conserve uniquement les informations nécessaires pour votre compte, vos surveillances et votre historique.
        Vous pouvez télécharger vos données ou les supprimer depuis les réglages.
      </p>
    </main>
  );
}

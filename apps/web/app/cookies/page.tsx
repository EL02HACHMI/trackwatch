import type { Metadata } from "next";
import { absoluteUrl } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Cookies",
  description: "Informations sur les cookies utilisés par TrackWatch.",
  alternates: {
    canonical: absoluteUrl("/cookies")
  }
};

export default function CookiesPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="text-3xl font-semibold">Cookies</h1>
      <p className="mt-4 text-muted">
        TrackWatch utilise les cookies nécessaires à la connexion. Les cookies de mesure d'audience ne doivent être ajoutés
        qu'avec votre accord lorsque la loi l'exige.
      </p>
    </main>
  );
}

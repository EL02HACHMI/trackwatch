import type { Metadata } from "next";
import { noIndexRobots } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Vérifier l'email",
  robots: noIndexRobots
};

export default function VerifyEmailPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5">
      <section className="w-full max-w-md rounded-md border border-border bg-card p-6">
        <h1 className="text-2xl font-semibold">Vérifier l'email</h1>
        <p className="mt-2 text-sm text-muted">Quand l'envoi d'email est activé, vous recevez un lien pour confirmer votre adresse.</p>
      </section>
    </main>
  );
}

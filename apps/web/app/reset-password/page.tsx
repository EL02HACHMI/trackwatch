import type { Metadata } from "next";
import { noIndexRobots } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  robots: noIndexRobots
};

export default function ResetPasswordPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5">
      <section className="w-full max-w-md rounded-md border border-border bg-card p-6">
        <h1 className="text-2xl font-semibold">Nouveau mot de passe</h1>
        <input className="focus-ring mt-5 h-11 w-full rounded-md border border-border bg-background px-3" placeholder="Code reçu par email" />
        <input type="password" className="focus-ring mt-3 h-11 w-full rounded-md border border-border bg-background px-3" placeholder="Nouveau mot de passe" />
        <button className="focus-ring mt-4 h-11 w-full rounded-md bg-primary text-sm font-semibold text-white">Mettre à jour</button>
      </section>
    </main>
  );
}

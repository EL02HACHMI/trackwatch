import type { Metadata } from "next";
import { noIndexRobots } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  robots: noIndexRobots
};

export default function ForgotPasswordPage() {
  return <SimpleAuth title="Mot de passe oublié" copy="Entrez votre email pour recevoir un lien de réinitialisation lorsque l'envoi d'email est activé." />;
}

function SimpleAuth({ title, copy }: { title: string; copy: string }) {
  return (
    <main className="grid min-h-screen place-items-center px-5">
      <section className="w-full max-w-md rounded-md border border-border bg-card p-6">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">{copy}</p>
        <input type="email" className="focus-ring mt-5 h-11 w-full rounded-md border border-border bg-background px-3" placeholder="you@example.com" />
        <button className="focus-ring mt-4 h-11 w-full rounded-md bg-primary text-sm font-semibold text-white">Continuer</button>
      </section>
    </main>
  );
}

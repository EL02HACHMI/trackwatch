import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "../../components/auth-form";
import { noIndexRobots } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Créer un compte",
  robots: noIndexRobots
};

export default function RegisterPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full">
        <AuthForm mode="register" />
        <p className="mt-4 text-center text-sm text-muted">
          Déjà inscrit ? <Link className="font-medium text-primary" href="/login">Se connecter</Link>
        </p>
      </div>
    </main>
  );
}

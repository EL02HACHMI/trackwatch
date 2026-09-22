import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "../../components/auth-form";
import { noIndexRobots } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Connexion",
  robots: noIndexRobots
};

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full">
        <AuthForm mode="login" />
        <p className="mt-4 text-center text-sm text-muted">
          Pas encore de compte ? <Link className="font-medium text-primary" href="/register">Créer un compte</Link>
        </p>
      </div>
    </main>
  );
}

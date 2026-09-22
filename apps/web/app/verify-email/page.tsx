import type { Metadata } from "next";
import { Suspense } from "react";
import { noIndexRobots } from "../../lib/seo";
import { VerifyEmailPanel } from "../../components/verify-email-panel";

export const metadata: Metadata = {
  title: "Vérifier l'email",
  robots: noIndexRobots
};

export default function VerifyEmailPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5">
      <Suspense fallback={<p className="text-sm text-muted">Chargement...</p>}>
        <VerifyEmailPanel />
      </Suspense>
    </main>
  );
}

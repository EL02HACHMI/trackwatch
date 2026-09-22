"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle, Mail, RefreshCw } from "lucide-react";
import { apiFetch } from "../lib/api";

export function VerifyEmailPanel() {
  const params = useSearchParams();
  const token = params.get("token");
  const sent = params.get("sent");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error" | "sent">(token ? "loading" : sent ? "sent" : "idle");
  const [message, setMessage] = useState<string>(sent ? "Un email de vérification vient d'être envoyé." : "Ouvrez le lien reçu par email pour confirmer votre adresse.");
  const [mockLink, setMockLink] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    apiFetch<{ ok: boolean }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token })
    })
      .then(() => {
        setStatus("done");
        setMessage("Votre email est confirmé.");
      })
      .catch((error) => {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Lien invalide ou expiré.");
      });
  }, [token]);

  async function resend() {
    setStatus("loading");
    setMockLink(null);
    try {
      const result = await apiFetch<{ sent?: boolean; alreadyVerified?: boolean; mockLink?: string }>("/auth/resend-email-verification", {
        method: "POST",
        body: JSON.stringify({})
      });
      if (result.alreadyVerified) {
        setStatus("done");
        setMessage("Votre email est déjà confirmé.");
        return;
      }
      setStatus("sent");
      setMockLink(result.mockLink ?? null);
      setMessage("Email renvoyé. Vérifiez votre boîte de réception.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Impossible de renvoyer l'email.");
    }
  }

  return (
    <section className="w-full max-w-md rounded-md border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        {status === "done" ? <CheckCircle className="h-6 w-6 text-emerald-600" /> : <Mail className="h-6 w-6 text-primary" />}
        <h1 className="text-2xl font-semibold">Vérifier l'email</h1>
      </div>
      <p className="mt-3 text-sm text-muted">{message}</p>
      {mockLink ? (
        <Link href={mockLink} className="mt-4 block break-all rounded bg-emerald-100 p-3 text-sm text-emerald-800">
          Ouvrir le lien de test local
        </Link>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={resend} disabled={status === "loading"} className="focus-ring inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold disabled:opacity-60">
          <RefreshCw className="h-4 w-4" />
          Renvoyer l'email
        </button>
        <Link href="/dashboard/settings/notifications" className="focus-ring inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white">
          Régler les alertes
        </Link>
      </div>
    </section>
  );
}

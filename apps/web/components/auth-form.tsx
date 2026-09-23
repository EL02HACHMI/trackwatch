"use client";

import { useState } from "react";
import { apiFetch } from "../lib/api";
import { BrandLogo } from "./brand-logo";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ emailVerification?: { mockLink?: string } }>(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          ...(mode === "register"
            ? {
                name: form.get("name"),
                phoneNumber: form.get("phoneNumber") || undefined
              }
            : {})
        })
      });
      if (mode === "register") {
        window.location.href = result.emailVerification?.mockLink ?? "/verify-email?sent=1";
        return;
      }
      window.location.href = "/dashboard";
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Connexion impossible");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto w-full max-w-md rounded-md border border-border bg-card p-6">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <h1 className="text-2xl font-semibold">{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
      <p className="mt-2 text-sm text-muted">Vous pouvez utiliser `demo@trackwatch.local` ou créer votre compte.</p>
      {mode === "register" ? (
        <>
          <label className="mt-5 block text-sm font-medium">
            Nom
            <input name="name" className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3" />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Téléphone <span className="font-normal text-muted">facultatif</span>
            <input name="phoneNumber" placeholder="+33612345678" className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3" />
            <span className="mt-2 block text-xs text-muted">Utile seulement si vous voulez recevoir des SMS. Vous devrez confirmer ce numéro.</span>
          </label>
        </>
      ) : null}
      <label className="mt-5 block text-sm font-medium">
        Email
        <input name="email" type="email" required className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3" />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Mot de passe
        <input name="password" type="password" required minLength={12} className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3" />
      </label>
      {error ? <p className="mt-4 rounded bg-rose-100 p-3 text-sm text-rose-800">{error}</p> : null}
      <button disabled={loading} className="focus-ring mt-6 h-11 w-full rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60">
        {loading ? "Patientez..." : mode === "login" ? "Se connecter" : "Créer le compte"}
      </button>
    </form>
  );
}

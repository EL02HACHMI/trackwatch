"use client";

import { Download, RotateCcw } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "../lib/api";

export function SettingsActions() {
  const [message, setMessage] = useState<string | null>(null);

  async function exportData() {
    const data = await apiFetch<unknown>("/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mes-donnees-trackwatch.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Vos données ont été téléchargées.");
  }

  async function resetLocalData() {
    if (!confirm("Remettre les données de démonstration ? Vos surveillances actuelles seront supprimées.")) {
      return;
    }
    await apiFetch("/account", { method: "DELETE" });
    setMessage("Les données de démonstration ont été remises. Retournez au tableau de bord pour les voir.");
  }

  return (
    <section className="mt-6 rounded-md border border-border bg-card p-5">
      <h2 className="text-xl font-semibold">Mes données</h2>
      <p className="mt-2 text-sm text-muted">Téléchargez vos données ou remettez l'exemple de départ.</p>
      {message ? <p className="mt-4 rounded bg-emerald-100 p-3 text-sm text-emerald-800">{message}</p> : null}
      <div className="mt-5 flex flex-wrap gap-3">
        <button onClick={exportData} className="focus-ring inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold">
          <Download className="h-4 w-4" />
          Télécharger mes données
        </button>
        <button onClick={resetLocalData} className="focus-ring inline-flex h-10 items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700">
          <RotateCcw className="h-4 w-4" />
          Remettre l'exemple
        </button>
      </div>
    </section>
  );
}

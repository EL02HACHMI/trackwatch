"use client";

import { useState } from "react";
import { Search, Send } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Badge } from "./ui";

type Candidate = {
  label: string;
  value: string;
  valueType: string;
  selector: string;
};

export function TrackerForm() {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function analyze() {
    setMessage(null);
    try {
      const result = await apiFetch<{ candidates: Candidate[] }>("/analysis/page", {
        method: "POST",
        body: JSON.stringify({ url })
      });
      setCandidates(result.candidates);
    } catch (error) {
      setCandidates([]);
      setSelected(null);
      setMessage(error instanceof Error ? error.message : "Impossible d'analyser cette page.");
    }
  }

  async function createTracker(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) {
      setMessage("Choisissez d'abord une information à surveiller.");
      return;
    }
    const form = new FormData(event.currentTarget);
    try {
      await apiFetch("/trackers", {
        method: "POST",
        body: JSON.stringify({
          name: name || selected.label,
          url,
          valueType: selected.valueType,
          frequency: form.get("frequency"),
          conditionOperator: form.get("conditionOperator"),
          conditionValue: form.get("conditionValue") || undefined,
          extractionStrategy: {
            kind: "CSS",
            selector: selected.selector,
            label: selected.label
          }
        })
      });
      window.location.href = "/dashboard";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La création a échoué");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
      <section className="rounded-md border border-border bg-card p-5">
        <h1 className="text-2xl font-semibold">Nouvelle surveillance</h1>
        <label className="mt-5 block text-sm font-medium">
          Lien public
          <div className="mt-2 flex gap-2">
            <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/product/123" className="focus-ring h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-3" />
            <button type="button" onClick={analyze} className="focus-ring inline-flex h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-white">
              <Search className="h-4 w-4" />
              Analyser
            </button>
          </div>
        </label>
        {message ? <p className="mt-4 rounded bg-amber-100 p-3 text-sm text-amber-900">{message}</p> : null}
        <div className="mt-6 grid gap-3">
          {candidates.map((candidate) => (
            <button key={`${candidate.selector}-${candidate.value}`} type="button" onClick={() => setSelected(candidate)} className="focus-ring flex items-center justify-between rounded-md border border-border p-4 text-left hover:bg-black/5">
              <span>
                <span className="block font-medium">{candidate.label}</span>
                <span className="text-sm text-muted">{candidate.value}</span>
              </span>
              <Badge tone={selected === candidate ? "good" : "neutral"}>{candidate.valueType}</Badge>
            </button>
          ))}
        </div>
      </section>
      <form onSubmit={createTracker} className="rounded-md border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Règle</h2>
        <label className="mt-5 block text-sm font-medium">
          Nom de la surveillance
          <input value={name} onChange={(event) => setName(event.target.value)} className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3" />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Me prévenir quand
          <select name="conditionOperator" className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3">
            <option value="CHANGE">La valeur change</option>
            <option value="LESS_THAN">La valeur est inférieure à</option>
            <option value="GREATER_THAN">La valeur est supérieure à</option>
            <option value="CONTAINS">Le texte contient</option>
            <option value="AVAILABLE">Le produit devient disponible</option>
          </select>
        </label>
        <label className="mt-4 block text-sm font-medium">
          Valeur attendue
          <input name="conditionValue" placeholder="800 €" className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3" />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Rythme de vérification
          <select name="frequency" className="focus-ring mt-2 h-11 w-full rounded-md border border-border bg-background px-3">
            <option value="ONE_DAY">Tous les jours</option>
            <option value="TWELVE_HOURS">Toutes les 12 heures</option>
            <option value="SIX_HOURS">Toutes les 6 heures</option>
            <option value="ONE_HOUR">Toutes les heures</option>
            <option value="FIFTEEN_MINUTES">Toutes les 15 minutes</option>
          </select>
        </label>
        <button className="focus-ring mt-6 inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-white">
          <Send className="h-4 w-4" />
          Créer la surveillance
        </button>
      </form>
    </div>
  );
}

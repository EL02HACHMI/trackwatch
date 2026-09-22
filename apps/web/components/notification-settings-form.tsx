"use client";

import { useEffect, useState } from "react";
import { Bell, Check, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { NotificationSettings, UserProfile } from "../lib/trackers";
import { Badge } from "./ui";

const watchedTypes = [
  ["PRICE", "Prix"],
  ["AVAILABILITY", "Stock"],
  ["TEXT", "Texte"],
  ["NUMBER", "Nombre"],
  ["RATING", "Note"],
  ["DATE", "Date"]
] as const;

export function NotificationSettingsForm() {
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [code, setCode] = useState("");
  const [mockCode, setMockCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const [nextSettings, nextProfile] = await Promise.all([
      apiFetch<NotificationSettings>("/notification-settings"),
      apiFetch<UserProfile>("/profile")
    ]);
    setSettings(nextSettings);
    setProfile(nextProfile);
  }

  async function save(nextSettings: NotificationSettings) {
    setSettings(nextSettings);
    setMessage(null);
    const saved = await apiFetch<NotificationSettings>("/notification-settings", {
      method: "PATCH",
      body: JSON.stringify(nextSettings)
    });
    setSettings(saved);
    setMessage("Réglages enregistrés.");
  }

  async function requestCode() {
    setMessage(null);
    const result = await apiFetch<{ mockCode?: string; phoneNumber: string }>("/profile/phone/request-otp", {
      method: "POST",
      body: JSON.stringify({ phoneNumber })
    });
    setMockCode(result.mockCode ?? null);
    setMessage(`Code envoyé à ${result.phoneNumber}.`);
  }

  async function verifyCode() {
    setMessage(null);
    await apiFetch("/profile/phone/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phoneNumber, code })
    });
    setCode("");
    setMockCode(null);
    await load();
    setMessage("Numéro vérifié. Vous pouvez activer les SMS.");
  }

  async function resendEmail() {
    setMessage(null);
    const result = await apiFetch<{ alreadyVerified?: boolean; mockLink?: string }>("/auth/resend-email-verification", {
      method: "POST",
      body: JSON.stringify({})
    });
    if (result.alreadyVerified) {
      await load();
      setMessage("Votre email est déjà confirmé.");
      return;
    }
    setMessage(result.mockLink ? `Email renvoyé. Lien de test local : ${result.mockLink}` : "Email renvoyé.");
  }

  useEffect(() => {
    void load();
  }, []);

  if (!settings || !profile) {
    return <p className="text-sm text-muted">Chargement...</p>;
  }

  return (
    <div className="space-y-6">
      {message ? <p className="rounded bg-emerald-100 p-3 text-sm text-emerald-800">{message}</p> : null}

      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <Bell className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-xl font-semibold">Canaux</h2>
            <p className="text-sm text-muted">Choisissez comment TrackWatch vous prévient.</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-3 rounded-md border border-border p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold">Email du compte</p>
            <p className="text-sm text-muted">{profile.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={profile.emailVerified ? "good" : "warn"}>{profile.emailVerified ? "Email vérifié" : "À vérifier"}</Badge>
            {!profile.emailVerified ? (
              <button onClick={resendEmail} className="focus-ring h-9 rounded-md border border-border px-3 text-sm font-semibold">
                Renvoyer
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <button
            onClick={() => void save({ ...settings, emailEnabled: !settings.emailEnabled })}
            className="focus-ring flex items-center justify-between rounded-md border border-border p-4 text-left"
          >
            <span className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-primary" />
              <span>
                <span className="block font-semibold">Email</span>
                <span className="text-sm text-muted">Inclus pour les alertes importantes.</span>
              </span>
            </span>
            <Badge tone={settings.emailEnabled ? "good" : "neutral"}>{settings.emailEnabled ? "Activé" : "Désactivé"}</Badge>
          </button>

          <button
            onClick={() => void save({ ...settings, smsEnabled: !settings.smsEnabled })}
            disabled={!profile.phoneVerified}
            className="focus-ring flex items-center justify-between rounded-md border border-border p-4 text-left disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-primary" />
              <span>
                <span className="block font-semibold">SMS</span>
                <span className="text-sm text-muted">{profile.phoneVerified ? "Disponible avec votre quota." : "Vérifiez d'abord votre numéro."}</span>
              </span>
            </span>
            <Badge tone={settings.smsEnabled ? "good" : "neutral"}>{settings.smsEnabled ? "Activé" : "Désactivé"}</Badge>
          </button>
        </div>
      </section>

      <section className="rounded-md border border-border bg-card p-5">
        <h2 className="text-xl font-semibold">Me prévenir quand</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {watchedTypes.map(([key, label]) => (
            <label key={key} className="flex items-center justify-between rounded-md border border-border px-4 py-3 text-sm">
              <span>{label} change</span>
              <input
                type="checkbox"
                checked={settings.notifyOn[key] ?? true}
                onChange={(event) =>
                  void save({
                    ...settings,
                    notifyOn: { ...settings.notifyOn, [key]: event.target.checked }
                  })
                }
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-xl font-semibold">Téléphone</h2>
            <p className="text-sm text-muted">Format international obligatoire, par exemple +33612345678.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={profile.phoneVerified ? "good" : "neutral"}>{profile.phoneVerified ? "Numéro vérifié" : "Aucun numéro vérifié"}</Badge>
          {profile.phoneNumber ? <span className="text-muted">{profile.phoneNumber}</span> : null}
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto]">
          <input
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
            placeholder="+33612345678"
            className="focus-ring h-11 rounded-md border border-border bg-background px-3 text-sm"
          />
          <button onClick={requestCode} className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border px-4 text-sm font-semibold">
            <MessageSquare className="h-4 w-4" />
            Envoyer le code
          </button>
        </div>
        {mockCode ? <p className="mt-2 text-sm text-muted">Code de test local : {mockCode}</p> : null}
        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Code reçu"
            className="focus-ring h-11 rounded-md border border-border bg-background px-3 text-sm"
          />
          <button onClick={verifyCode} className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-white">
            <Check className="h-4 w-4" />
            Vérifier
          </button>
        </div>
      </section>
    </div>
  );
}

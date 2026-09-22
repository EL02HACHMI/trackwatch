import type { ValueType } from "./contracts.js";
import type { NormalizedValue } from "./values.js";

export const notificationChannels = ["EMAIL", "SMS"] as const;
export const notificationStatuses = ["PENDING", "PROCESSING", "SENT", "FAILED", "CANCELED"] as const;
export const changeTypes = ["INCREASE", "DECREASE", "CHANGE", "AVAILABLE", "UNAVAILABLE", "NO_SIGNIFICANT_CHANGE"] as const;

export type NotificationChannel = (typeof notificationChannels)[number];
export type NotificationStatus = (typeof notificationStatuses)[number];
export type ChangeType = (typeof changeTypes)[number];
export type NotificationEventType = "TRACKER_CHANGED" | "TRACKER_CONDITION_TRIGGERED" | "TRACKER_ERROR" | "TRACKER_PAUSED";

export type TrackerChangedEvent = {
  id: string;
  type: "tracker.changed";
  trackerId: string;
  userId: string;
  url: string;
  targetName: string;
  targetType: ValueType;
  previousValue: string;
  currentValue: string;
  normalizedPreviousValue: number | string | boolean | null;
  normalizedCurrentValue: number | string | boolean | null;
  detectedAt: string;
  changeType: ChangeType;
};

export type NotificationJobPayload = {
  type: NotificationEventType;
  channel: NotificationChannel;
  userId: string;
  trackerId?: string;
  eventId: string;
};

export type NotificationPreferences = {
  emailEnabled: boolean;
  smsEnabled: boolean;
  notifyOn: Partial<Record<ValueType, boolean>>;
  cooldownMinutes: number;
  dailySmsLimit?: number;
};

export type TrackerNotificationPreferences = Partial<NotificationPreferences> & {
  trackerId: string;
  useCustomSettings: boolean;
};

export type NotificationMessage = {
  title: string;
  emailText: string;
  smsText: string;
  summary: string;
};

export type EmailMessage = {
  to: string;
  from: string;
  subject: string;
  text: string;
  html?: string;
  metadata?: Record<string, string>;
};

export type SmsMessage = {
  to: string;
  from?: string;
  text: string;
  metadata?: Record<string, string>;
};

export type ProviderResult = {
  provider: string;
  providerMessageId: string;
};

export interface EmailProvider {
  send(message: EmailMessage): Promise<ProviderResult>;
}

export interface SmsProvider {
  send(message: SmsMessage): Promise<ProviderResult>;
}

export function notificationIdempotencyKey(eventId: string, channel: NotificationChannel) {
  return `${eventId}:${channel}`;
}

export function isValidE164PhoneNumber(value: string) {
  return /^\+[1-9]\d{7,14}$/.test(value);
}

export function maskPhoneNumber(value?: string | null) {
  if (!value) {
    return null;
  }
  const digits = value.replace(/\D/g, "");
  const tail = digits.slice(-4);
  const prefix = value.startsWith("+") ? value.slice(0, Math.min(3, value.length - 4)) : "";
  return `${prefix}******${tail}`;
}

export function normalizedEventValue(value: NormalizedValue): number | string | boolean | null {
  if (value.normalizedNumber !== null) {
    return value.normalizedNumber;
  }
  if (value.booleanValue !== null) {
    return value.booleanValue;
  }
  return value.normalizedText || null;
}

export function inferChangeType(previous: NormalizedValue | null, current: NormalizedValue): ChangeType {
  if (!previous) {
    return "CHANGE";
  }
  if (previous.booleanValue !== null && current.booleanValue !== null) {
    if (!previous.booleanValue && current.booleanValue) {
      return "AVAILABLE";
    }
    if (previous.booleanValue && !current.booleanValue) {
      return "UNAVAILABLE";
    }
  }
  if (previous.normalizedNumber !== null && current.normalizedNumber !== null) {
    const delta = current.normalizedNumber - previous.normalizedNumber;
    if (Math.abs(delta) < 0.000001) {
      return "NO_SIGNIFICANT_CHANGE";
    }
    return delta > 0 ? "INCREASE" : "DECREASE";
  }
  return "CHANGE";
}

export function valueTypeLabel(type: ValueType) {
  const labels: Record<ValueType, string> = {
    TEXT: "Texte",
    NUMBER: "Nombre",
    PRICE: "Prix",
    DATE: "Date",
    BOOLEAN: "Oui / non",
    PERCENTAGE: "Pourcentage",
    RATING: "Note",
    AVAILABILITY: "Stock",
    CUSTOM: "Valeur"
  };
  return labels[type];
}

export function formatSignedDelta(previous: NormalizedValue | null, current: NormalizedValue) {
  if (!previous || previous.normalizedNumber === null || current.normalizedNumber === null) {
    return null;
  }
  const delta = current.normalizedNumber - previous.normalizedNumber;
  if (Math.abs(delta) < 0.000001) {
    return null;
  }
  const percent = previous.normalizedNumber === 0 ? null : (delta / previous.normalizedNumber) * 100;
  const sign = delta > 0 ? "+" : "";
  const arrow = delta > 0 ? "↑" : "↓";
  const number = `${sign}${round(delta)}`;
  const percentText = percent === null ? "" : ` (${sign}${round(percent)} %)`;
  return `${arrow} ${number}${current.currency ? ` ${current.currency}` : ""}${percentText}`;
}

export function buildTrackerChangedMessage(options: {
  event: TrackerChangedEvent;
  trackerName: string;
  appUrl: string;
  previous: NormalizedValue | null;
  current: NormalizedValue;
}) {
  const { event, trackerName, appUrl, previous, current } = options;
  const trackerLink = `${appUrl.replace(/\/$/, "")}/dashboard/notifications/${encodeURIComponent(event.id)}`;
  const label = event.targetName || valueTypeLabel(event.targetType);
  const delta = formatSignedDelta(previous, current);
  const detected = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Paris"
  }).format(new Date(event.detectedAt));
  const title =
    event.targetType === "PRICE" && event.changeType === "DECREASE"
      ? "TrackWatch — Le prix a baissé"
      : event.targetType === "PRICE" && event.changeType === "INCREASE"
        ? "TrackWatch — Le prix a augmenté"
        : `TrackWatch — ${label} a changé`;

  const emailText = [
    "Bonjour,",
    "",
    "Une modification a été détectée sur votre suivi.",
    "",
    "Produit :",
    trackerName,
    "",
    "Élément surveillé :",
    label,
    "",
    "Ancienne valeur :",
    event.previousValue,
    "",
    "Nouvelle valeur :",
    event.currentValue,
    "",
    ...(delta ? ["Variation :", delta, ""] : []),
    "Détecté le :",
    detected,
    "",
    "Voir le suivi :",
    trackerLink,
    "",
    "URL :",
    event.url,
    "",
    "TrackWatch"
  ].join("\n");

  const textBlock =
    event.targetType === "TEXT"
      ? `Texte modifié\nAvant : ${event.previousValue}\nAprès : ${event.currentValue}`
      : `${label} : ${event.previousValue} → ${event.currentValue}`;

  const smsText = ["TrackWatch : changement détecté.", "", textBlock, "", trackerName, "", `Voir : ${trackerLink}`].join("\n");

  return {
    title,
    emailText,
    smsText: smsText.slice(0, 480),
    summary: `${label} : ${event.previousValue} → ${event.currentValue}`
  } satisfies NotificationMessage;
}

export function shouldNotifyForValueType(preferences: NotificationPreferences, type: ValueType) {
  return preferences.notifyOn[type] ?? true;
}

function round(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

export type TrackerValue = {
  rawValue: string;
  capturedAt: string;
};

export type Tracker = {
  id: string;
  name: string;
  url: string;
  valueType: string;
  conditionOperator: string;
  conditionValue?: string;
  frequency: string;
  status: string;
  target?: unknown;
  values: TrackerValue[];
  lastError?: string;
};

export type Notification = {
  id: string;
  trackerId?: string;
  eventId?: string;
  channel?: "EMAIL" | "SMS";
  status?: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "CANCELED";
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
  sentAt?: string;
  failedAt?: string;
};

export type NotificationJob = {
  id: string;
  eventId: string;
  trackerId: string;
  channel: "EMAIL" | "SMS";
  status: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "CANCELED";
  title: string;
  attempts: number;
  provider?: string;
  sentAt?: string;
  failedAt?: string;
  lastError?: string;
  createdAt: string;
};

export type NotificationEvent = {
  id: string;
  trackerId: string;
  trackerName: string;
  url: string;
  targetName: string;
  targetType: string;
  previousValue: string;
  currentValue: string;
  detectedAt: string;
  changeType: string;
  jobs: NotificationJob[];
};

export type NotificationSettings = {
  emailEnabled: boolean;
  smsEnabled: boolean;
  notifyOn: Record<string, boolean>;
  cooldownMinutes: number;
  dailySmsLimit?: number;
};

export type TrackerNotificationSettings = NotificationSettings & {
  trackerId: string;
  useCustomSettings: boolean;
  global: NotificationSettings;
};

export type UserProfile = {
  id: string;
  email: string;
  name?: string;
  plan: string;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
  phoneNumber?: string | null;
  phoneVerified: boolean;
  phoneVerifiedAt?: string | null;
};

export function latestValue(tracker: Tracker) {
  return tracker.values[0]?.rawValue ?? "No value yet";
}

export function previousValue(tracker: Tracker) {
  return tracker.values[1]?.rawValue ?? "n/a";
}

export function numericHistory(tracker: Tracker) {
  return [...tracker.values]
    .reverse()
    .map((value) => ({
      date: new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value.capturedAt)),
      value: parseNumber(value.rawValue)
    }))
    .filter((point): point is { date: string; value: number } => point.value !== null);
}

export function parseNumber(rawValue: string) {
  const compact = rawValue.replace(/[^\d,.\-]/g, "");
  if (!compact) {
    return null;
  }
  const decimalSeparator = compact.lastIndexOf(",") > compact.lastIndexOf(".") ? "," : ".";
  const normalized = compact
    .replace(decimalSeparator === "," ? /\./g : /,/g, "")
    .replace(decimalSeparator, ".");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatRelativeDate(rawDate?: string) {
  if (!rawDate) {
    return "Jamais";
  }
  const diffMs = Date.now() - new Date(rawDate).getTime();
  const minutes = Math.max(0, Math.round(diffMs / 60_000));
  if (minutes < 1) {
    return "À l'instant";
  }
  if (minutes < 60) {
    return `Il y a ${minutes} min`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `Il y a ${hours} h`;
  }
  return `Il y a ${Math.round(hours / 24)} j`;
}

export function displayStatus(status: string) {
  const labels: Record<string, string> = {
    ACTIVE: "Actif",
    PAUSED: "En pause",
    ERROR: "Problème"
  };
  return labels[status] ?? status;
}

export function displayValueType(valueType: string) {
  const labels: Record<string, string> = {
    TEXT: "Texte",
    NUMBER: "Nombre",
    PRICE: "Prix",
    DATE: "Date",
    BOOLEAN: "Oui / non",
    PERCENTAGE: "Pourcentage",
    RATING: "Note",
    AVAILABILITY: "Disponibilité",
    CUSTOM: "Valeur"
  };
  return labels[valueType] ?? valueType;
}

export function displayCondition(operator: string) {
  const labels: Record<string, string> = {
    CHANGE: "change",
    EQUALS: "égal à",
    NOT_EQUALS: "différent de",
    GREATER_THAN: "supérieur à",
    LESS_THAN: "inférieur à",
    GREATER_OR_EQUAL: "au moins",
    LESS_OR_EQUAL: "au plus",
    CONTAINS: "contient",
    NOT_CONTAINS: "ne contient pas",
    AVAILABLE: "disponible",
    UNAVAILABLE: "indisponible",
    DECREASES_BY_PERCENT: "baisse de",
    INCREASES_BY_PERCENT: "augmente de"
  };
  return labels[operator] ?? operator;
}

export function displayFrequency(frequency: string) {
  const labels: Record<string, string> = {
    FIFTEEN_MINUTES: "Toutes les 15 minutes",
    THIRTY_MINUTES: "Toutes les 30 minutes",
    ONE_HOUR: "Toutes les heures",
    SIX_HOURS: "Toutes les 6 heures",
    TWELVE_HOURS: "Toutes les 12 heures",
    ONE_DAY: "Tous les jours"
  };
  return labels[frequency] ?? frequency;
}

export function displayNotificationStatus(status?: string) {
  const labels: Record<string, string> = {
    PENDING: "En attente",
    PROCESSING: "En cours",
    SENT: "Envoyé",
    FAILED: "Échec",
    CANCELED: "Non envoyé"
  };
  return status ? labels[status] ?? status : "Nouvelle";
}

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import * as cheerio from "cheerio";
import {
  buildTrackerChangedMessage,
  assertPublicHttpUrl,
  evaluateCondition,
  frequencyToMs,
  inferChangeType,
  isValidE164PhoneNumber,
  maskPhoneNumber,
  notificationIdempotencyKey,
  normalizeValue,
  normalizedEventValue,
  shouldNotifyForValueType,
  valuesEquivalent,
  type Frequency,
  type NotificationChannel,
  type NotificationPreferences,
  type TrackerChangedEvent,
  type ValueType,
  type ConditionOperator
} from "@trackwatch/shared";
import { AnalysisService, fetchPublicHtml } from "./analysis/analysis.service.js";

type TrackerValue = {
  rawValue: string;
  capturedAt: string;
};

type Tracker = {
  id: string;
  name: string;
  url: string;
  valueType: ValueType;
  conditionOperator: ConditionOperator;
  conditionValue?: string;
  frequency: Frequency;
  status: "ACTIVE" | "PAUSED" | "ERROR";
  target: unknown;
  values: TrackerValue[];
  lastError?: string;
  createdAt: string;
  updatedAt: string;
};

type Notification = {
  id: string;
  trackerId?: string;
  eventId?: string;
  channel?: NotificationChannel;
  status?: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "CANCELED";
  title: string;
  body: string;
  type: "tracker.created" | "tracker.triggered" | "tracker.changed" | "tracker.error" | "system";
  read: boolean;
  createdAt: string;
  sentAt?: string;
  failedAt?: string;
};

type StoredUser = {
  id: string;
  email: string;
  name?: string;
  plan?: "FREE" | "PRO" | "BUSINESS";
  emailVerifiedAt?: string;
  phoneNumber?: string;
  phoneVerifiedAt?: string;
  createdAt: string;
};

type NotificationJob = {
  id: string;
  idempotencyKey: string;
  eventId: string;
  trackerId: string;
  userId: string;
  channel: NotificationChannel;
  type: "TRACKER_CHANGED";
  status: "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "CANCELED";
  title: string;
  message: string;
  provider?: string;
  providerMessageId?: string;
  attempts: number;
  nextAttemptAt: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  failedAt?: string;
  lastError?: string;
};

type NotificationUsage = {
  userId: string;
  month: string;
  emailCount: number;
  smsCount: number;
};

type PhoneVerification = {
  id: string;
  userId: string;
  phoneNumber: string;
  codeHash: string;
  attempts: number;
  expiresAt: string;
  createdAt: string;
  usedAt?: string;
};

type EmailVerification = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
  usedAt?: string;
};

type TrackerNotificationSettings = {
  trackerId: string;
  useCustomSettings: boolean;
  emailEnabled?: boolean;
  smsEnabled?: boolean;
  notifyOn?: Partial<Record<ValueType, boolean>>;
  cooldownMinutes?: number;
};

type DataStore = {
  users: StoredUser[];
  trackers: Tracker[];
  notifications: Notification[];
  notificationEvents: TrackerChangedEvent[];
  notificationJobs: NotificationJob[];
  notificationSettings: Record<string, NotificationPreferences>;
  trackerNotificationSettings: Record<string, TrackerNotificationSettings>;
  notificationUsage: NotificationUsage[];
  phoneVerifications: PhoneVerification[];
  emailVerifications: EmailVerification[];
};

const dataFile = new URL("../.local-data.json", import.meta.url);
const analysisService = new AnalysisService();
let store: DataStore = ensureStoreShape(await loadStore());

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost:4000");
  const method = request.method ?? "GET";

  response.setHeader("Access-Control-Allow-Origin", request.headers.origin ?? "http://localhost:3001");
  response.setHeader("Access-Control-Allow-Credentials", "true");
  response.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  response.setHeader("content-type", "application/json");

  if (method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  try {
    if (url.pathname === "/health" || url.pathname === "/ready") {
      return json(response, { status: "ok", mode: "local-persistent", trackers: store.trackers.length });
    }

    if (url.pathname === "/metrics" && method === "GET") {
      response.setHeader("content-type", "text/plain; version=0.0.4; charset=utf-8");
      response.writeHead(200);
      response.end(localMetrics());
      return;
    }

    if (url.pathname === "/auth/register" && method === "POST") {
      const body = await readBody(request);
      const email = String(body.email ?? "demo@trackwatch.local").toLowerCase();
      const phoneNumber = String(body.phoneNumber ?? "").trim();
      if (phoneNumber && !isValidE164PhoneNumber(phoneNumber)) {
        return json(response, { error: { code: "INVALID_PHONE", message: "Use an international phone number like +33612345678." } }, 400);
      }
      let user = store.users.find((item) => item.email === email);
      if (!user) {
        user = { id: randomUUID(), email, plan: "FREE", createdAt: new Date().toISOString() };
        if (body.name) {
          user.name = String(body.name);
        }
        if (phoneNumber) {
          user.phoneNumber = phoneNumber;
        }
        store.users.push(user);
        store.notificationSettings[user.id] = defaultNotificationSettings();
        const emailVerification = createEmailVerification(user);
        const phoneVerification = phoneNumber ? createPhoneVerification(user, phoneNumber) : null;
        addNotification({ title: "Account created", body: `${email} is ready to use locally.`, type: "system" });
        await saveStore();
        return authenticate(response, user, {
          emailVerification,
          phoneVerification: phoneVerification
            ? { ok: true, phoneNumber: maskPhoneNumber(phoneNumber), expiresInSeconds: 300, mockCode: phoneVerification.mockCode }
            : null
        });
      }
      return authenticate(response, user);
    }

    if (url.pathname === "/auth/login" && method === "POST") {
      const body = await readBody(request);
      const email = String(body.email ?? "demo@trackwatch.local").toLowerCase();
      const user = store.users.find((item) => item.email === email) ?? ensureDefaultUser();
      return authenticate(response, user);
    }

    if (url.pathname === "/auth/logout" && method === "POST") {
      response.setHeader("set-cookie", "accessToken=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
      return json(response, { ok: true });
    }

    if (url.pathname === "/auth/me") {
      const user = ensureDefaultUser();
      return json(response, { user: publicUser(user) });
    }

    if (url.pathname === "/auth/verify-email" && method === "POST") {
      const body = await readBody(request);
      const token = String(body.token ?? "").trim();
      const verification = store.emailVerifications.find((item) => item.tokenHash === hashSecret(token) && !item.usedAt);
      if (!verification || new Date(verification.expiresAt).getTime() < Date.now()) {
        return json(response, { error: { code: "EMAIL_VERIFICATION_INVALID", message: "This verification link is invalid or expired." } }, 400);
      }
      const user = store.users.find((item) => item.id === verification.userId);
      if (!user) {
        return notFound(response);
      }
      verification.usedAt = new Date().toISOString();
      user.emailVerifiedAt = new Date().toISOString();
      addNotification({ title: "Email vérifié", body: "Votre adresse email est confirmée.", type: "system" });
      await saveStore();
      return json(response, { ok: true });
    }

    if (url.pathname === "/auth/resend-email-verification" && method === "POST") {
      const user = ensureDefaultUser();
      if (user.emailVerifiedAt) {
        return json(response, { sent: false, alreadyVerified: true });
      }
      const emailVerification = createEmailVerification(user);
      await saveStore();
      return json(response, emailVerification);
    }

    if (url.pathname === "/profile" && method === "GET") {
      const user = ensureDefaultUser();
      return json(response, {
        id: user.id,
        email: user.email,
        name: user.name,
        plan: user.plan ?? "FREE",
        emailVerified: Boolean(user.emailVerifiedAt),
        emailVerifiedAt: user.emailVerifiedAt ?? null,
        phoneNumber: maskPhoneNumber(user.phoneNumber),
        phoneVerified: Boolean(user.phoneVerifiedAt),
        phoneVerifiedAt: user.phoneVerifiedAt ?? null
      });
    }

    if (url.pathname === "/profile/phone/request-otp" && method === "POST") {
      const user = ensureDefaultUser();
      const body = await readBody(request);
      const phoneNumber = String(body.phoneNumber ?? "").trim();
      if (!isValidE164PhoneNumber(phoneNumber)) {
        return json(response, { error: { code: "INVALID_PHONE", message: "Use an international phone number like +33612345678." } }, 400);
      }
      const existingRecent = store.phoneVerifications.find(
        (item) => item.userId === user.id && !item.usedAt && Date.now() - new Date(item.createdAt).getTime() < 60_000
      );
      if (existingRecent) {
        return json(response, { error: { code: "OTP_RATE_LIMITED", message: "Wait before requesting another code." } }, 429);
      }
      const verification = createPhoneVerification(user, phoneNumber);
      await saveStore();
      return json(response, {
        ok: true,
        phoneNumber: maskPhoneNumber(phoneNumber),
        expiresInSeconds: 300,
        mockCode: verification.mockCode
      });
    }

    if (url.pathname === "/profile/phone/verify-otp" && method === "POST") {
      const user = ensureDefaultUser();
      const body = await readBody(request);
      const phoneNumber = String(body.phoneNumber ?? "").trim();
      const code = String(body.code ?? "").trim();
      const verification = store.phoneVerifications.find(
        (item) => item.userId === user.id && item.phoneNumber === phoneNumber && !item.usedAt
      );
      if (!verification) {
        return json(response, { error: { code: "OTP_NOT_FOUND", message: "Request a new code." } }, 404);
      }
      if (new Date(verification.expiresAt).getTime() < Date.now()) {
        return json(response, { error: { code: "OTP_EXPIRED", message: "This code has expired." } }, 400);
      }
      if (verification.attempts >= 5) {
        return json(response, { error: { code: "OTP_TOO_MANY_ATTEMPTS", message: "Request a new code." } }, 429);
      }
      verification.attempts += 1;
      if (verification.codeHash !== hashSecret(code)) {
        await saveStore();
        return json(response, { error: { code: "OTP_INVALID", message: "This code is incorrect." } }, 400);
      }
      verification.usedAt = new Date().toISOString();
      user.phoneNumber = phoneNumber;
      user.phoneVerifiedAt = new Date().toISOString();
      await saveStore();
      return json(response, { ok: true, phoneNumber: maskPhoneNumber(phoneNumber), phoneVerified: true });
    }

    if (url.pathname === "/notification-settings" && method === "GET") {
      const user = ensureDefaultUser();
      return json(response, effectiveGlobalSettings(user.id));
    }

    if (url.pathname === "/notification-settings" && method === "PATCH") {
      const user = ensureDefaultUser();
      const body = await readBody(request);
      store.notificationSettings[user.id] = sanitizeNotificationSettings({
        ...effectiveGlobalSettings(user.id),
        ...body,
        notifyOn: { ...effectiveGlobalSettings(user.id).notifyOn, ...(body.notifyOn ?? {}) }
      });
      await saveStore();
      return json(response, store.notificationSettings[user.id]);
    }

    if (url.pathname === "/analysis/page" && method === "POST") {
      const body = await readBody(request);
      return json(response, await analysisService.analyze(String(body.url ?? "")));
    }

    if (url.pathname === "/trackers" && method === "GET") {
      const query = url.searchParams.get("q")?.toLowerCase();
      const status = url.searchParams.get("status");
      return json(
        response,
        store.trackers.filter((tracker) => {
          const matchesQuery = !query || tracker.name.toLowerCase().includes(query) || tracker.url.toLowerCase().includes(query);
          const matchesStatus = !status || status === "ALL" || tracker.status === status;
          return matchesQuery && matchesStatus;
        })
      );
    }

    if (url.pathname === "/trackers" && method === "POST") {
      const body = await readBody(request);
      const rawValue = await extractCurrentValue(String(body.url ?? ""), body.extractionStrategy);
      const now = new Date().toISOString();
      const tracker: Tracker = {
        id: randomUUID(),
        name: String(body.name ?? "New tracker"),
        url: String(body.url ?? ""),
        valueType: String(body.valueType ?? "TEXT") as ValueType,
        conditionOperator: String(body.conditionOperator ?? "CHANGE") as ConditionOperator,
        frequency: String(body.frequency ?? "ONE_DAY") as Frequency,
        status: "ACTIVE",
        target: body.extractionStrategy ?? { kind: "AUTO" },
        values: [{ rawValue, capturedAt: now }],
        createdAt: now,
        updatedAt: now
      };
      if (body.conditionValue) {
        tracker.conditionValue = String(body.conditionValue);
      }
      store.trackers.unshift(tracker);
      addNotification({ trackerId: tracker.id, title: "Tracker created", body: `${tracker.name} captured ${rawValue}.`, type: "tracker.created" });
      await saveStore();
      return json(response, tracker, 201);
    }

    const trackerMatch = url.pathname.match(/^\/trackers\/([^/]+)$/);
    if (trackerMatch && method === "GET") {
      const tracker = findTracker(trackerMatch[1]);
      return tracker ? json(response, tracker) : notFound(response);
    }

    if (trackerMatch && method === "DELETE") {
      const index = store.trackers.findIndex((item) => item.id === trackerMatch[1]);
      if (index < 0) {
        return notFound(response);
      }
      const [tracker] = store.trackers.splice(index, 1);
      addNotification({ title: "Tracker deleted", body: `${tracker?.name ?? "Tracker"} was removed.`, type: "system" });
      await saveStore();
      return json(response, { deleted: true });
    }

    const statusMatch = url.pathname.match(/^\/trackers\/([^/]+)\/status$/);
    if (statusMatch && method === "PATCH") {
      const tracker = findTracker(statusMatch[1]);
      if (!tracker) {
        return notFound(response);
      }
      const body = await readBody(request);
      tracker.status = String(body.status ?? tracker.status) as Tracker["status"];
      tracker.updatedAt = new Date().toISOString();
      await saveStore();
      return json(response, tracker);
    }

    const trackerNotificationMatch = url.pathname.match(/^\/trackers\/([^/]+)\/notification-settings$/);
    if (trackerNotificationMatch && method === "GET") {
      const tracker = findTracker(trackerNotificationMatch[1]);
      if (!tracker) {
        return notFound(response);
      }
      return json(response, trackerSettingsResponse(tracker.id));
    }

    if (trackerNotificationMatch && method === "PATCH") {
      const tracker = findTracker(trackerNotificationMatch[1]);
      if (!tracker) {
        return notFound(response);
      }
      const body = await readBody(request);
      const current = store.trackerNotificationSettings[tracker.id] ?? { trackerId: tracker.id, useCustomSettings: false };
      store.trackerNotificationSettings[tracker.id] = sanitizeTrackerNotificationSettings({
        ...current,
        ...body,
        trackerId: tracker.id,
        notifyOn: { ...(current.notifyOn ?? {}), ...(body.notifyOn ?? {}) }
      });
      await saveStore();
      return json(response, trackerSettingsResponse(tracker.id));
    }

    const checkMatch = url.pathname.match(/^\/trackers\/([^/]+)\/check$/);
    if (checkMatch && method === "POST") {
      const tracker = findTracker(checkMatch[1]);
      if (!tracker) {
        return notFound(response);
      }
      const result = await checkTracker(tracker, "manual");
      await saveStore();
      return json(response, { queued: false, checked: true, ...result });
    }

    if (url.pathname === "/notifications" && method === "GET") {
      return json(response, store.notifications);
    }

    if (url.pathname === "/notification-events" && method === "GET") {
      return json(
        response,
        store.notificationEvents.map((event) => ({
          ...event,
          trackerName: findTracker(event.trackerId)?.name ?? "Suivi supprimé",
          jobs: store.notificationJobs.filter((job) => job.eventId === event.id)
        }))
      );
    }

    if (url.pathname === "/billing/plans" && method === "GET") {
      const user = ensureDefaultUser();
      return json(response, {
        currentPlan: user.plan ?? "FREE",
        subscriptionStatus: "ACTIVE",
        plans: localPlans().map((plan) => ({ ...plan, checkoutEnabled: Boolean(process.env.STRIPE_SECRET_KEY) }))
      });
    }

    if (url.pathname === "/billing/checkout" && method === "POST") {
      const user = ensureDefaultUser();
      const body = await readBody(request);
      const plan = String(body.plan ?? "FREE") as "FREE" | "PRO" | "BUSINESS";
      if (!["PRO", "BUSINESS"].includes(plan)) {
        return json(response, { error: { code: "INVALID_PLAN", message: "Choose a paid plan." } }, 400);
      }
      if (!process.env.STRIPE_SECRET_KEY) {
        user.plan = plan;
        await saveStore();
        return json(response, { url: null, mockActivated: true, plan });
      }
      return json(response, { url: `${process.env.APP_URL ?? "http://localhost:3001"}/dashboard/billing?mock=1` });
    }

    if (url.pathname === "/billing/portal" && method === "POST") {
      return json(response, { url: null, mockPortal: true });
    }

    if (url.pathname === "/admin/notifications" && method === "GET") {
      const jobs = store.notificationJobs;
      return json(response, {
        totals: {
          emails: jobs.filter((job) => job.channel === "EMAIL" && job.status === "SENT").length,
          sms: jobs.filter((job) => job.channel === "SMS" && job.status === "SENT").length,
          failed: jobs.filter((job) => job.status === "FAILED").length,
          pending: jobs.filter((job) => ["PENDING", "PROCESSING"].includes(job.status)).length,
          providerErrors: jobs.filter((job) => job.status === "FAILED" && job.provider).length
        },
        queue: {
          waiting: jobs.filter((job) => job.status === "PENDING").length,
          active: jobs.filter((job) => job.status === "PROCESSING").length,
          failed: jobs.filter((job) => job.status === "FAILED").length,
          completed: jobs.filter((job) => job.status === "SENT").length
        },
        usage: store.notificationUsage,
        recentFailures: jobs.filter((job) => job.status === "FAILED").slice(0, 20).map(redactJob)
      });
    }

    const notificationEventMatch = url.pathname.match(/^\/notification-events\/([^/]+)$/);
    if (notificationEventMatch && method === "GET") {
      const event = store.notificationEvents.find((item) => item.id === notificationEventMatch[1]);
      if (!event) {
        return notFound(response);
      }
      return json(response, {
        ...event,
        trackerName: findTracker(event.trackerId)?.name ?? "Suivi supprimé",
        jobs: store.notificationJobs.filter((job) => job.eventId === event.id)
      });
    }

    const notificationReadMatch = url.pathname.match(/^\/notifications\/([^/]+)\/read$/);
    if (notificationReadMatch && method === "POST") {
      const notification = store.notifications.find((item) => item.id === notificationReadMatch[1]);
      if (!notification) {
        return notFound(response);
      }
      notification.read = true;
      await saveStore();
      return json(response, notification);
    }

    if (url.pathname === "/export" && method === "GET") {
      return json(response, store);
    }

    if (url.pathname === "/account" && method === "DELETE") {
      store = initialStore();
      await saveStore();
      return json(response, { deleted: true, resetToDemo: true });
    }

    return json(response, { error: { code: "NOT_FOUND", message: "Route not found", requestId: "local" } }, 404);
  } catch (error) {
    return json(
      response,
      {
        error: {
          code: "LOCAL_SERVER_ERROR",
          message: error instanceof Error ? error.message : "Unknown error",
          requestId: "local"
        }
      },
      500
    );
  }
});

server.listen(4000, "0.0.0.0", () => {
  console.info("TrackWatch local API listening on http://localhost:4000");
});

setInterval(() => {
  void runScheduledChecks();
}, 30_000);

setInterval(() => {
  void processNotificationQueue();
}, 5_000);

async function runScheduledChecks() {
  let changed = false;
  for (const tracker of store.trackers) {
    if (tracker.status !== "ACTIVE") {
      continue;
    }
    const lastCapturedAt = tracker.values[0]?.capturedAt;
    const dueAt = lastCapturedAt ? new Date(lastCapturedAt).getTime() + frequencyToMs[tracker.frequency] : 0;
    if (Date.now() >= dueAt) {
      await checkTracker(tracker, "scheduled");
      changed = true;
    }
  }
  if (changed) {
    await saveStore();
  }
}

async function checkTracker(tracker: Tracker, reason: "manual" | "scheduled") {
  try {
    const previous = tracker.values[0] ?? null;
    const rawValue = await extractCurrentValue(tracker.url, tracker.target);
    tracker.values.unshift({ rawValue, capturedAt: new Date().toISOString() });
    tracker.values = tracker.values.slice(0, 250);
    tracker.status = "ACTIVE";
    delete tracker.lastError;
    tracker.updatedAt = new Date().toISOString();
    await processDetectedValue(tracker, previous?.rawValue ?? null, rawValue);
    return { rawValue, reason };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown check error";
    tracker.status = "ERROR";
    tracker.lastError = message;
    tracker.updatedAt = new Date().toISOString();
    addNotification({ trackerId: tracker.id, title: "Tracker check failed", body: `${tracker.name}: ${message}`, type: "tracker.error" });
    return { error: message, reason };
  }
}

async function processDetectedValue(tracker: Tracker, previousRawValue: string | null, currentRawValue: string) {
  const previous = previousRawValue ? normalizeValue(previousRawValue, tracker.valueType) : null;
  const current = normalizeValue(currentRawValue, tracker.valueType);
  const changed = previous ? !valuesEquivalent(previous, current) : false;
  const triggered = evaluateCondition({ operator: tracker.conditionOperator, previous, current, target: tracker.conditionValue ?? null });

  if (changed && previousRawValue) {
    await createTrackerChangedEvent(tracker, previousRawValue, currentRawValue);
  }

  if (triggered && changed) {
    addNotification({
      trackerId: tracker.id,
      title: "Tracker condition triggered",
      body: `${tracker.name}: ${previousRawValue ?? "initial"} -> ${currentRawValue}`,
      type: "tracker.triggered"
    });
  }
}

async function createTrackerChangedEvent(tracker: Tracker, previousRawValue: string, currentRawValue: string) {
  const previous = normalizeValue(previousRawValue, tracker.valueType);
  const current = normalizeValue(currentRawValue, tracker.valueType);
  const detectedAt = new Date().toISOString();
  const event: TrackerChangedEvent = {
    id: `evt_${randomUUID()}`,
    type: "tracker.changed",
    trackerId: tracker.id,
    userId: ensureDefaultUser().id,
    url: tracker.url,
    targetName: getTargetName(tracker),
    targetType: tracker.valueType,
    previousValue: previousRawValue,
    currentValue: currentRawValue,
    normalizedPreviousValue: normalizedEventValue(previous),
    normalizedCurrentValue: normalizedEventValue(current),
    detectedAt,
    changeType: inferChangeType(previous, current)
  };

  store.notificationEvents.unshift(event);
  store.notificationEvents = store.notificationEvents.slice(0, 500);
  addNotification({
    trackerId: tracker.id,
    eventId: event.id,
    title: "Changement détecté",
    body: `${tracker.name}: ${event.previousValue} → ${event.currentValue}`,
    type: "tracker.changed",
    status: "SENT"
  });
  await enqueueNotificationsForEvent(event, tracker, previous, current);
}

async function enqueueNotificationsForEvent(
  event: TrackerChangedEvent,
  tracker: Tracker,
  previous: ReturnType<typeof normalizeValue>,
  current: ReturnType<typeof normalizeValue>
) {
  const settings = effectiveTrackerSettings(tracker.id);
  if (!shouldNotifyForValueType(settings, event.targetType)) {
    return;
  }
  const message = buildTrackerChangedMessage({
    event,
    trackerName: tracker.name,
    appUrl: process.env.APP_URL ?? "http://localhost:3001",
    previous,
    current
  });
  const channels: NotificationChannel[] = [];
  if (settings.emailEnabled && process.env.ENABLE_EMAIL_NOTIFICATIONS !== "false") {
    channels.push("EMAIL");
  }
  if (settings.smsEnabled && process.env.ENABLE_SMS_NOTIFICATIONS !== "false") {
    channels.push("SMS");
  }

  for (const channel of channels) {
    if (isInCooldown(tracker.id, channel, settings.cooldownMinutes)) {
      continue;
    }
    if (channel === "SMS" && !ensureDefaultUser().phoneVerifiedAt) {
      addNotification({
        trackerId: tracker.id,
        eventId: event.id,
        channel,
        title: "SMS non envoyé",
        body: "Ajoutez et vérifiez un numéro de téléphone pour recevoir les SMS.",
        type: "system",
        status: "CANCELED"
      });
      continue;
    }
    const idempotencyKey = notificationIdempotencyKey(event.id, channel);
    if (store.notificationJobs.some((job) => job.idempotencyKey === idempotencyKey)) {
      continue;
    }
    const now = new Date().toISOString();
    store.notificationJobs.unshift({
      id: `ntf_${randomUUID()}`,
      idempotencyKey,
      eventId: event.id,
      trackerId: tracker.id,
      userId: event.userId,
      channel,
      type: "TRACKER_CHANGED",
      status: "PENDING",
      title: message.title,
      message: channel === "EMAIL" ? message.emailText : message.smsText,
      provider: channel === "EMAIL" ? configuredEmailProvider() : configuredSmsProvider(),
      attempts: 0,
      nextAttemptAt: now,
      createdAt: now,
      updatedAt: now
    });
  }
  store.notificationJobs = store.notificationJobs.slice(0, 1000);
}

async function processNotificationQueue() {
  let changed = false;
  const dueJobs = store.notificationJobs.filter(
    (job) => job.status === "PENDING" && new Date(job.nextAttemptAt).getTime() <= Date.now()
  );
  for (const job of dueJobs) {
    const currentJob = store.notificationJobs.find((item) => item.id === job.id);
    if (!currentJob || currentJob.status !== "PENDING") {
      continue;
    }
    currentJob.status = "PROCESSING";
    currentJob.updatedAt = new Date().toISOString();
    changed = true;

    try {
      if (currentJob.channel === "SMS" && !reserveSmsUsage(currentJob.userId)) {
        currentJob.status = "CANCELED";
        currentJob.failedAt = new Date().toISOString();
        currentJob.lastError = "SMS quota exceeded";
        currentJob.updatedAt = currentJob.failedAt;
        addNotification({
          trackerId: currentJob.trackerId,
          eventId: currentJob.eventId,
          channel: "SMS",
          title: "Quota SMS atteint",
          body: "Le SMS n'a pas été envoyé car le quota mensuel est atteint.",
          type: "system",
          status: "CANCELED"
        });
        continue;
      }

      const result =
        currentJob.channel === "EMAIL" ? await mockEmailProviderSend(currentJob) : await mockSmsProviderSend(currentJob);
      currentJob.status = "SENT";
      currentJob.providerMessageId = result.providerMessageId;
      currentJob.sentAt = new Date().toISOString();
      currentJob.updatedAt = currentJob.sentAt;
      addNotification({
        trackerId: currentJob.trackerId,
        eventId: currentJob.eventId,
        channel: currentJob.channel,
        title: currentJob.channel === "EMAIL" ? "Email envoyé" : "SMS envoyé",
        body: currentJob.title,
        type: "tracker.changed",
        status: "SENT",
        sentAt: currentJob.sentAt
      });
      console.info(
        JSON.stringify({
          level: "info",
          message: "notification sent",
          channel: currentJob.channel,
          provider: currentJob.provider,
          eventId: currentJob.eventId
        })
      );
    } catch (error) {
      currentJob.attempts += 1;
      currentJob.lastError = error instanceof Error ? error.message : "Provider error";
      if (currentJob.attempts >= retryDelaysMs.length) {
        currentJob.status = "FAILED";
        currentJob.failedAt = new Date().toISOString();
        currentJob.updatedAt = currentJob.failedAt;
        addNotification({
          trackerId: currentJob.trackerId,
          eventId: currentJob.eventId,
          channel: currentJob.channel,
          title: currentJob.channel === "EMAIL" ? "Email non envoyé" : "SMS non envoyé",
          body: "Le fournisseur n'a pas accepté l'envoi après plusieurs essais.",
          type: "tracker.error",
          status: "FAILED",
          failedAt: currentJob.failedAt
        });
      } else {
        currentJob.status = "PENDING";
        currentJob.nextAttemptAt = new Date(Date.now() + retryDelayWithJitter(currentJob.attempts)).toISOString();
        currentJob.updatedAt = new Date().toISOString();
      }
      console.error(
        JSON.stringify({
          level: "error",
          message: "notification failed",
          channel: currentJob.channel,
          provider: currentJob.provider,
          eventId: currentJob.eventId,
          attempt: currentJob.attempts
        })
      );
    }
  }
  if (changed) {
    await saveStore();
  }
}

const retryDelaysMs = [30_000, 120_000, 600_000, 1_800_000];

function retryDelayWithJitter(attempts: number) {
  const delay = retryDelaysMs[Math.max(0, Math.min(attempts - 1, retryDelaysMs.length - 1))] ?? 1_800_000;
  return delay + randomInt(0, Math.max(1000, Math.round(delay * 0.2)));
}

async function mockEmailProviderSend(job: NotificationJob) {
  if (process.env.MOCK_EMAIL_PROVIDER_MODE === "timeout") {
    await new Promise((resolve) => setTimeout(resolve, 11_000));
  }
  if (process.env.MOCK_EMAIL_PROVIDER_MODE === "failure") {
    throw new Error("Mock email provider failure");
  }
  return { providerMessageId: `mock_email_${job.id}` };
}

async function mockSmsProviderSend(job: NotificationJob) {
  if (process.env.MOCK_SMS_PROVIDER_MODE === "timeout") {
    await new Promise((resolve) => setTimeout(resolve, 11_000));
  }
  if (process.env.MOCK_SMS_PROVIDER_MODE === "failure") {
    throw new Error("Mock SMS provider failure");
  }
  const user = store.users.find((item) => item.id === job.userId);
  console.info(
    JSON.stringify({
      level: "info",
      message: "mock sms provider response",
      phone: maskPhoneNumber(user?.phoneNumber),
      eventId: job.eventId
    })
  );
  return { providerMessageId: `mock_sms_${job.id}` };
}

async function readBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request as AsyncIterable<Buffer>) {
    chunks.push(Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

async function extractCurrentValue(rawUrl: string, strategy: unknown): Promise<string> {
  const publicUrl = await assertPublicHttpUrl(rawUrl);
  const html = await fetchPublicHtml(publicUrl);
  const $ = cheerio.load(html);
  const target = strategy as { kind?: string; selector?: string; attribute?: string };

  if (target?.selector) {
    const node = $(target.selector).first();
    const value = target.attribute ? node.attr(target.attribute) : node.text();
    const cleaned = clean(value ?? "");
    if (cleaned) {
      return cleaned;
    }
  }

  const analysis = await analysisService.analyze(rawUrl);
  const firstCandidate = analysis.candidates[0];
  if (firstCandidate) {
    return firstCandidate.value;
  }

  throw new Error("No extractable value found on this page");
}

async function loadStore(): Promise<DataStore> {
  try {
    return JSON.parse(await readFile(dataFile, "utf8")) as DataStore;
  } catch {
    const seeded = initialStore();
    await writeFile(dataFile, JSON.stringify(seeded, null, 2), "utf8");
    return seeded;
  }
}

async function saveStore() {
  await writeFile(dataFile, JSON.stringify(store, null, 2), "utf8");
}

function ensureStoreShape(input: Partial<DataStore>): DataStore {
  const seeded = initialStore();
  const shaped: DataStore = {
    users: input.users?.length ? input.users : seeded.users,
    trackers: input.trackers ?? [],
    notifications: input.notifications ?? [],
    notificationEvents: input.notificationEvents ?? [],
    notificationJobs: input.notificationJobs ?? [],
    notificationSettings: input.notificationSettings ?? {},
    trackerNotificationSettings: input.trackerNotificationSettings ?? {},
    notificationUsage: input.notificationUsage ?? [],
    phoneVerifications: input.phoneVerifications ?? [],
    emailVerifications: input.emailVerifications ?? []
  };
  for (const user of shaped.users) {
    user.plan ??= "FREE";
    shaped.notificationSettings[user.id] ??= defaultNotificationSettings();
  }
  return shaped;
}

function defaultNotificationSettings(): NotificationPreferences {
  return {
    emailEnabled: true,
    smsEnabled: false,
    notifyOn: {
      PRICE: true,
      AVAILABILITY: true,
      TEXT: true,
      NUMBER: true,
      RATING: true,
      DATE: true
    },
    cooldownMinutes: 15,
    dailySmsLimit: Number(process.env.SMS_DAILY_LIMIT ?? 20)
  };
}

function effectiveGlobalSettings(userId: string): NotificationPreferences {
  store.notificationSettings[userId] ??= defaultNotificationSettings();
  return sanitizeNotificationSettings(store.notificationSettings[userId]);
}

function effectiveTrackerSettings(trackerId: string): NotificationPreferences {
  const user = ensureDefaultUser();
  const global = effectiveGlobalSettings(user.id);
  const trackerSettings = store.trackerNotificationSettings[trackerId];
  if (!trackerSettings?.useCustomSettings) {
    return global;
  }
  return sanitizeNotificationSettings({
    ...global,
    ...trackerSettings,
    notifyOn: { ...global.notifyOn, ...(trackerSettings.notifyOn ?? {}) }
  });
}

function trackerSettingsResponse(trackerId: string) {
  const global = effectiveGlobalSettings(ensureDefaultUser().id);
  const custom = store.trackerNotificationSettings[trackerId] ?? { trackerId, useCustomSettings: false };
  const effective = effectiveTrackerSettings(trackerId);
  return {
    trackerId,
    useCustomSettings: Boolean(custom.useCustomSettings),
    emailEnabled: effective.emailEnabled,
    smsEnabled: effective.smsEnabled,
    notifyOn: effective.notifyOn,
    cooldownMinutes: effective.cooldownMinutes,
    dailySmsLimit: effective.dailySmsLimit,
    global
  };
}

function sanitizeNotificationSettings(input: NotificationPreferences): NotificationPreferences {
  return {
    emailEnabled: Boolean(input.emailEnabled),
    smsEnabled: Boolean(input.smsEnabled),
    notifyOn: sanitizeNotifyOn(input.notifyOn),
    cooldownMinutes: clampNumber(input.cooldownMinutes, 0, 24 * 60, 15),
    dailySmsLimit: input.dailySmsLimit === undefined ? Number(process.env.SMS_DAILY_LIMIT ?? 20) : clampNumber(input.dailySmsLimit, 0, 500, 20)
  };
}

function sanitizeTrackerNotificationSettings(input: TrackerNotificationSettings): TrackerNotificationSettings {
  const settings: TrackerNotificationSettings = {
    trackerId: input.trackerId,
    useCustomSettings: Boolean(input.useCustomSettings)
  };
  if (input.emailEnabled !== undefined) {
    settings.emailEnabled = Boolean(input.emailEnabled);
  }
  if (input.smsEnabled !== undefined) {
    settings.smsEnabled = Boolean(input.smsEnabled);
  }
  if (input.notifyOn) {
    settings.notifyOn = sanitizeNotifyOn(input.notifyOn);
  }
  if (input.cooldownMinutes !== undefined) {
    settings.cooldownMinutes = clampNumber(input.cooldownMinutes, 0, 24 * 60, 15);
  }
  return settings;
}

function sanitizeNotifyOn(input: Partial<Record<ValueType, boolean>> | undefined) {
  const allowed: ValueType[] = ["TEXT", "NUMBER", "PRICE", "DATE", "BOOLEAN", "PERCENTAGE", "RATING", "AVAILABILITY", "CUSTOM"];
  const result: Partial<Record<ValueType, boolean>> = {};
  for (const type of allowed) {
    if (input?.[type] !== undefined) {
      result[type] = Boolean(input[type]);
    }
  }
  return result;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function getTargetName(tracker: Tracker) {
  const target = tracker.target as { label?: string } | undefined;
  const label = target?.label?.trim();
  if (label && /^price$/i.test(label)) {
    return "Prix";
  }
  if (label && /^stock|availability$/i.test(label)) {
    return "Stock";
  }
  return label || (tracker.valueType === "AVAILABILITY" ? "Stock" : tracker.valueType === "PRICE" ? "Prix" : "Valeur");
}

function isInCooldown(trackerId: string, channel: NotificationChannel, cooldownMinutes: number) {
  if (cooldownMinutes <= 0) {
    return false;
  }
  const threshold = Date.now() - cooldownMinutes * 60_000;
  return store.notificationJobs.some(
    (job) =>
      job.trackerId === trackerId &&
      job.channel === channel &&
      ["PENDING", "PROCESSING", "SENT"].includes(job.status) &&
      new Date(job.createdAt).getTime() >= threshold
  );
}

function reserveSmsUsage(userId: string) {
  const user = store.users.find((item) => item.id === userId) ?? ensureDefaultUser();
  if (!user.phoneVerifiedAt) {
    return false;
  }
  const month = new Date().toISOString().slice(0, 7);
  const usage = getUsage(userId, month);
  const limit = smsMonthlyLimit(user.plan ?? "FREE");
  if (usage.smsCount >= limit) {
    return false;
  }
  usage.smsCount += 1;
  return true;
}

function getUsage(userId: string, month: string) {
  let usage = store.notificationUsage.find((item) => item.userId === userId && item.month === month);
  if (!usage) {
    usage = { userId, month, emailCount: 0, smsCount: 0 };
    store.notificationUsage.push(usage);
  }
  return usage;
}

function smsMonthlyLimit(plan: "FREE" | "PRO" | "BUSINESS") {
  const fallback = plan === "FREE" ? 5 : plan === "PRO" ? 50 : 250;
  return Number(process.env[`${plan}_SMS_MONTHLY_LIMIT`] ?? fallback);
}

function configuredEmailProvider() {
  return process.env.EMAIL_PROVIDER || "mock";
}

function configuredSmsProvider() {
  return process.env.SMS_PROVIDER || "mock";
}

function localPlans() {
  return [
    {
      code: "FREE",
      name: "Gratuit",
      trackerLimit: 5,
      minFrequency: "ONE_DAY",
      historyDays: 7,
      monthlyPriceCents: 0
    },
    {
      code: "PRO",
      name: "Pro",
      trackerLimit: 100,
      minFrequency: "FIFTEEN_MINUTES",
      historyDays: 365,
      monthlyPriceCents: 1900
    },
    {
      code: "BUSINESS",
      name: "Business",
      trackerLimit: 500,
      minFrequency: "FIFTEEN_MINUTES",
      historyDays: null,
      monthlyPriceCents: 9900
    }
  ];
}

function localMetrics() {
  const sent = store.notificationJobs.filter((job) => job.status === "SENT").length;
  const failed = store.notificationJobs.filter((job) => job.status === "FAILED").length;
  const smsSent = store.notificationJobs.filter((job) => job.status === "SENT" && job.channel === "SMS").length;
  const emailSent = store.notificationJobs.filter((job) => job.status === "SENT" && job.channel === "EMAIL").length;
  const queueSize = store.notificationJobs.filter((job) => ["PENDING", "PROCESSING"].includes(job.status)).length;
  return [
    "# HELP trackwatch_api_up Whether the API is responding.",
    "# TYPE trackwatch_api_up gauge",
    "trackwatch_api_up 1",
    "# TYPE notifications_sent_total counter",
    `notifications_sent_total ${sent}`,
    "# TYPE notifications_failed_total counter",
    `notifications_failed_total ${failed}`,
    "# TYPE sms_sent_total counter",
    `sms_sent_total ${smsSent}`,
    "# TYPE email_sent_total counter",
    `email_sent_total ${emailSent}`,
    "# TYPE notification_queue_size gauge",
    `notification_queue_size ${queueSize}`,
    "# TYPE provider_errors_total counter",
    `provider_errors_total ${failed}`,
    ""
  ].join("\n");
}

function redactJob(job: NotificationJob) {
  return {
    id: job.id,
    eventId: job.eventId,
    trackerId: job.trackerId,
    userId: job.userId,
    channel: job.channel,
    status: job.status,
    provider: job.provider,
    attempts: job.attempts,
    failedAt: job.failedAt,
    lastError: job.lastError
  };
}

function hashSecret(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name?.slice(0, 2) ?? ""}***@${domain ?? "unknown"}`;
}

function initialStore(): DataStore {
  const now = new Date().toISOString();
  return {
    users: [{ id: "demo-user", email: "demo@trackwatch.local", name: "Demo User", plan: "FREE", createdAt: now }],
    trackers: [
      {
        id: "demo",
        name: "A Light in the Attic",
        url: "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html",
        valueType: "PRICE",
        conditionOperator: "LESS_THAN",
        conditionValue: "800",
        frequency: "FIFTEEN_MINUTES",
        status: "ACTIVE",
        target: { kind: "CSS", selector: "p.price_color", label: "Price" },
        values: [
          { rawValue: "£51.77", capturedAt: "2026-09-22T10:00:00.000Z" },
          { rawValue: "£51.77", capturedAt: "2026-09-21T10:00:00.000Z" },
          { rawValue: "£51.77", capturedAt: "2026-09-20T10:00:00.000Z" },
          { rawValue: "£51.77", capturedAt: "2026-09-19T10:00:00.000Z" }
        ],
        createdAt: now,
        updatedAt: now
      }
    ],
    notifications: [
      {
        id: randomUUID(),
        trackerId: "demo",
        title: "Demo tracker ready",
        body: "A real Books to Scrape product page is being tracked.",
        type: "system",
        read: false,
        createdAt: now
      }
    ],
    notificationEvents: [],
    notificationJobs: [],
    notificationSettings: {
      "demo-user": defaultNotificationSettings()
    },
    trackerNotificationSettings: {},
    notificationUsage: [],
    phoneVerifications: [],
    emailVerifications: []
  };
}

function authenticate(response: ServerResponse, user: StoredUser, extra: Record<string, unknown> = {}) {
  setCurrentLocalUser(user.id);
  response.setHeader("set-cookie", "accessToken=local-token; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800");
  return json(response, { accessToken: "local-token", user: publicUser(user), ...extra });
}

function ensureDefaultUser() {
  if (!store.users[0]) {
    store.users.push({ id: "demo-user", email: "demo@trackwatch.local", name: "Demo User", createdAt: new Date().toISOString() });
  }
  return store.users[0] as StoredUser;
}

function setCurrentLocalUser(userId: string) {
  const index = store.users.findIndex((item) => item.id === userId);
  if (index > 0) {
    const [user] = store.users.splice(index, 1);
    if (user) {
      store.users.unshift(user);
    }
  }
}

function findTracker(id: string | undefined) {
  return store.trackers.find((item) => item.id === id);
}

function publicUser(user: StoredUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: "USER",
    emailVerified: Boolean(user.emailVerifiedAt),
    phoneNumber: maskPhoneNumber(user.phoneNumber),
    phoneVerified: Boolean(user.phoneVerifiedAt)
  };
}

function createEmailVerification(user: StoredUser) {
  const token = randomUUID() + randomUUID();
  const link = `${(process.env.APP_URL ?? "http://localhost:3001").replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}`;
  store.emailVerifications.unshift({
    id: randomUUID(),
    userId: user.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
    createdAt: new Date().toISOString()
  });
  store.emailVerifications = store.emailVerifications.slice(0, 200);
  console.info(JSON.stringify({ level: "info", message: "mock email verification sent", email: maskEmail(user.email) }));
  return {
    sent: true,
    expiresInSeconds: 24 * 60 * 60,
    mockToken: token,
    mockLink: link
  };
}

function createPhoneVerification(user: StoredUser, phoneNumber: string) {
  const code = String(randomInt(100_000, 1_000_000));
  user.phoneNumber = phoneNumber;
  delete user.phoneVerifiedAt;
  store.phoneVerifications.unshift({
    id: randomUUID(),
    userId: user.id,
    phoneNumber,
    codeHash: hashSecret(code),
    attempts: 0,
    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
    createdAt: new Date().toISOString()
  });
  store.phoneVerifications = store.phoneVerifications.slice(0, 200);
  return { mockCode: code };
}

function addNotification(input: Omit<Notification, "id" | "createdAt" | "read">) {
  store.notifications.unshift({ id: randomUUID(), read: false, createdAt: new Date().toISOString(), ...input });
  store.notifications = store.notifications.slice(0, 200);
}

function notFound(response: ServerResponse) {
  return json(response, { error: { code: "NOT_FOUND", message: "Resource not found", requestId: "local" } }, 404);
}

function clean(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > 0 ? normalized : null;
}

function json(response: ServerResponse, payload: unknown, status = 200) {
  response.writeHead(status);
  response.end(JSON.stringify(payload));
}

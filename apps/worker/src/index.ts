import { Worker, Queue } from "bullmq";
import { Redis } from "ioredis";
import { Prisma, PrismaClient, type TrackerTarget, type ValueType } from "@trackwatch/database";
import * as cheerio from "cheerio";
import {
  buildTrackerChangedMessage,
  TrackWatchError,
  assertPublicHttpUrl,
  evaluateCondition,
  frequencyToMs,
  inferChangeType,
  notificationIdempotencyKey,
  normalizeValue,
  normalizedEventValue,
  shouldNotifyForValueType,
  valuesEquivalent,
  type NotificationChannel,
  type ExtractionStrategy
} from "@trackwatch/shared";

const prisma = new PrismaClient();
const connection = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null
});
const queue = new Queue("tracker-checks", { connection });
const notificationQueue = new Queue<NotificationJob>("notifications", { connection });

type TrackerCheckJob = {
  trackerId: string;
  reason: "created" | "manual" | "scheduled";
};

type NotificationJob = {
  type: "TRACKER_CHANGED";
  channel: NotificationChannel;
  userId: string;
  trackerId: string;
  eventId: string;
};

type TrackerForNotification = {
  id: string;
  userId: string;
  name: string;
  url: string;
  valueType: ValueType;
  target: TrackerTarget;
};

const worker = new Worker<TrackerCheckJob>(
  "tracker-checks",
  async (job) => {
    await runTrackerCheck(job.data.trackerId, job.attemptsMade + 1);
  },
  {
    connection,
    concurrency: Number(process.env.WORKER_CONCURRENCY ?? 4),
    limiter: { max: 60, duration: 60_000 }
  }
);

worker.on("completed", (job) => {
  console.info(JSON.stringify({ level: "info", message: "tracker check completed", jobId: job.id }));
});

worker.on("failed", (job, error) => {
  console.error(JSON.stringify({ level: "error", message: "tracker check failed", jobId: job?.id, error: error.message }));
});

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

async function shutdown() {
  await worker.close();
  await notificationWorker.close();
  await queue.close();
  await notificationQueue.close();
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

async function runTrackerCheck(trackerId: string, attempt: number) {
  const tracker = await prisma.tracker.findUnique({
    where: { id: trackerId },
    include: {
      target: true,
      values: { orderBy: { capturedAt: "desc" }, take: 1 }
    }
  });

  if (!tracker || tracker.status !== "ACTIVE" || !tracker.target) {
    return;
  }

  const startedAt = new Date();
  const check = await prisma.trackerCheck.create({
    data: {
      trackerId: tracker.id,
      status: "SKIPPED",
      attempt
    }
  });

  try {
    const url = await assertPublicHttpUrl(tracker.url);
    const html = await fetchPublicHtml(url);
    const rawValue = extractValue(html, {
      kind: tracker.target.kind as ExtractionStrategy["kind"],
      selector: tracker.target.selector ?? undefined,
      attribute: tracker.target.attribute ?? undefined,
      label: tracker.target.label ?? undefined
    });

    if (!rawValue) {
      throw new TrackWatchError("SELECTOR_NOT_FOUND", "The selected value could not be found", 404);
    }

    const current = normalizeValue(rawValue, tracker.valueType);
    const previousRecord = tracker.values[0];
    const previous = previousRecord
      ? normalizeValue(previousRecord.rawValue, tracker.valueType)
      : null;
    const changed = previous ? !valuesEquivalent(previous, current) : false;
    const triggered = evaluateCondition({
      operator: tracker.conditionOperator,
      previous,
      current,
      target: tracker.conditionValue
    });

    const finishedAt = new Date();
    await prisma.$transaction([
      prisma.trackerValue.create({
        data: {
          trackerId: tracker.id,
          checkId: check.id,
          rawValue: current.rawValue,
          normalizedText: current.normalizedText,
          normalizedNumber: current.normalizedNumber,
          currency: current.currency,
          booleanValue: current.booleanValue
        }
      }),
      prisma.trackerCheck.update({
        where: { id: check.id },
        data: {
          status: "SUCCESS",
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime()
        }
      }),
      prisma.tracker.update({
        where: { id: tracker.id },
        data: {
          lastCheckedAt: finishedAt,
          nextCheckAt: new Date(finishedAt.getTime() + frequencyToMs[tracker.frequency]),
          consecutiveErrors: 0,
          status: "ACTIVE"
        }
      }),
      ...(triggered
        ? [
            prisma.trackerEvent.create({
              data: {
                trackerId: tracker.id,
                type: "tracker.triggered",
                message: "Tracker condition was triggered",
                metadata: {
                  previousValue: previousRecord?.rawValue ?? null,
                  currentValue: current.rawValue
                }
              }
            })
          ]
        : [])
    ]);

    if (changed && previousRecord && previous) {
      await createTrackerChangedEvent({
        tracker: { ...tracker, target: tracker.target! },
        previousRecord,
        previous,
        current,
        rawValue
      });
    }

    await scheduleNext(tracker.id, frequencyToMs[tracker.frequency]);
  } catch (error) {
    const trackError =
      error instanceof TrackWatchError
        ? error
        : new TrackWatchError("CHECK_FAILED", error instanceof Error ? error.message : "Unknown error", 500);
    const finishedAt = new Date();
    const nextStatus = tracker.consecutiveErrors + 1 >= 5 ? "TEMPORARY_FAILURE" : "ACTIVE";

    await prisma.$transaction([
      prisma.trackerCheck.update({
        where: { id: check.id },
        data: {
          status: "FAILED",
          finishedAt,
          durationMs: finishedAt.getTime() - startedAt.getTime(),
          errorCode: trackError.code,
          errorMessage: trackError.message
        }
      }),
      prisma.tracker.update({
        where: { id: tracker.id },
        data: {
          status: nextStatus,
          consecutiveErrors: { increment: 1 },
          lastCheckedAt: finishedAt,
          nextCheckAt: new Date(finishedAt.getTime() + frequencyToMs[tracker.frequency])
        }
      }),
      prisma.trackerEvent.create({
        data: {
          trackerId: tracker.id,
          type: "tracker.error",
          message: trackError.message,
          metadata: { code: trackError.code }
        }
      })
    ]);

    await scheduleNext(tracker.id, frequencyToMs[tracker.frequency]);
  }
}

const notificationWorker = new Worker<NotificationJob>(
  "notifications",
  async (job) => {
    await sendNotification(job.data, job.attemptsMade + 1);
  },
  {
    connection,
    concurrency: Number(process.env.NOTIFICATION_WORKER_CONCURRENCY ?? 4),
    limiter: { max: 120, duration: 60_000 }
  }
);

notificationWorker.on("completed", (job) => {
  console.info(JSON.stringify({ level: "info", message: "notification job completed", jobId: job.id }));
});

notificationWorker.on("failed", (job, error) => {
  console.error(JSON.stringify({ level: "error", message: "notification job failed", jobId: job?.id, error: error.message }));
});

async function createTrackerChangedEvent(options: {
  tracker: TrackerForNotification;
  previousRecord: { rawValue: string };
  previous: ReturnType<typeof normalizeValue>;
  current: ReturnType<typeof normalizeValue>;
  rawValue: string;
}) {
  const { tracker, previousRecord, previous, current } = options;
  const changeType = inferChangeType(previous, current);
  const event = await prisma.trackerEvent.create({
    data: {
      trackerId: tracker.id,
      userId: tracker.userId,
      type: "tracker.changed",
      message: "Tracker value changed",
      url: tracker.url,
      targetName: targetLabel(tracker.target.label, tracker.valueType),
      targetType: tracker.valueType,
      previousValue: previousRecord.rawValue,
      currentValue: current.rawValue,
      normalizedPreviousValue: jsonValue(normalizedEventValue(previous)),
      normalizedCurrentValue: jsonValue(normalizedEventValue(current)),
      changeType,
      metadata: {
        changeType
      }
    }
  });

  await enqueueNotificationsForEvent({
    eventId: event.id,
    trackerId: tracker.id,
    userId: tracker.userId,
    trackerName: tracker.name,
    url: tracker.url,
    targetName: event.targetName ?? "Valeur",
    targetType: tracker.valueType,
    previousValue: previousRecord.rawValue,
    currentValue: current.rawValue,
    detectedAt: event.createdAt.toISOString(),
    changeType,
    previous,
    current
  });
}

function targetLabel(label: string | null, valueType: ValueType) {
  if (label && /^price$/i.test(label)) {
    return "Prix";
  }
  if (label && /^stock|availability$/i.test(label)) {
    return "Stock";
  }
  return label ?? (valueType === "PRICE" ? "Prix" : valueType === "AVAILABILITY" ? "Stock" : "Valeur");
}

function jsonValue(value: string | number | boolean | null) {
  return value === null ? Prisma.JsonNull : value;
}

async function enqueueNotificationsForEvent(options: {
  eventId: string;
  trackerId: string;
  userId: string;
  trackerName: string;
  url: string;
  targetName: string;
  targetType: Parameters<typeof normalizeValue>[1];
  previousValue: string;
  currentValue: string;
  detectedAt: string;
  changeType: ReturnType<typeof inferChangeType>;
  previous: ReturnType<typeof normalizeValue>;
  current: ReturnType<typeof normalizeValue>;
}) {
  const userSettings = await prisma.notificationSettings.findUnique({ where: { userId: options.userId } });
  const trackerSettings = await prisma.trackerNotificationSettings.findUnique({ where: { trackerId: options.trackerId } });
  const preferences = {
    emailEnabled: trackerSettings?.useCustomSettings && trackerSettings.emailEnabled !== null ? trackerSettings.emailEnabled : (userSettings?.emailEnabled ?? true),
    smsEnabled: trackerSettings?.useCustomSettings && trackerSettings.smsEnabled !== null ? trackerSettings.smsEnabled : (userSettings?.smsEnabled ?? false),
    notifyOn:
      trackerSettings?.useCustomSettings && trackerSettings.notifyOn
        ? (trackerSettings.notifyOn as Record<string, boolean>)
        : ((userSettings?.notifyOn as Record<string, boolean> | null) ?? {}),
    cooldownMinutes:
      trackerSettings?.useCustomSettings && trackerSettings.cooldownMinutes !== null
        ? trackerSettings.cooldownMinutes
        : (userSettings?.cooldownMinutes ?? 15)
  };

  if (!shouldNotifyForValueType(preferences, options.targetType)) {
    return;
  }

  const eventPayload = {
    id: options.eventId,
    type: "tracker.changed" as const,
    trackerId: options.trackerId,
    userId: options.userId,
    url: options.url,
    targetName: options.targetName,
    targetType: options.targetType,
    previousValue: options.previousValue,
    currentValue: options.currentValue,
    normalizedPreviousValue: normalizedEventValue(options.previous),
    normalizedCurrentValue: normalizedEventValue(options.current),
    detectedAt: options.detectedAt,
    changeType: options.changeType
  };
  const message = buildTrackerChangedMessage({
    event: eventPayload,
    trackerName: options.trackerName,
    appUrl: process.env.APP_URL ?? "http://localhost:3001",
    previous: options.previous,
    current: options.current
  });
  const channels: NotificationChannel[] = [];
  if (preferences.emailEnabled && process.env.ENABLE_EMAIL_NOTIFICATIONS !== "false") {
    channels.push("EMAIL");
  }
  if (preferences.smsEnabled && process.env.ENABLE_SMS_NOTIFICATIONS !== "false") {
    channels.push("SMS");
  }

  for (const channel of channels) {
    const idempotencyKey = notificationIdempotencyKey(options.eventId, channel);
    const notification = await prisma.notification.upsert({
      where: { idempotencyKey },
      update: {},
      create: {
        userId: options.userId,
        trackerId: options.trackerId,
        eventId: options.eventId,
        channel,
        type: "TRACKER_CHANGED",
        status: "PENDING",
        title: message.title,
        body: channel === "EMAIL" ? message.emailText : message.smsText,
        provider: channel === "EMAIL" ? (process.env.EMAIL_PROVIDER ?? "mock") : (process.env.SMS_PROVIDER ?? "mock"),
        idempotencyKey,
        nextAttemptAt: new Date()
      }
    });
    if (notification.status === "PENDING") {
      await notificationQueue.add(
        `TRACKER_CHANGED:${channel}`,
        { type: "TRACKER_CHANGED", channel, userId: options.userId, trackerId: options.trackerId, eventId: options.eventId },
        { jobId: idempotencyKey, attempts: 4, backoff: { type: "exponential", delay: 30_000 } }
      );
    }
  }
}

async function sendNotification(job: NotificationJob, attempt: number) {
  const idempotencyKey = notificationIdempotencyKey(job.eventId, job.channel);
  const notification = await prisma.notification.findUnique({ where: { idempotencyKey } });
  if (!notification || notification.status === "SENT" || notification.status === "CANCELED") {
    return;
  }

  await prisma.notification.update({
    where: { id: notification.id },
    data: { status: "PROCESSING", attempts: attempt }
  });

  try {
    const providerMessageId =
      job.channel === "EMAIL" ? await sendEmail(notification.id) : await sendSms(notification.id, job.userId);
    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: "SENT", sentAt: new Date(), providerMessageId }
    });
  } catch (error) {
    await prisma.notification.update({
      where: { id: notification.id },
      data: {
        status: attempt >= 4 ? "FAILED" : "PENDING",
        failedAt: attempt >= 4 ? new Date() : null
      }
    });
    throw error;
  }
}

async function sendEmail(notificationId: string) {
  if (process.env.MOCK_EMAIL_PROVIDER_MODE === "failure") {
    throw new Error("Mock email provider failure");
  }
  return `mock_email_${notificationId}`;
}

async function sendSms(notificationId: string, userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.phoneVerifiedAt) {
    throw new Error("SMS phone number is not verified");
  }
  if (process.env.MOCK_SMS_PROVIDER_MODE === "failure") {
    throw new Error("Mock SMS provider failure");
  }
  return `mock_sms_${notificationId}`;
}

async function scheduleNext(trackerId: string, delay: number) {
  await queue.add(
    `tracker:${trackerId}:scheduled`,
    { trackerId, reason: "scheduled" },
    {
      delay,
      jobId: `${trackerId}:scheduled:${Date.now()}`,
      attempts: 5,
      backoff: { type: "exponential", delay: 30_000 }
    }
  );
}

async function fetchPublicHtml(url: URL): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "user-agent": "TrackWatchBot/0.1 (+https://trackwatch.local/bot)",
        accept: "text/html,application/xhtml+xml"
      }
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new TrackWatchError("REDIRECT_WITHOUT_LOCATION", "Redirect did not include a location", 502);
      }
      return fetchPublicHtml(await assertPublicHttpUrl(new URL(location, url).toString()));
    }
    if (!response.ok) {
      throw new TrackWatchError("FETCH_FAILED", `The page returned HTTP ${response.status}`, 502);
    }
    const text = await response.text();
    if (Buffer.byteLength(text) > 2 * 1024 * 1024) {
      throw new TrackWatchError("RESPONSE_TOO_LARGE", "The page is larger than the allowed limit", 413);
    }
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

function extractValue(html: string, strategy: ExtractionStrategy): string | null {
  const $ = cheerio.load(html);
  if (strategy.kind === "CSS" && strategy.selector) {
    const node = $(strategy.selector).first();
    const value = strategy.attribute ? node.attr(strategy.attribute) : node.text();
    return clean(value ?? "");
  }
  const price = $("[itemprop='price'], [data-price], .price, [class*='price'], [id*='price']").first();
  return clean(price.text() || price.attr("content") || price.attr("data-price") || $("title").first().text());
}

function clean(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > 0 ? normalized : null;
}

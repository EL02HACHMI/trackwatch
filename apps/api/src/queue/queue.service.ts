import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import type { NotificationChannel, NotificationEventType } from "@trackwatch/shared";

export type TrackerCheckJob = {
  trackerId: string;
  reason: "created" | "manual" | "scheduled";
};

export type NotificationJob = {
  type: NotificationEventType;
  channel: NotificationChannel;
  userId: string;
  trackerId?: string;
  eventId: string;
};

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly connection = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null
  });

  readonly trackerChecks = new Queue<TrackerCheckJob>("tracker-checks", {
    connection: this.connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000
    }
  });

  readonly notifications = new Queue<NotificationJob>("notifications", {
    connection: this.connection,
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: 5000,
      removeOnFail: 10000
    }
  });

  async enqueueTrackerCheck(job: TrackerCheckJob, delay = 0) {
    await this.trackerChecks.add(`tracker:${job.trackerId}:${job.reason}`, job, {
      delay,
      jobId: `${job.trackerId}:${job.reason}:${Date.now()}`
    });
  }

  async enqueueNotification(job: NotificationJob, idempotencyKey: string) {
    await this.notifications.add(`${job.type}:${job.channel}`, job, {
      jobId: idempotencyKey
    });
  }

  async onModuleDestroy() {
    await this.trackerChecks.close();
    await this.notifications.close();
    await this.connection.quit();
  }
}

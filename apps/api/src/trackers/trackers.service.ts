import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import {
  assertPublicHttpUrl,
  createTrackerSchema,
  frequencyToMs,
  normalizeTrackerUrl,
  type CreateTrackerInput
} from "@trackwatch/shared";
import { createHash } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service.js";
import { QueueService } from "../queue/queue.service.js";

@Injectable()
export class TrackersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService
  ) {}

  async list(userId: string) {
    return this.prisma.tracker.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        target: true,
        values: { orderBy: { capturedAt: "desc" }, take: 1 }
      },
      take: 100
    });
  }

  async get(userId: string, id: string) {
    const tracker = await this.prisma.tracker.findFirst({
      where: { id, userId },
      include: {
        target: true,
        checks: { orderBy: { startedAt: "desc" }, take: 20 },
        values: { orderBy: { capturedAt: "asc" }, take: 200 },
        notifications: { orderBy: { createdAt: "desc" }, take: 20 }
      }
    });
    if (!tracker) {
      throw new NotFoundException("Tracker not found");
    }
    return tracker;
  }

  async create(userId: string, rawInput: CreateTrackerInput) {
    const input = createTrackerSchema.parse(rawInput);
    await assertPublicHttpUrl(input.url);
    const normalizedUrl = normalizeTrackerUrl(input.url);
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      include: { plan: true }
    });

    const plan = subscription?.plan ?? (await this.prisma.plan.findUniqueOrThrow({ where: { code: "FREE" } }));
    const count = await this.prisma.tracker.count({ where: { userId } });
    if (count >= plan.trackerLimit) {
      throw new ForbiddenException("Tracker quota exceeded for current plan");
    }

    if (frequencyToMs[input.frequency] < frequencyToMs[plan.minFrequency]) {
      throw new ForbiddenException("Frequency is not allowed for current plan");
    }

    const duplicateFingerprint = fingerprint(`${userId}:${normalizedUrl}:${JSON.stringify(input.extractionStrategy)}`);

    try {
      const tracker = await this.prisma.tracker.create({
        data: {
          userId,
          name: input.name,
          url: input.url,
          normalizedUrl,
          valueType: input.valueType,
          conditionOperator: input.conditionOperator,
          conditionValue: input.conditionValue ?? null,
          frequency: input.frequency,
          duplicateFingerprint,
          nextCheckAt: new Date(),
          target: {
            create: {
              kind: input.extractionStrategy.kind,
              selector: input.extractionStrategy.selector ?? null,
              attribute: input.extractionStrategy.attribute ?? null,
              label: input.extractionStrategy.label ?? null
            }
          },
          events: {
            create: {
              type: "tracker.created",
              message: "Tracker created"
            }
          }
        },
        include: { target: true }
      });
      await this.queue.enqueueTrackerCheck({ trackerId: tracker.id, reason: "created" });
      return tracker;
    } catch (error) {
      if (isUniqueConstraint(error)) {
        throw new ConflictException("This tracker already exists");
      }
      throw error;
    }
  }

  async checkNow(userId: string, id: string) {
    await this.get(userId, id);
    await this.queue.enqueueTrackerCheck({ trackerId: id, reason: "manual" });
    return { queued: true };
  }

  async updateStatus(userId: string, id: string, status: "ACTIVE" | "PAUSED") {
    await this.get(userId, id);
    return this.prisma.tracker.update({
      where: { id },
      data: { status }
    });
  }

  async delete(userId: string, id: string) {
    await this.get(userId, id);
    await this.prisma.tracker.delete({ where: { id } });
    return { deleted: true };
  }
}

function fingerprint(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function isUniqueConstraint(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

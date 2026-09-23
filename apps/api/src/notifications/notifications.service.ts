import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { ValueType } from "@trackwatch/shared";
import { PrismaService } from "../prisma/prisma.service.js";

type NotificationSettingsInput = {
  emailEnabled?: boolean;
  smsEnabled?: boolean;
  notifyOn?: Partial<Record<ValueType, boolean>>;
  cooldownMinutes?: number;
  dailySmsLimit?: number;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listNotifications(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 100
    });
  }

  async markRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) {
      throw new NotFoundException("Notification not found");
    }
    return notification;
  }

  async events(userId: string) {
    const events = await this.prisma.trackerEvent.findMany({
      where: { userId, type: "tracker.changed" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        tracker: { select: { name: true } },
        notifications: { orderBy: { createdAt: "desc" } }
      }
    });
    return events.map((event) => eventResponse(event));
  }

  async event(userId: string, id: string) {
    const event = await this.prisma.trackerEvent.findFirst({
      where: { id, userId },
      include: {
        tracker: { select: { name: true } },
        notifications: { orderBy: { createdAt: "desc" } }
      }
    });
    if (!event) {
      throw new NotFoundException("Notification event not found");
    }
    return eventResponse(event);
  }

  async globalSettings(userId: string) {
    return this.prisma.notificationSettings.upsert({
      where: { userId },
      update: {},
      create: { userId, notifyOn: defaultNotifyOn() }
    });
  }

  async updateGlobalSettings(userId: string, input: NotificationSettingsInput) {
    const current = await this.globalSettings(userId);
    return this.prisma.notificationSettings.update({
      where: { userId },
      data: {
        emailEnabled: input.emailEnabled ?? current.emailEnabled,
        smsEnabled: input.smsEnabled ?? current.smsEnabled,
        notifyOn: { ...(current.notifyOn as Record<string, boolean>), ...(input.notifyOn ?? {}) },
        cooldownMinutes: input.cooldownMinutes ?? current.cooldownMinutes,
        dailySmsLimit: input.dailySmsLimit ?? current.dailySmsLimit
      }
    });
  }

  async trackerSettings(userId: string, trackerId: string) {
    await this.assertTrackerOwner(userId, trackerId);
    const global = await this.globalSettings(userId);
    const custom = await this.prisma.trackerNotificationSettings.findUnique({ where: { trackerId } });
    const effective = {
      trackerId,
      useCustomSettings: Boolean(custom?.useCustomSettings),
      emailEnabled: custom?.useCustomSettings && custom.emailEnabled !== null ? custom.emailEnabled : global.emailEnabled,
      smsEnabled: custom?.useCustomSettings && custom.smsEnabled !== null ? custom.smsEnabled : global.smsEnabled,
      notifyOn: custom?.useCustomSettings && custom.notifyOn ? custom.notifyOn : global.notifyOn,
      cooldownMinutes: custom?.useCustomSettings && custom.cooldownMinutes !== null ? custom.cooldownMinutes : global.cooldownMinutes,
      dailySmsLimit: global.dailySmsLimit,
      global
    };
    return effective;
  }

  async updateTrackerSettings(userId: string, trackerId: string, input: NotificationSettingsInput & { useCustomSettings?: boolean }) {
    await this.assertTrackerOwner(userId, trackerId);
    const updateData: Record<string, unknown> = { useCustomSettings: input.useCustomSettings ?? true };
    if (input.emailEnabled !== undefined) {
      updateData.emailEnabled = input.emailEnabled;
    }
    if (input.smsEnabled !== undefined) {
      updateData.smsEnabled = input.smsEnabled;
    }
    if (input.notifyOn !== undefined) {
      updateData.notifyOn = input.notifyOn;
    }
    if (input.cooldownMinutes !== undefined) {
      updateData.cooldownMinutes = input.cooldownMinutes;
    }
    const createData: Record<string, unknown> = {
      trackerId,
      useCustomSettings: input.useCustomSettings ?? true,
      notifyOn: input.notifyOn ?? defaultNotifyOn()
    };
    if (input.emailEnabled !== undefined) {
      createData.emailEnabled = input.emailEnabled;
    }
    if (input.smsEnabled !== undefined) {
      createData.smsEnabled = input.smsEnabled;
    }
    if (input.cooldownMinutes !== undefined) {
      createData.cooldownMinutes = input.cooldownMinutes;
    }
    await this.prisma.trackerNotificationSettings.upsert({
      where: { trackerId },
      update: updateData,
      create: createData as never
    });
    return this.trackerSettings(userId, trackerId);
  }

  private async assertTrackerOwner(userId: string, trackerId: string) {
    const tracker = await this.prisma.tracker.findFirst({ where: { id: trackerId, userId }, select: { id: true } });
    if (!tracker) {
      throw new ForbiddenException("Tracker not found");
    }
  }
}

function defaultNotifyOn() {
  return { PRICE: true, AVAILABILITY: true, TEXT: true, NUMBER: true, RATING: true, DATE: true };
}

function eventResponse(event: any) {
  return {
    id: event.id,
    trackerId: event.trackerId,
    trackerName: event.tracker?.name ?? "Suivi supprimé",
    url: event.url,
    targetName: event.targetName,
    targetType: event.targetType,
    previousValue: event.previousValue,
    currentValue: event.currentValue,
    detectedAt: event.createdAt,
    changeType: event.changeType,
    jobs: event.notifications.map((notification: any) => ({
      id: notification.id,
      eventId: notification.eventId,
      trackerId: notification.trackerId,
      channel: notification.channel,
      status: notification.status,
      title: notification.title,
      attempts: notification.attempts,
      provider: notification.provider,
      sentAt: notification.sentAt,
      failedAt: notification.failedAt,
      createdAt: notification.createdAt
    }))
  };
}

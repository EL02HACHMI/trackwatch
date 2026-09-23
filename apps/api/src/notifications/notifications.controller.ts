import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ZodPipe } from "../common/zod.pipe.js";
import { NotificationsService } from "./notifications.service.js";

const notifyOnSchema = z.record(z.boolean()).optional();
const settingsSchema = z.object({
  emailEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  notifyOn: notifyOnSchema,
  cooldownMinutes: z.number().int().min(0).max(1440).optional(),
  dailySmsLimit: z.number().int().min(0).max(500).optional(),
  useCustomSettings: z.boolean().optional()
});

@Controller()
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get("notifications")
  listNotifications(@CurrentUser() user: AuthUser) {
    return this.notifications.listNotifications(user.id);
  }

  @Post("notifications/:id/read")
  markRead(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.notifications.markRead(user.id, id);
  }

  @Get("notification-events")
  events(@CurrentUser() user: AuthUser) {
    return this.notifications.events(user.id);
  }

  @Get("notification-events/:id")
  event(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.notifications.event(user.id, id);
  }

  @Get("notification-settings")
  settings(@CurrentUser() user: AuthUser) {
    return this.notifications.globalSettings(user.id);
  }

  @Patch("notification-settings")
  updateSettings(@CurrentUser() user: AuthUser, @Body(new ZodPipe(settingsSchema)) body: unknown) {
    return this.notifications.updateGlobalSettings(user.id, body as never);
  }

  @Get("trackers/:id/notification-settings")
  trackerSettings(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.notifications.trackerSettings(user.id, id);
  }

  @Patch("trackers/:id/notification-settings")
  updateTrackerSettings(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body(new ZodPipe(settingsSchema)) body: unknown) {
    return this.notifications.updateTrackerSettings(user.id, id, body as never);
  }
}

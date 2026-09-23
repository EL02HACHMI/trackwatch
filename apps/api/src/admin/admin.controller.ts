import { Controller, ForbiddenException, Get, UseGuards } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { QueueService } from "../queue/queue.service.js";
import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/auth.service.js";

@Controller("admin")
@UseGuards(AuthGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService
  ) {}

  @Get("notifications")
  async notifications(@CurrentUser() user: AuthUser) {
    assertAdmin(user);
    const [totalEmails, totalSms, failed, pending, providerErrors, queueCounts, usage, recentFailures] = await Promise.all([
      this.prisma.notification.count({ where: { channel: "EMAIL", status: "SENT" } }),
      this.prisma.notification.count({ where: { channel: "SMS", status: "SENT" } }),
      this.prisma.notification.count({ where: { status: "FAILED" } }),
      this.prisma.notification.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } }),
      this.prisma.notification.count({ where: { status: "FAILED", provider: { not: null } } }),
      this.queue.notifications.getJobCounts("waiting", "active", "delayed", "failed", "completed"),
      this.prisma.notificationUsage.findMany({ orderBy: { month: "desc" }, take: 12 }),
      this.prisma.notification.findMany({
        where: { status: "FAILED" },
        orderBy: { failedAt: "desc" },
        take: 20,
        select: {
          id: true,
          channel: true,
          provider: true,
          attempts: true,
          failedAt: true,
          type: true,
          userId: true,
          trackerId: true
        }
      })
    ]);

    return {
      totals: {
        emails: totalEmails,
        sms: totalSms,
        failed,
        pending,
        providerErrors
      },
      queue: queueCounts,
      usage,
      recentFailures
    };
  }
}

function assertAdmin(user: AuthUser) {
  if (user.role !== "ADMIN") {
    throw new ForbiddenException("Admin access required");
  }
}

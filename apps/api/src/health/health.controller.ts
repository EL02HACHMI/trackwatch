import { Controller, Get, Header } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { QueueService } from "../queue/queue.service.js";

@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService
  ) {}

  @Get("health")
  health() {
    return { status: "ok", service: "api" };
  }

  @Get("ready")
  ready() {
    return { status: "ready" };
  }

  @Get("metrics")
  @Header("content-type", "text/plain; version=0.0.4; charset=utf-8")
  async metrics() {
    const [sent, failed, smsSent, emailSent, providerErrors, waiting, delayed, active, failedQueue] = await Promise.all([
      this.prisma.notification.count({ where: { status: "SENT" } }),
      this.prisma.notification.count({ where: { status: "FAILED" } }),
      this.prisma.notification.count({ where: { status: "SENT", channel: "SMS" } }),
      this.prisma.notification.count({ where: { status: "SENT", channel: "EMAIL" } }),
      this.prisma.notification.count({ where: { status: "FAILED", provider: { not: null } } }),
      this.queue.notifications.getWaitingCount(),
      this.queue.notifications.getDelayedCount(),
      this.queue.notifications.getActiveCount(),
      this.queue.notifications.getFailedCount()
    ]);
    const queueSize = waiting + delayed + active;
    return [
      "# HELP trackwatch_api_up Whether the API is responding.",
      "# TYPE trackwatch_api_up gauge",
      "trackwatch_api_up 1",
      "# HELP notifications_sent_total Notifications marked sent.",
      "# TYPE notifications_sent_total counter",
      `notifications_sent_total ${sent}`,
      "# HELP notifications_failed_total Notifications marked failed.",
      "# TYPE notifications_failed_total counter",
      `notifications_failed_total ${failed}`,
      "# HELP sms_sent_total SMS notifications marked sent.",
      "# TYPE sms_sent_total counter",
      `sms_sent_total ${smsSent}`,
      "# HELP email_sent_total Email notifications marked sent.",
      "# TYPE email_sent_total counter",
      `email_sent_total ${emailSent}`,
      "# HELP notification_queue_size Notification jobs waiting, delayed or active.",
      "# TYPE notification_queue_size gauge",
      `notification_queue_size ${queueSize}`,
      "# HELP provider_errors_total Failed notifications with provider set.",
      "# TYPE provider_errors_total counter",
      `provider_errors_total ${providerErrors}`,
      "# HELP notification_queue_failed_total Failed BullMQ notification jobs.",
      "# TYPE notification_queue_failed_total gauge",
      `notification_queue_failed_total ${failedQueue}`,
      ""
    ].join("\n");
  }
}

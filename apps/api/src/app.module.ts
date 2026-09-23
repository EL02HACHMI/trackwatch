import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { AnalysisModule } from "./analysis/analysis.module.js";
import { AdminModule } from "./admin/admin.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { BillingModule } from "./billing/billing.module.js";
import { HealthModule } from "./health/health.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { ProfileModule } from "./profile/profile.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { QueueModule } from "./queue/queue.module.js";
import { TrackersModule } from "./trackers/trackers.module.js";

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    QueueModule,
    AdminModule,
    AuthModule,
    BillingModule,
    ProfileModule,
    NotificationsModule,
    AnalysisModule,
    TrackersModule,
    HealthModule
  ]
})
export class AppModule {}

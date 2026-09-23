import { Module } from "@nestjs/common";
import { BillingController } from "./billing.controller.js";
import { BillingService } from "./billing.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [BillingService],
  controllers: [BillingController]
})
export class BillingModule {}

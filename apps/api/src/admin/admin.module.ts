import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { QueueModule } from "../queue/queue.module.js";

@Module({
  imports: [AuthModule, PrismaModule, QueueModule],
  controllers: [AdminController]
})
export class AdminModule {}

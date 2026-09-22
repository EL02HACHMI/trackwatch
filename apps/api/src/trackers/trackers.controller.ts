import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { createTrackerSchema } from "@trackwatch/shared";
import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ZodPipe } from "../common/zod.pipe.js";
import { TrackersService } from "./trackers.service.js";

const statusSchema = z.object({ status: z.enum(["ACTIVE", "PAUSED"]) });

@Controller("trackers")
@UseGuards(AuthGuard)
export class TrackersController {
  constructor(private readonly trackers: TrackersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.trackers.list(user.id);
  }

  @Get(":id")
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.trackers.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(createTrackerSchema)) body: unknown) {
    return this.trackers.create(user.id, body as never);
  }

  @Post(":id/check")
  checkNow(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.trackers.checkNow(user.id, id);
  }

  @Patch(":id/status")
  updateStatus(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body(new ZodPipe(statusSchema)) body: { status: "ACTIVE" | "PAUSED" }) {
    return this.trackers.updateStatus(user.id, id, body.status);
  }

  @Delete(":id")
  delete(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.trackers.delete(user.id, id);
  }
}

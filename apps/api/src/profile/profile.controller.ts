import { Body, Controller, Delete, Get, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ZodPipe } from "../common/zod.pipe.js";
import { ProfileService } from "./profile.service.js";

const requestPhoneSchema = z.object({ phoneNumber: z.string().trim().min(8).max(20) });
const verifyPhoneSchema = z.object({
  phoneNumber: z.string().trim().min(8).max(20),
  code: z.string().trim().regex(/^\d{6}$/)
});

@Controller()
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get("profile")
  get(@CurrentUser() user: AuthUser) {
    return this.profile.get(user.id);
  }

  @Post("profile/phone/request-otp")
  requestPhoneOtp(@CurrentUser() user: AuthUser, @Body(new ZodPipe(requestPhoneSchema)) body: { phoneNumber: string }) {
    return this.profile.requestPhoneOtp(user.id, body.phoneNumber);
  }

  @Post("profile/phone/verify-otp")
  verifyPhoneOtp(@CurrentUser() user: AuthUser, @Body(new ZodPipe(verifyPhoneSchema)) body: { phoneNumber: string; code: string }) {
    return this.profile.verifyPhoneOtp(user.id, body.phoneNumber, body.code);
  }

  @Delete("account")
  deleteAccount(@CurrentUser() user: AuthUser) {
    return this.profile.deleteAccount(user.id);
  }
}

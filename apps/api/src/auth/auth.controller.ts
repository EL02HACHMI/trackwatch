import { Body, Controller, Get, Post, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { AuthService, type AuthUser } from "./auth.service.js";
import { AuthGuard } from "./auth.guard.js";
import { CurrentUser } from "./current-user.decorator.js";
import { forgotPasswordSchema, loginSchema, registerSchema, resendEmailVerificationSchema, verifyEmailSchema } from "./auth.schemas.js";
import { ZodPipe } from "../common/zod.pipe.js";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  async register(@Body(new ZodPipe(registerSchema)) body: unknown, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.register(body as never);
    setAuthCookie(response, result.accessToken);
    return result;
  }

  @Post("login")
  async login(@Body(new ZodPipe(loginSchema)) body: unknown, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body as never);
    setAuthCookie(response, result.accessToken);
    return result;
  }

  @Post("logout")
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie("accessToken");
    return { ok: true };
  }

  @Post("forgot-password")
  forgotPassword(@Body(new ZodPipe(forgotPasswordSchema)) body: { email: string }) {
    return this.auth.createPasswordReset(body.email);
  }

  @Post("verify-email")
  verifyEmail(@Body(new ZodPipe(verifyEmailSchema)) body: { token: string }) {
    return this.auth.verifyEmail(body.token);
  }

  @Post("resend-email-verification")
  @UseGuards(AuthGuard)
  resendEmailVerification(@CurrentUser() user: AuthUser, @Body(new ZodPipe(resendEmailVerificationSchema)) body: { email?: string }) {
    return this.auth.resendEmailVerification(user, body.email);
  }

  @Get("me")
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: unknown) {
    return { user };
  }
}

function setAuthCookie(response: Response, token: string) {
  response.cookie("accessToken", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

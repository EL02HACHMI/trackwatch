import { Body, Controller, Get, Headers, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { AuthGuard } from "../auth/auth.guard.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/auth.service.js";
import { ZodPipe } from "../common/zod.pipe.js";
import { BillingService } from "./billing.service.js";

const checkoutSchema = z.object({ plan: z.enum(["PRO", "BUSINESS"]) });

@Controller("billing")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get("plans")
  @UseGuards(AuthGuard)
  plans(@CurrentUser() user: AuthUser) {
    return this.billing.plans(user.id);
  }

  @Post("checkout")
  @UseGuards(AuthGuard)
  checkout(@CurrentUser() user: AuthUser, @Body(new ZodPipe(checkoutSchema)) body: { plan: "PRO" | "BUSINESS" }) {
    return this.billing.createCheckout(user.id, body.plan);
  }

  @Post("portal")
  @UseGuards(AuthGuard)
  portal(@CurrentUser() user: AuthUser) {
    return this.billing.createPortal(user.id);
  }

  @Post("webhook")
  webhook(@Req() request: Request & { rawBody?: Buffer }, @Headers("stripe-signature") signature?: string) {
    return this.billing.handleWebhook(request.rawBody ?? Buffer.from(JSON.stringify(request.body ?? {})), signature);
  }
}

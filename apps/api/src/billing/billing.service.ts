import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import Stripe from "stripe";
import { PrismaService } from "../prisma/prisma.service.js";
import type { PlanCode } from "@trackwatch/database";

@Injectable()
export class BillingService {
  private readonly stripe = process.env.STRIPE_SECRET_KEY
    ? new Stripe(process.env.STRIPE_SECRET_KEY)
    : null;

  constructor(private readonly prisma: PrismaService) {}

  async plans(userId: string) {
    const [plans, subscription] = await Promise.all([
      this.prisma.plan.findMany({ orderBy: { monthlyPriceCents: "asc" } }),
      this.prisma.subscription.findUnique({ where: { userId }, include: { plan: true } })
    ]);
    return {
      currentPlan: subscription?.plan.code ?? "FREE",
      subscriptionStatus: subscription?.status ?? "ACTIVE",
      plans: plans.map((plan) => ({
        code: plan.code,
        name: plan.name,
        trackerLimit: plan.trackerLimit,
        minFrequency: plan.minFrequency,
        historyDays: plan.historyDays,
        monthlyPriceCents: plan.monthlyPriceCents,
        checkoutEnabled: Boolean(plan.stripePriceId && this.stripe)
      }))
    };
  }

  async createCheckout(userId: string, code: Exclude<PlanCode, "FREE">) {
    if (!this.stripe) {
      throw new BadRequestException("Stripe is not configured");
    }
    const [user, plan] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, include: { subscription: true } }),
      this.prisma.plan.findUnique({ where: { code } })
    ]);
    if (!user || !plan?.stripePriceId) {
      throw new NotFoundException("Plan not available");
    }
    const customerId = user.subscription?.stripeCustomerId ?? (await this.createCustomer(user.email, user.name ?? undefined));
    if (user.subscription && !user.subscription.stripeCustomerId) {
      await this.prisma.subscription.update({ where: { userId }, data: { stripeCustomerId: customerId } });
    }
    const appUrl = (process.env.APP_URL ?? "http://localhost:3001").replace(/\/$/, "");
    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: plan.stripePriceId, quantity: 1 }],
      success_url: `${appUrl}/dashboard/billing?success=1`,
      cancel_url: `${appUrl}/dashboard/billing?canceled=1`,
      metadata: { userId, planCode: code }
    });
    return { url: session.url };
  }

  async createPortal(userId: string) {
    if (!this.stripe) {
      throw new BadRequestException("Stripe is not configured");
    }
    const subscription = await this.prisma.subscription.findUnique({ where: { userId } });
    if (!subscription?.stripeCustomerId) {
      throw new BadRequestException("No Stripe customer for this account");
    }
    const appUrl = (process.env.APP_URL ?? "http://localhost:3001").replace(/\/$/, "");
    const session = await this.stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${appUrl}/dashboard/billing`
    });
    return { url: session.url };
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.stripe || !process.env.STRIPE_WEBHOOK_SECRET || !signature) {
      throw new BadRequestException("Stripe webhook is not configured");
    }
    const event = this.stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const userId = session.metadata?.userId;
      const planCode = session.metadata?.planCode as PlanCode | undefined;
      if (userId && planCode && session.subscription && session.customer) {
        const plan = await this.prisma.plan.findUnique({ where: { code: planCode } });
        if (plan) {
          await this.prisma.subscription.upsert({
            where: { userId },
            update: {
              planId: plan.id,
              status: "ACTIVE",
              stripeCustomerId: String(session.customer),
              stripeSubscriptionId: String(session.subscription)
            },
            create: {
              userId,
              planId: plan.id,
              status: "ACTIVE",
              stripeCustomerId: String(session.customer),
              stripeSubscriptionId: String(session.subscription)
            }
          });
        }
      }
    }
    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      await this.prisma.subscription.updateMany({
        where: { stripeSubscriptionId: subscription.id },
        data: { status: "CANCELED" }
      });
    }
    return { received: true };
  }

  private async createCustomer(email: string, name?: string) {
    const customer = await this.stripe!.customers.create({
      email,
      ...(name ? { name } : {})
    });
    return customer.id;
  }
}

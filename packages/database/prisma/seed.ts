import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  const free = await prisma.plan.upsert({
    where: { code: "FREE" },
    update: {},
    create: {
      code: "FREE",
      name: "Free",
      trackerLimit: 5,
      minFrequency: "ONE_DAY",
      historyDays: 7
    }
  });

  await prisma.plan.upsert({
    where: { code: "PRO" },
    update: {},
    create: {
      code: "PRO",
      name: "Pro",
      trackerLimit: 100,
      minFrequency: "FIFTEEN_MINUTES",
      historyDays: 365,
      monthlyPriceCents: 1900,
      stripePriceId: process.env.STRIPE_PRO_PRICE_ID || null
    }
  });

  await prisma.plan.upsert({
    where: { code: "BUSINESS" },
    update: {},
    create: {
      code: "BUSINESS",
      name: "Business",
      trackerLimit: 500,
      minFrequency: "FIFTEEN_MINUTES",
      historyDays: null,
      monthlyPriceCents: 9900,
      stripePriceId: process.env.STRIPE_BUSINESS_PRICE_ID || null
    }
  });

  const demo = await prisma.user.upsert({
    where: { email: "demo@trackwatch.local" },
    update: {},
    create: {
      email: "demo@trackwatch.local",
      name: "Demo User",
      emailVerifiedAt: new Date(),
      passwordHash: await argon2.hash("TrackWatchDemo123!")
    }
  });

  await prisma.subscription.upsert({
    where: { userId: demo.id },
    update: {},
    create: {
      userId: demo.id,
      planId: free.id,
      status: "ACTIVE"
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

import { randomBytes, createHash, createCipheriv } from "node:crypto";
import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import argon2 from "argon2";
import { PrismaService } from "../prisma/prisma.service.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

export type AuthUser = {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService
  ) {}

  async register(input: RegisterInput) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) {
      throw new ConflictException("Email already registered");
    }

    const freePlan = await this.prisma.plan.upsert({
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

    const user = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        name: input.name ?? null,
        passwordHash: await argon2.hash(input.password),
        ...(input.phoneNumber
          ? {
              phoneNumberEncrypted: encryptServerValue(input.phoneNumber),
              phoneLast4: input.phoneNumber.replace(/\D/g, "").slice(-4)
            }
          : {}),
        notificationSettings: {
          create: {
            notifyOn: {
              PRICE: true,
              AVAILABILITY: true,
              TEXT: true,
              NUMBER: true,
              RATING: true,
              DATE: true
            }
          }
        },
        subscription: {
          create: {
            planId: freePlan.id,
            status: "ACTIVE"
          }
        },
        auditLogs: {
          create: {
            action: "user.registered"
          }
        }
      },
      select: { id: true, email: true, role: true }
    });

    const verification = await this.createEmailVerification(user.id, user.email);
    const issued = await this.issueToken(user);
    return { ...issued, emailVerification: verification };
  }

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
      throw new UnauthorizedException("Invalid credentials");
    }

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "user.login"
      }
    });

    return this.issueToken({ id: user.id, email: user.email, role: user.role });
  }

  async findUserFromToken(token: string): Promise<AuthUser> {
    const payload = await this.jwt.verifyAsync<AuthUser>(token);
    const user = await this.prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, email: true, role: true }
    });
    if (!user) {
      throw new UnauthorizedException("Invalid token");
    }
    return user;
  }

  async createPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return { ok: true };
    }
    const token = randomBytes(32).toString("base64url");
    await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      }
    });
    return { ok: true, mockToken: process.env.NODE_ENV === "production" ? undefined : token };
  }

  async createEmailVerification(userId: string, email: string) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.prisma.emailVerification.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt
      }
    });
    const link = `${(process.env.APP_URL ?? "http://localhost:3001").replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}`;
    await this.sendVerificationEmail(email, link);
    return {
      sent: true,
      expiresAt,
      mockToken: process.env.NODE_ENV === "production" ? undefined : token,
      mockLink: process.env.NODE_ENV === "production" ? undefined : link
    };
  }

  async resendEmailVerification(user: AuthUser, email?: string) {
    const account = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, emailVerifiedAt: true }
    });
    if (!account) {
      throw new NotFoundException("Account not found");
    }
    if (account.emailVerifiedAt) {
      return { sent: false, alreadyVerified: true };
    }
    if (email && email.toLowerCase() !== account.email.toLowerCase()) {
      throw new UnauthorizedException("Email does not match this account");
    }
    return this.createEmailVerification(account.id, account.email);
  }

  async verifyEmail(token: string) {
    const verification = await this.prisma.emailVerification.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true }
    });
    if (!verification || verification.usedAt || verification.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException("Invalid or expired verification link");
    }
    await this.prisma.$transaction([
      this.prisma.emailVerification.update({
        where: { id: verification.id },
        data: { usedAt: new Date() }
      }),
      this.prisma.user.update({
        where: { id: verification.userId },
        data: { emailVerifiedAt: new Date() }
      }),
      this.prisma.auditLog.create({
        data: {
          userId: verification.userId,
          action: "user.email_verified"
        }
      })
    ]);
    return { ok: true };
  }

  private async issueToken(user: AuthUser) {
    return {
      accessToken: await this.jwt.signAsync(user),
      user
    };
  }

  private async sendVerificationEmail(email: string, link: string) {
    if (process.env.EMAIL_PROVIDER === "resend" && process.env.RESEND_API_KEY) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM ?? "TrackWatch <no-reply@trackwatch.local>",
          to: email,
          subject: "Vérifiez votre email TrackWatch",
          text: `Bonjour,\n\nConfirmez votre adresse email : ${link}\n\nTrackWatch`
        })
      });
      return;
    }
    console.info(JSON.stringify({ level: "info", message: "mock email verification sent", email: maskEmail(email) }));
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function encryptServerValue(value: string) {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

function encryptionKey() {
  const raw = process.env.ENCRYPTION_KEY ?? "development-only-encryption-key-change-me";
  return createHash("sha256").update(raw).digest();
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name?.slice(0, 2) ?? ""}***@${domain ?? "unknown"}`;
}

import { randomBytes, createHash } from "node:crypto";
import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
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

    return this.issueToken(user);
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

  private async issueToken(user: AuthUser) {
    return {
      accessToken: await this.jwt.signAsync(user),
      user
    };
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

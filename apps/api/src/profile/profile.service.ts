import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { createCipheriv, createHash, randomBytes, randomInt } from "node:crypto";
import { isValidE164PhoneNumber, maskPhoneNumber } from "@trackwatch/shared";
import { PrismaService } from "../prisma/prisma.service.js";

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { subscription: { include: { plan: true } } } });
    if (!user) {
      throw new NotFoundException("Account not found");
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      plan: user.subscription?.plan.code ?? "FREE",
      emailVerified: Boolean(user.emailVerifiedAt),
      emailVerifiedAt: user.emailVerifiedAt,
      phoneNumber: user.phoneLast4 ? maskPhoneNumber(`+000000${user.phoneLast4}`) : null,
      phoneVerified: Boolean(user.phoneVerifiedAt),
      phoneVerifiedAt: user.phoneVerifiedAt
    };
  }

  async requestPhoneOtp(userId: string, phoneNumber: string) {
    if (!isValidE164PhoneNumber(phoneNumber)) {
      throw new BadRequestException("Use an international phone number like +33612345678.");
    }
    const recent = await this.prisma.phoneVerification.findFirst({
      where: { userId, usedAt: null, createdAt: { gt: new Date(Date.now() - 60_000) } }
    });
    if (recent) {
      throw new HttpException("Wait before requesting another code.", HttpStatus.TOO_MANY_REQUESTS);
    }
    const code = String(randomInt(100_000, 1_000_000));
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          phoneNumberEncrypted: encryptServerValue(phoneNumber),
          phoneLast4: phoneNumber.replace(/\D/g, "").slice(-4),
          phoneVerifiedAt: null
        }
      }),
      this.prisma.phoneVerification.create({
        data: {
          userId,
          phoneLast4: phoneNumber.replace(/\D/g, "").slice(-4),
          codeHash: hashSecret(code),
          expiresAt: new Date(Date.now() + 5 * 60_000)
        }
      })
    ]);
    return {
      ok: true,
      phoneNumber: maskPhoneNumber(phoneNumber),
      expiresInSeconds: 300,
      mockCode: process.env.NODE_ENV === "production" ? undefined : code
    };
  }

  async verifyPhoneOtp(userId: string, phoneNumber: string, code: string) {
    const verification = await this.prisma.phoneVerification.findFirst({
      where: { userId, phoneLast4: phoneNumber.replace(/\D/g, "").slice(-4), usedAt: null },
      orderBy: { createdAt: "desc" }
    });
    if (!verification) {
      throw new NotFoundException("Request a new code.");
    }
    if (verification.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException("This code has expired.");
    }
    if (verification.attempts >= 5) {
      throw new HttpException("Request a new code.", HttpStatus.TOO_MANY_REQUESTS);
    }
    await this.prisma.phoneVerification.update({
      where: { id: verification.id },
      data: { attempts: { increment: 1 } }
    });
    if (verification.codeHash !== hashSecret(code)) {
      throw new UnauthorizedException("This code is incorrect.");
    }
    await this.prisma.$transaction([
      this.prisma.phoneVerification.update({ where: { id: verification.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: userId }, data: { phoneVerifiedAt: new Date() } }),
      this.prisma.auditLog.create({ data: { userId, action: "user.phone_verified" } })
    ]);
    return { ok: true, phoneNumber: maskPhoneNumber(phoneNumber), phoneVerified: true };
  }

  async deleteAccount(userId: string) {
    await this.prisma.user.delete({ where: { id: userId } });
    return { deleted: true };
  }
}

function hashSecret(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function encryptServerValue(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

function encryptionKey() {
  const raw = process.env.ENCRYPTION_KEY ?? "development-only-encryption-key-change-me";
  return createHash("sha256").update(raw).digest();
}

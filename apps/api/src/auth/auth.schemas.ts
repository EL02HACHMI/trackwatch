import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email().max(320),
  name: z.string().trim().min(1).max(120).optional(),
  password: z.string().min(12).max(200)
});

export const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(200)
});

export const forgotPasswordSchema = z.object({
  email: z.string().email().max(320)
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(300),
  password: z.string().min(12).max(200)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

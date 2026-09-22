import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { AuthService, type AuthUser } from "./auth.service.js";

export type AuthenticatedRequest = Request & {
  user: AuthUser;
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : request.cookies?.accessToken;
    if (!token) {
      throw new UnauthorizedException("Authentication required");
    }
    request.user = await this.authService.findUserFromToken(token);
    return true;
  }
}

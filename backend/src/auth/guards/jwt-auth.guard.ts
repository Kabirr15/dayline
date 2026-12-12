import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { BrowserSessionsService } from '../browser-sessions.service';
import type { Request } from 'express';
import { UsersService } from '../../users/users.service';
import type { User } from '../../users/user.entity';

type AuthRequest = Request & { user?: User };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly sessions: BrowserSessionsService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const id = request.headers.authorization
      ? await this.bearerUserId(request.headers.authorization)
      : await this.browserUserId(request);
    if (!id) throw new UnauthorizedException();
    const user = await this.users.findById(id);
    if (!user) throw new UnauthorizedException();
    request.user = user;
    return true;
  }

  private async browserUserId(request: Request) {
    const token = this.sessions.read(request);
    if (!token) return;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      this.sessions.assertBrowserWrite(request);
    }
    return this.sessions.findUserId(token);
  }

  private async bearerUserId(authorization: string) {
    const token = /^Bearer ([^\s]+)$/i.exec(authorization)?.[1];
    if (!token) throw new UnauthorizedException();
    let id: unknown;
    try {
      id = (await this.jwt.verifyAsync<{ sub?: unknown }>(token)).sub;
    } catch {
      throw new UnauthorizedException();
    }
    if (
      typeof id !== 'number' ||
      !Number.isInteger(id) ||
      id < 1 ||
      id > 2147483647
    )
      throw new UnauthorizedException();
    return id;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().user,
);

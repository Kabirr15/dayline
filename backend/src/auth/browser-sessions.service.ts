import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import { LessThanOrEqual, Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { BrowserSession } from './browser-session.entity';

const lifetimeMs = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class BrowserSessionsService {
  private readonly cookieName: string;
  private readonly cookieOptions: CookieOptions;

  constructor(
    @InjectRepository(BrowserSession)
    private readonly sessions: Repository<BrowserSession>,
    private readonly config: ConfigService,
  ) {
    const secure = config.get<string>('NODE_ENV') === 'production';
    this.cookieName = secure ? '__Host-dayline-session' : 'dayline-session';
    this.cookieOptions = { secure, httpOnly: true, sameSite: 'lax', path: '/' };
  }

  read(request: Request) {
    const prefix = this.cookieName + '=';
    const value = request.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix))
      ?.slice(prefix.length);
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
  }

  assertBrowserWrite(request: Request) {
    const origin = request.get('origin');
    const allowed = this.config.getOrThrow<string[]>('CORS_ORIGINS');
    if (
      !origin ||
      !allowed.includes(origin) ||
      request.get('x-dayline-request') !== '1'
    ) {
      throw new ForbiddenException('Untrusted browser request');
    }
  }

  async create(userId: number, request: Request, response: Response) {
    const token = randomBytes(32).toString('base64url');
    const previous = this.read(request);
    const now = new Date();
    await this.sessions.manager.transaction(async (manager) => {
      await manager.delete(BrowserSession, {
        userId,
        expiresAt: LessThanOrEqual(now),
      });
      if (previous)
        await manager.delete(BrowserSession, {
          tokenHash: hashToken(previous),
        });
      await manager.insert(BrowserSession, {
        tokenHash: hashToken(token),
        userId,
        expiresAt: new Date(now.getTime() + lifetimeMs),
      });
    });
    response.cookie(this.cookieName, token, {
      ...this.cookieOptions,
      maxAge: lifetimeMs,
    });
  }

  findUser(token: string) {
    return this.sessions.manager
      .createQueryBuilder(User, 'user')
      .innerJoin(BrowserSession, 'session', 'session.userId = user.id')
      .where('session.tokenHash = :tokenHash', { tokenHash: hashToken(token) })
      .andWhere('session.expiresAt > :now', { now: new Date() })
      .getOne();
  }

  async revoke(request: Request, response: Response) {
    const token = this.read(request);
    if (token) await this.sessions.delete({ tokenHash: hashToken(token) });
    response.clearCookie(this.cookieName, this.cookieOptions);
  }
}

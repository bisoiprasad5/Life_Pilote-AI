import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';

export const SKIP_THROTTLE_KEY = 'skipThrottle';
export const SkipThrottle = () => SetMetadata(SKIP_THROTTLE_KEY, true);

export const THROTTLE_OPTIONS_KEY = 'throttleOptions';
export interface ThrottleOptions {
  limit: number;
  ttlSeconds: number;
}
export const Throttle = (options: ThrottleOptions) =>
  SetMetadata(THROTTLE_OPTIONS_KEY, options);

interface ClientBucket {
  count: number;
  resetAtMs: number;
}

@Injectable()
export class RateLimiterGuard implements CanActivate {
  // In-memory sliding window store
  private readonly store = new Map<string, ClientBucket>();

  // Default configuration
  private readonly defaultLimit = 120; // 120 requests
  private readonly defaultTtlSeconds = 60; // per 60 seconds

  // Sensitive endpoint restrictions (brute force mitigation)
  private readonly authLimit = 20; // 20 attempts
  private readonly authTtlSeconds = 60; // per 60 seconds

  constructor(private readonly reflector: Reflector) {
    // Periodically prune expired entries every 2 minutes
    setInterval(() => this.pruneExpired(), 120_000).unref();
  }

  canActivate(context: ExecutionContext): boolean {
    // Check if route has @SkipThrottle()
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_THROTTLE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    // Route-specific override via @Throttle()
    const customOptions = this.reflector.getAllAndOverride<ThrottleOptions>(
      THROTTLE_OPTIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const isAuthRoute =
      req.url?.includes('/auth/login') ||
      req.url?.includes('/auth/register') ||
      req.url?.includes('/auth/forgot-password');

    const limit = customOptions?.limit ?? (isAuthRoute ? this.authLimit : this.defaultLimit);
    const ttlSeconds = customOptions?.ttlSeconds ?? (isAuthRoute ? this.authTtlSeconds : this.defaultTtlSeconds);

    // Client fingerprint: combined User ID (if authenticated) and IP
    const clientIp =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      '127.0.0.1';

    const userId = (req as any).user?.id;
    const clientKey = userId ? `user:${userId}:${req.path}` : `ip:${clientIp}:${req.path}`;

    const now = Date.now();
    let bucket = this.store.get(clientKey);

    if (!bucket || now >= bucket.resetAtMs) {
      bucket = {
        count: 1,
        resetAtMs: now + ttlSeconds * 1000,
      };
      this.store.set(clientKey, bucket);
    } else {
      bucket.count++;
    }

    const remaining = Math.max(0, limit - bucket.count);
    const retryAfter = Math.ceil((bucket.resetAtMs - now) / 1000);

    // Set standard RateLimit headers
    if (res && typeof res.setHeader === 'function') {
      res.setHeader('X-RateLimit-Limit', limit.toString());
      res.setHeader('X-RateLimit-Remaining', remaining.toString());
      res.setHeader('X-RateLimit-Reset', Math.ceil(bucket.resetAtMs / 1000).toString());
    }

    if (bucket.count > limit) {
      if (res && typeof res.setHeader === 'function') {
        res.setHeader('Retry-After', retryAfter.toString());
      }

      throw new HttpException(
        {
          success: false,
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Too many requests. Please slow down and try again later.',
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private pruneExpired() {
    const now = Date.now();
    for (const [key, bucket] of this.store.entries()) {
      if (now >= bucket.resetAtMs) {
        this.store.delete(key);
      }
    }
  }
}

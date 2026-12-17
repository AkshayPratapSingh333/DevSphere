/**
 * worker/src/middleware/rate-limit.ts
 *
 * Simple in-memory rate limiter for the DevSphere Worker.
 * Tracks request counts per user IP + endpoint with a sliding window.
 *
 * Note: For production, replace with Redis-backed rate limiting.
 */

import { type MiddlewareHandler } from "hono";

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 60; // 60 requests per minute per user

function getKey(c: {
  req: {
    header: (name: string) => string | undefined;
    path: string;
  };
}): string {
  const ip = c.req.header("x-forwarded-for") || c.req.header("cf-connecting-ip") || "unknown";
  const path = c.req.path;
  return `${ip}:${path}`;
}

export function rateLimitMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    const key = getKey(c);
    const now = Date.now();
    const entry = rateLimitMap.get(key);

    if (!entry || now > entry.resetTime) {
      rateLimitMap.set(key, { count: 1, resetTime: now + WINDOW_MS });
      await next();
      return;
    }

    if (entry.count >= MAX_REQUESTS) {
      return c.json(
        { error: "Rate limit exceeded. Try again later." },
        429,
        { "Retry-After": Math.ceil((entry.resetTime - now) / 1000).toString() }
      );
    }

    entry.count += 1;
    await next();
  };
}

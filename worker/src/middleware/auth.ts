/**
 * worker/src/middleware/auth.ts
 *
 * Clerk JWT authentication middleware for the DevSphere Worker.
 *
 * Verifies the Bearer JWT in the `Authorization` header against Clerk's
 * JWKS endpoint (configured via CLERK_JWKS_URL) and checks the issuer
 * (CLERK_ISSUER). On success, sets `c.set("userId", ...)` so route
 * handlers can scope data to the authenticated user.
 *
 * Routes that do not use this middleware remain public (e.g. /, /health).
 */

import { createRemoteJWKSet, jwtVerify } from "jose";
import { type Context, type MiddlewareHandler } from "hono";
import { type Env, type AppVariables } from "../types";

/**
 * Cache remote JWK sets per issuer URL so we don't refetch on every request.
 */
const jwkSetCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getJwkSet(jwksUrl: string) {
  let cached = jwkSetCache.get(jwksUrl);
  if (!cached) {
    cached = createRemoteJWKSet(new URL(jwksUrl));
    jwkSetCache.set(jwksUrl, cached);
  }
  return cached;
}

/**
 * MiddlewareHandler bound to the Worker's Env and AppVariables.
 */
export const authMiddleware: MiddlewareHandler<
  { Bindings: Env; Variables: AppVariables }
> = async (c, next) => {
  const authHeader = c.req.header("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ error: "Unauthorized: missing bearer token" }, 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const env = c.env as unknown as Env;

  if (!env.CLERK_JWKS_URL || !env.CLERK_ISSUER) {
    return c.json({ error: "Server misconfigured: Clerk settings missing" }, 500);
  }

  try {
    const jwkSet = getJwkSet(env.CLERK_JWKS_URL);
    const { payload } = await jwtVerify(token, jwkSet, {
      issuer: env.CLERK_ISSUER,
    });

    const userId = (payload.sub as string | undefined) ?? "";
    if (!userId) {
      return c.json({ error: "Unauthorized: no subject in token" }, 401);
    }

    c.set("userId", userId);
    await next();
  } catch (err) {
    return c.json({ error: "Unauthorized: invalid token" }, 401);
  }
};

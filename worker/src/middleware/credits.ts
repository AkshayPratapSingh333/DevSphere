/**
 * worker/src/middleware/credits.ts
 *
 * Credit checking and deduction middleware for the DevSphere Worker.
 *
 * Tracks user credits in Cloudflare KV under `user:{userId}:credits`.
 * Free users start with 50 credits per billing period. Credits are
 * checked before generation and deducted only after successful file
 * validation (post-success quota deduction guarantee).
 *
 * Stores credit state as JSON:
 *   { remaining: number, plan: "free" | "pro", periodStart: string }
 */

import { type MiddlewareHandler } from "hono";
import { type Env, type AppVariables } from "../types";

const FREE_CREDITS = 50;
const CREDITS_KEY = (userId: string) => `user:${userId}:credits`;

/**
 * Credit balance for a user.
 */
export interface UserCredits {
  remaining: number;
  plan: "free" | "pro";
  periodStart: string; // ISO 8601 date of current billing period
}

/**
 * Gets or initializes the user's credit balance from KV.
 */
async function getCredits(env: Env, userId: string): Promise<UserCredits> {
  const stored = await env.METADATA.get(CREDITS_KEY(userId));
  if (stored) {
    try {
      return JSON.parse(stored) as UserCredits;
    } catch {
      // Fall through to initialization
    }
  }

  const now = new Date();
  const periodStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  ).toISOString(); // Reset on first of each month

  const initial: UserCredits = {
    remaining: FREE_CREDITS,
    plan: "free",
    periodStart,
  };
  await env.METADATA.put(CREDITS_KEY(userId), JSON.stringify(initial));
  return initial;
}

/**
 * Saves the user's credit balance to KV.
 */
async function setCredits(env: Env, userId: string, credits: UserCredits) {
  await env.METADATA.put(CREDITS_KEY(userId), JSON.stringify(credits));
}

/**
 * Middleware that loads the user's credit balance into context.
 * Sets `c.set("credits", credits)` for downstream handlers.
 */
export const creditsMiddleware: MiddlewareHandler<
  { Bindings: Env; Variables: AppVariables & { credits: UserCredits } }
> = async (c, next) => {
  const userId = c.get("userId");
  const credits = await getCredits(c.env as unknown as Env, userId);
  c.set("credits", credits);
  await next();
};

/**
 * Deducts credits from the user's balance after successful generation.
 * Returns the updated credit balance. Throws if insufficient credits.
 *
 * @param env - Worker bindings
 * @param userId - Clerk user ID
 * @param cost - Credits to deduct
 */
export async function deductCredits(
  env: Env,
  userId: string,
  cost: number
): Promise<UserCredits> {
  const credits = await getCredits(env, userId);

  // Pro users have unlimited credits (sentinel -1)
  if (credits.plan === "pro" && credits.remaining < 0) {
    return credits;
  }

  if (credits.remaining < cost) {
    const err = new Error("Insufficient credits") as Error & { status?: number };
    err.status = 402;
    throw err;
  }

  const updated: UserCredits = {
    ...credits,
    remaining: credits.remaining - cost,
  };
  await setCredits(env, userId, updated);
  return updated;
}

export { FREE_CREDITS, CREDITS_KEY, getCredits, setCredits };

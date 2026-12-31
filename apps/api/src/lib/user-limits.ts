import type { Request, RequestHandler, Response } from 'express';
import { ApiError } from './errors.js';

type Usage = { startedAt: number; count: number; running: number; waiting: Array<() => void> };
type Limits = { windowMs: number; perWindow: number; running: number; waiting: number };

const defaults: Limits = { windowMs: 60_000, perWindow: 120, running: 2, waiting: 20 };

/**
 * Shares the small database pool fairly. Each signed-in user may run a few requests at once; more
 * wait here, where they hold no database connection. Counts live in this process, like the sign-in
 * limits, so a deployment with several instances counts separately in each.
 */
export function createUserLimits(options: Partial<Limits> = {}) {
  const limits = { ...defaults, ...options };
  const users = new Map<string, Usage>();

  function enter(userId: string) {
    const now = Date.now();
    for (const [id, usage] of users) {
      if (!usage.running && now - usage.startedAt >= limits.windowMs) users.delete(id);
    }
    const usage = users.get(userId) ?? { startedAt: now, count: 0, running: 0, waiting: [] };
    users.set(userId, usage);
    if (now - usage.startedAt >= limits.windowMs) { usage.startedAt = now; usage.count = 0; }
    usage.count += 1;
    if (usage.count > limits.perWindow || (usage.running >= limits.running && usage.waiting.length >= limits.waiting)) {
      throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please wait a minute and try again.');
    }
    return usage;
  }

  // Must run after requireSession, which supplies the user.
  return (handler: (request: Request, response: Response) => Promise<void>): RequestHandler => async (request, response) => {
    const usage = enter(response.locals.identity.user.id as string);
    if (usage.running < limits.running) usage.running += 1;
    // The request that finishes hands its place over, so `running` stays the same.
    else await new Promise<void>((resolve) => usage.waiting.push(resolve));
    try {
      await handler(request, response);
    } finally {
      const next = usage.waiting.shift();
      if (next) next(); else usage.running -= 1;
    }
  };
}

export type LimitPerUser = ReturnType<typeof createUserLimits>;

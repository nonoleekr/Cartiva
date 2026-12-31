import express from 'express';
import request from 'supertest';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '../src/lib/errors.js';
import { createUserLimits } from '../src/lib/user-limits.js';

function appWith(limits: Parameters<typeof createUserLimits>[0], handler: () => Promise<void> = async () => undefined) {
  const app = express();
  app.use((incoming, response, next) => { response.locals.identity = { user: { id: incoming.get('X-User') } }; next(); });
  app.get('/', createUserLimits(limits)(async (_request, response) => { await handler(); response.json({}); }));
  app.use(((error, _request, response, next) => { if (response.headersSent) next(error); else response.status(error instanceof ApiError ? error.status : 500).end(); }) as express.ErrorRequestHandler);
  return (user: string) => request(app).get('/').set('X-User', user).then(({ status }) => status);
}

afterEach(() => { vi.useRealTimers(); });

it('runs a few requests per user at once, queues the next and refuses the rest', async () => {
  const release: Array<() => void> = [];
  let failNext = false;
  const get = appWith({ running: 2, waiting: 1 }, () => new Promise<void>((resolve, reject) => release.push(failNext ? () => reject(new Error('failed')) : resolve)));
  failNext = true;
  const running = [get('a'), get('a')];
  await vi.waitFor(() => expect(release).toHaveLength(2));
  failNext = false;
  const next = [get('a'), get('a')];
  expect(await Promise.race(next)).toBe(429);
  const other = get('b');
  await vi.waitFor(() => expect(release).toHaveLength(3));
  release[2]!();
  expect(await other).toBe(200);
  // A failed request gives its place to the one waiting.
  release[0]!(); release[1]!();
  expect(await Promise.all(running)).toEqual([500, 500]);
  await vi.waitFor(() => expect(release).toHaveLength(4));
  release[3]!();
  expect((await Promise.all(next)).sort()).toEqual([200, 429]);
});

it('counts requests per user and starts again after the window', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const get = appWith({ perWindow: 2 });
  expect([await get('a'), await get('a'), await get('a'), await get('b')]).toEqual([200, 200, 429, 200]);
  vi.advanceTimersByTime(60_000);
  expect(await get('a')).toBe(200);
});

import type { Request } from 'express';
import { isIP } from 'node:net';
import type { AuthSettings } from './auth.config.js';

// Sign-in limits count attempts per address. Behind a proxy every visitor shares the proxy's
// address, so a deployment can name the one header its proxy always sets itself.
export function clientAddress(request: Request, settings: AuthSettings): string {
  const supplied = settings.clientIpHeader ? request.get(settings.clientIpHeader)?.trim() : undefined;
  return supplied && isIP(supplied) ? supplied : request.socket.remoteAddress ?? 'unknown';
}

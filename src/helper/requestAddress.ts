import type { Request } from 'express';
import type { Socket } from 'node:net';

/** Preserve proxy and legacy socket address precedence used by audit logs. */
export function requestAddress(req: Request): string | string[] {
  const connection = req.connection as Socket & { socket?: Socket };
  return req.headers['x-forwarded-for'] || connection?.remoteAddress || connection?.socket?.remoteAddress || req.socket?.remoteAddress || '0.0.0.0';
}

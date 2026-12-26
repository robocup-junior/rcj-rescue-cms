// The v5 runtime supports `new RateLimit()` and arbitrary JSON messages. The published
// @types/express-rate-limit v5 declarations omit that constructor and constrain the message
// to an unrelated { status, message } shape. Describe the options this app actually uses.
declare module 'express-rate-limit' {
  import type { Request, RequestHandler } from 'express';

  interface Options {
    windowMs: number;
    max: number;
    message?: unknown;
    keyGenerator?: (request: Request) => string;
    skipSuccessfulRequests?: boolean;
  }

  const RateLimit: {
    new (options: Options): RequestHandler;
    (options: Options): RequestHandler;
  };
  export = RateLimit;
}

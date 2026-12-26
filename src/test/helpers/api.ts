// Mount real API routers in a small Express app with a stand-in for the logged-in user.
import express = require('express');
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AuthUser } from '../../helper/userTypes';
import type { Types } from 'mongoose';
export type TestUser = AuthUser & { _id?: string | Types.ObjectId; username?: string };
export interface ApiResponse extends globalThis.Response {json<T = unknown>(): Promise<T>}
export interface ApiHarness { setUser(user: TestUser | undefined): void; request(method: string, path: string, body?: unknown): Promise<ApiResponse>; close(): Promise<void> }

export async function startApi(mountPath: string, routers: express.RequestHandler[]): Promise<ApiHarness> {
  let currentUser: TestUser | undefined;
  const app = express();
  app.use(express.json());
  // Stand-in for the session login used in app.js
  app.use((req, res, next) => {
    // Tests intentionally exercise partial identities as well as hydrated users.
    req.user = currentUser as Express.User | undefined;
    req.isAuthenticated = function (): this is Express.AuthenticatedRequest { return currentUser != null; };
    next();
  });
  app.use(mountPath, routers);

  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    setUser(user: TestUser | undefined) {
      currentUser = user;
    },
    request(method: string, path: string, body?: unknown) {
      return fetch(baseUrl + path, {
        method,
        headers: body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {},
        body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
        // A handler that never answers fails the test instead of hanging the run
        signal: AbortSignal.timeout(5000),
      }).then(response => response as ApiResponse);
    },
    close() {
      return new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

/**
 * A route module's routers with the login/admin guards between them, in the order used in app.js.
 * Users need `admin: true` to reach the admin router.
 */
export function guarded(route: { public: express.Router; private: express.Router; admin: express.Router }) {
  const pass: typeof import('../../config/pass') = require('../../config/pass');
  return [route.public, pass.ensureLoginApi, route.private, pass.ensureAdminApi, route.admin];
}

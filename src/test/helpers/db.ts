// In-memory MongoDB for integration tests. Models must be required after start().
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose = require('mongoose');

let server: MongoMemoryServer | undefined;

export async function start() {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri(), { useNewUrlParser: true, useUnifiedTopology: true } as mongoose.ConnectOptions & { useNewUrlParser: boolean; useUnifiedTopology: boolean });
}

export async function stop() {
  await mongoose.disconnect();
  if (server) await server.stop();
}

/** Wait until fn() resolves to a truthy value (e.g. data seeded when a model is loaded). */
export async function waitFor<T>(fn: () => T | Promise<T>, timeoutMs = 10000): Promise<NonNullable<T>> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn();
    if (value) return value as NonNullable<T>;
    if (Date.now() > until) throw new Error('Timed out waiting for condition');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

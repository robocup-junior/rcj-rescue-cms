import type { RequestHandler } from 'express';
/**
 * Express middleware: takes out of what a request gives (its body and query) every key that starts
 * with $, the operators of MongoDB queries and updates. A value given where the app takes a name,
 * an id or a code would otherwise be taken by the database as a query ({"$ne": ""}, matching any).
 * Nothing the app's pages send has such keys, but Angular's own $$hashKey, of no use here.
 */
function strip<T>(value: T): T {
  if (Array.isArray(value)) value.forEach(strip);
  else if (value && typeof value === 'object' && !Buffer.isBuffer(value)) {
    const object = value as Record<string, unknown>;
    for (const key of Object.keys(value)) {
      if (key.startsWith('$')) delete object[key];
      else strip(object[key]);
    }
  }
  return value;
}

const stripOperators: RequestHandler = function (req, res, next) {
  strip(req.body);
  strip(req.query);
  next();
};
const middleware = Object.assign(stripOperators, { strip });
export = middleware;

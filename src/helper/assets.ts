import fs = require('node:fs');
import path = require('node:path');
import type { RequestHandler } from 'express';

const ROOT = path.resolve(__dirname, '..');
const manifestFile = path.join(ROOT, 'config', 'assets-manifest.json');
const manifest: Record<string, string> = fs.existsSync(manifestFile)
  ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) as Record<string, string>
  : {};

if (process.env.NODE_ENV === 'production' && !fs.existsSync(manifestFile)) {
  throw new Error('Missing browser build manifest; build the application before starting it');
}

/** The built URL, or the original URL in an unbuilt development checkout. */
export function assetPath(url: string): string {
  return manifest[url] ?? url;
}

/** Old/direct URLs also resolve to the minified build; never cache a mutable URL. */
export const redirectAssets: RequestHandler = function (req, res, next) {
  const built = manifest[req.path];
  if (!built) return next();
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(307, built);
};

export function setAssetCache(res: { setHeader(name: string, value: string): unknown }, file: string): void {
  if (/\.[a-f0-9]{20}\.built\.(js|css)$/.test(file)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}

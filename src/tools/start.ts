import fs = require('node:fs');
import path = require('node:path');
import env = require('node-env-file');

const ROOT = path.resolve(__dirname, '../../..');
const DIST = path.join(ROOT, 'dist');
if (!fs.existsSync(path.join(DIST, 'server.js'))) throw new Error('Run npm run build before npm start');
// Local development keeps existing uploads and logs in their original checkout directories.
// Docker runs dist's contents directly at /opt/rcj-cms and does not use this launcher.
for (const directory of ['logs', 'documents', 'cabinet', 'survey', 'backup', 'backupTmp', 'mailAttachment', 'tmp', 'templates', 'public/signage_content', 'public/signage']) {
  const original = path.join(ROOT, directory);
  const runtime = path.join(DIST, directory);
  fs.mkdirSync(original, { recursive: true });
  if (fs.existsSync(runtime)) fs.rmSync(runtime, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(runtime), { recursive: true });
  fs.symlinkSync(original, runtime, 'junction');
}
if (fs.existsSync(path.join(ROOT, 'process.env'))) env(path.join(ROOT, 'process.env'));
process.chdir(DIST);
require(path.join(DIST, 'server.js'));

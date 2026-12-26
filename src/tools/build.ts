import fs = require('node:fs');
import path = require('node:path');
import { buildAssets } from './build-assets';

const ROOT = path.resolve(__dirname, '../../..');
const COMPILED = path.join(ROOT, '.build/ts');
const DIST = path.join(ROOT, 'dist');
const STAGING = path.join(ROOT, '.build/runtime-staging');
const TEST = path.join(ROOT, '.build/test-runtime');
const SIGNAGE_DEFAULTS = new Set(['boot.html', 'refresh.html', 'logo.png', 'rankingMaze.png', 'rankingNL.png', 'rankingWL.png']);

function copy(from: string, to: string, filter?: (file: string) => boolean): void {
  if (fs.existsSync(from)) fs.cpSync(from, to, { recursive: true, verbatimSymlinks: true, filter });
}

async function main(): Promise<void> {
  fs.rmSync(STAGING, { recursive: true, force: true });
  fs.mkdirSync(STAGING, { recursive: true });
  // An explicit allowlist keeps source, credentials, uploaded files and development tools out.
  for (const directory of ['config', 'helper', 'models', 'routes', 'queue']) {
    copy(path.join(COMPILED, directory), path.join(STAGING, directory));
  }
  for (const file of ['app.js', 'server.js', 'mongo_express_config.js']) {
    copy(path.join(COMPILED, file), path.join(STAGING, file));
  }
  for (const file of ['leagues.json', 'LICENSE']) {
    copy(path.join(ROOT, file), path.join(STAGING, file));
  }
  // The legacy loader needs a file, but runtime settings/secrets come from the environment.
  fs.writeFileSync(path.join(STAGING, 'process.env'), '');
  for (const directory of ['views', 'templates', 'scoresheet_generation', 'fonts']) {
    copy(path.join(ROOT, directory), path.join(STAGING, directory));
  }
  copy(path.join(ROOT, 'public'), path.join(STAGING, 'public'), (file) => {
    const relative = path.relative(path.join(ROOT, 'public'), file).split(path.sep).join('/');
    // These two tracked CSVs are downloadable examples, not runtime temporary data.
    if (relative.startsWith('tmp/') && !['tmp/run_bulk.csv', 'tmp/team_bulk.csv'].includes(relative)) return false;
    if (relative.startsWith('signage_content/') && !SIGNAGE_DEFAULTS.has(relative.slice('signage_content/'.length))) return false;
    if (/^signage\/(field\.png|intro\.mp4|prohibited\.mp4)$/.test(relative)) return false;
    if (/^(javascripts|stylesheets)\//.test(relative) && /\.(js|css)$/.test(relative)) return false;
    if (/\.map$/.test(relative)) return false;
    if (relative.startsWith('components/')) {
      if (/\.(ts|tsx)$/.test(relative)) return false;
      if (relative.split('/').some((part) => ['.git', 'node_modules', 'test', 'tests', '__tests__', 'examples', 'docs', 'js-packages'].includes(part))) return false;
    }
    return true;
  });
  await buildAssets(ROOT, STAGING, COMPILED);
  const packageJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  delete packageJson.devDependencies;
  packageJson.main = "app.js";
  packageJson.scripts = { start: 'node server.js' };
  fs.writeFileSync(path.join(STAGING, 'package.json'), JSON.stringify(packageJson, null, 2) + '\n');
  for (const directory of ['logs', 'documents', 'cabinet', 'survey', 'backup', 'backupTmp', 'mailAttachment', 'tmp', 'public/signage_content', 'public/signage']) {
    fs.mkdirSync(path.join(STAGING, directory), { recursive: true });
  }
  // Publish only after the whole build succeeds. Runtime data is outside this disposable tree.
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.renameSync(STAGING, DIST);
  fs.rmSync(TEST, { recursive: true, force: true });
  copy(DIST, TEST);
  copy(path.join(ROOT, 'process.env'), path.join(TEST, 'process.env'));
  copy(path.join(ROOT, 'test/fixtures'), path.join(TEST, 'test/fixtures'));
  copy(path.join(COMPILED, 'test'), path.join(TEST, 'test'));
  copy(path.join(ROOT, 'e2e/access.reviewed.txt'), path.join(TEST, 'e2e/access.reviewed.txt'));
  copy(path.join(COMPILED, 'e2e'), path.join(TEST, 'e2e'));
  for (const directory of ['logs', 'documents', 'cabinet', 'survey', 'backup', 'backupTmp', 'mailAttachment', 'tmp']) {
    fs.mkdirSync(path.join(TEST, directory), { recursive: true });
  }
  console.log('Production runtime: dist/; isolated test runtime: .build/test-runtime/');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

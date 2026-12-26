import test = require('node:test');
import assert = require('node:assert/strict');
import fs = require('node:fs');
import path = require('node:path');

const DIST = path.resolve(__dirname, '../../../dist');

test('the production artifact contains runtime files without source, tests, build tools or settings', () => {
  for (const name of ['src', 'test', 'e2e', 'tools', 'db', 'node_modules', '.git', '.build']) {
    assert.equal(fs.existsSync(path.join(DIST, name)), false, name);
  }
  for (const name of ['server.js', 'app.js', 'helper/assets.js', 'helper/scoreCalculatorRules/2026.js', 'config/assets-manifest.json']) {
    assert.ok(fs.existsSync(path.join(DIST, name)), name);
  }
  assert.equal(fs.readFileSync(path.join(DIST, 'process.env'), 'utf8'), '');
  assert.deepEqual(fs.readdirSync(path.join(DIST, 'public/signage_content')).sort(),
    ['boot.html', 'refresh.html', 'logo.png', 'rankingMaze.png', 'rankingNL.png', 'rankingWL.png'].sort());
  const metadata = JSON.parse(fs.readFileSync(path.join(DIST, 'package.json'), 'utf8'));
  assert.equal(metadata.devDependencies, undefined);
  assert.deepEqual(metadata.scripts, { start: 'node server.js' });
});

test('original browser script names alias the same minified build, including server-shared code', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'config/assets-manifest.json'), 'utf8')) as Record<string, string>;
  for (const [original, built] of Object.entries(manifest)) {
    const alias = path.join(DIST, 'public', original);
    assert.ok(fs.lstatSync(alias).isSymbolicLink(), original);
    assert.equal(fs.realpathSync(alias), path.join(DIST, 'public', built));
  }
  assert.ok(fs.existsSync(path.join(DIST, 'public/tmp/run_bulk.csv')));
  assert.ok(fs.existsSync(path.join(DIST, 'public/tmp/team_bulk.csv')));
});

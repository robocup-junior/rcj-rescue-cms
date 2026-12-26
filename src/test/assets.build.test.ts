import test = require('node:test');
import assert = require('node:assert/strict');
import fs = require('node:fs');
import path = require('node:path');
import { createHash } from 'node:crypto';
import os = require('node:os');
import { assetPath } from '../helper/assets';

const ROOT = path.resolve(__dirname, '..');
const manifestFile = path.join(ROOT, 'config', 'assets-manifest.json');

test('every built URL identifies the actual content and keeps relative asset paths', () => {
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')) as Record<string, string>;
  assert.ok(Object.keys(manifest).length > 100);
  for (const [original, built] of Object.entries(manifest)) {
    const hash = createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'public', built))).digest('hex').slice(0, 20);
    assert.equal(built, original.replace(/\.(js|css)$/, `.${hash}.built.$1`));
    assert.equal(assetPath(original), built);
    assert.equal(path.dirname(built), path.dirname(original));
  }
  assert.equal(assetPath('/components/angular/angular.min.js'), '/components/angular/angular.min.js');
});

test('rebuilding unchanged files retains their URLs', async () => {
  const before = fs.readFileSync(manifestFile, 'utf8');
  const sourceRoot = path.resolve(ROOT, '../..');
  const compiled = path.join(sourceRoot, '.build/ts');
  const builder = require(path.join(compiled, 'tools/build-assets')) as typeof import('../tools/build-assets');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'rcj-assets-'));
  try {
    await builder.buildAssets(sourceRoot, temporary, compiled);
    assert.equal(fs.readFileSync(path.join(temporary, 'config/assets-manifest.json'), 'utf8'), before);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

test('TypeScript file boundaries preserve the globals shared by classic browser scripts', async () => {
  const vm: typeof import('node:vm') = require('node:vm');
  const sourceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rcj-classic-'));
  const compiled = path.join(sourceRoot, 'compiled');
  const scripts = path.join(compiled, 'public/javascripts');
  const output = path.join(sourceRoot, 'runtime');
  const builder = require(path.resolve(ROOT, '../../.build/ts/tools/build-assets')) as typeof import('../tools/build-assets');
  try {
    fs.mkdirSync(scripts, {recursive:true});
    fs.writeFileSync(path.join(scripts, 'first.js'), 'var sharedPage = {value: 41}; export {};');
    fs.writeFileSync(path.join(scripts, 'second.js'), 'sharedPage.value++; var observedPage = sharedPage.value; export {};');
    const manifest = await builder.buildAssets(sourceRoot, output, compiled);
    const context: {sharedPage?:{value:number};observedPage?:number} = {};
    vm.createContext(context);
    for (const name of ['first','second']) {
      vm.runInContext(fs.readFileSync(path.join(output, 'public', manifest[`/javascripts/${name}.js`]), 'utf8'), context);
    }
    assert.equal(context.observedPage, 42);
    assert.equal(context.sharedPage?.value, 42);
    fs.writeFileSync(path.join(scripts, 'third.js'), 'export const hiddenPage = 1;');
    await assert.rejects(builder.buildAssets(sourceRoot, output, compiled), /runtime module exports/);
  } finally {
    fs.rmSync(sourceRoot, {recursive:true,force:true});
  }
});

test('maintained browser JavaScript cannot bypass strict TypeScript checking', async () => {
  const sourceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rcj-source-guard-'));
  const builder = require(path.resolve(ROOT, '../../.build/ts/tools/build-assets')) as typeof import('../tools/build-assets');
  try {
    const scripts = path.join(sourceRoot, 'public/javascripts');
    fs.mkdirSync(scripts, {recursive:true});
    fs.writeFileSync(path.join(scripts, 'untyped-controller.js'), 'var unchecked = true;');
    await assert.rejects(builder.buildAssets(sourceRoot, path.join(sourceRoot, 'runtime'), path.join(sourceRoot, 'compiled')), /must be TypeScript/);
  } finally {
    fs.rmSync(sourceRoot, {recursive:true,force:true});
  }
});

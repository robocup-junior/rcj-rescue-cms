// Client-side scripts must at least parse; a syntax error breaks the whole page.
import test = require('node:test');
import assert = require('node:assert');
import fs = require('fs');
import path = require('path');
import vm = require('vm');
import { ROOT, listFiles } from './helpers/files';

for (const file of listFiles(path.join(ROOT, 'public', 'javascripts'), '.js')) {
  const rel = path.relative(ROOT, file);
  test(`parses ${rel}`, () => {
    assert.doesNotThrow(() => new vm.Script(fs.readFileSync(file, 'utf8'), { filename: rel }));
  });
}

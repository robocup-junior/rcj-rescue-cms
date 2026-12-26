import type { PluginObj } from '@babel/core';
import fs = require('node:fs');
import path = require('node:path');
import { createHash } from 'node:crypto';
import { transformSync as annotate } from '@babel/core';
import { transform } from 'esbuild';
import { minify } from 'terser';

// Empty exports isolate TypeScript checking without changing classic-script execution.
const classicMarkers: PluginObj = { visitor: {
  ExportNamedDeclaration(statement) {
    if (statement.node.declaration || statement.node.specifiers.length || statement.node.source) {
      throw new Error('Browser assets must not contain runtime module exports');
    }
    statement.remove();
  },
  ImportDeclaration() { throw new Error('Browser assets must not contain runtime module imports'); },
  ExportDefaultDeclaration() { throw new Error('Browser assets must not contain default exports'); }
}};

const VENDOR_SCRIPTS = new Set(['opencv.js', 'inflate.js', 'deflate.js', 'jquery.slideToUnlock.js']);

const GENERATED = /\.[a-f0-9]{20}\.built\.(js|css)$/;

function files(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? files(file) : [file];
  }).sort();
}

/** Build classic scripts, preserving global names, order, relative URLs and Angular injection. */
export async function buildAssets(sourceRoot: string, outputRoot: string, compiledRoot: string): Promise<Record<string, string>> {
  const manifest: Record<string, string> = {};
  const inputs = new Map<string, string>();
  for (const root of [sourceRoot, compiledRoot]) {
    for (const directory of ['javascripts', 'stylesheets']) {
      const base = path.join(root, 'public');
      for (const file of files(path.join(base, directory))) {
        if (/\.(js|css)$/.test(file) && !GENERATED.test(file)) {
          const relative = path.relative(base, file);
          if (root === sourceRoot && directory === 'javascripts' && !VENDOR_SCRIPTS.has(path.relative(path.join(base, directory), file))) {
            throw new Error(`Maintained browser scripts must be TypeScript under src/public/javascripts: ${relative}`);
          }
          inputs.set(relative, file);
        }
      }
    }
  }
  for (const [relative, file] of [...inputs].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const css = relative.endsWith('.css');
    let code = fs.readFileSync(file, 'utf8');
    let legal = '';
    if (!css && path.basename(file) !== 'opencv.js') {
      const result = annotate(code, {
        filename: file,
        babelrc: false,
        configFile: false,
        sourceType: file.startsWith(compiledRoot + path.sep) ? 'module' : 'script',
        ast: true,
        plugins: [
          classicMarkers,
          ...(/\bangular\b/.test(code) ? ['babel-plugin-angularjs-annotate'] : []),
          '@babel/plugin-transform-parameters',
          '@babel/plugin-transform-destructuring',
        ],
        comments: true,
      });
      if (!result?.code) throw new Error(`No annotated JavaScript for ${file}`);
      legal = (result.ast?.comments ?? [])
        .filter((comment) => /@license|@preserve|copyright|licensed under/i.test(comment.value))
        .map((comment) => comment.type === 'CommentLine' ? `//${comment.value}` : `/*${comment.value}*/`)
        .join('\n');
      code = result.code;
    }
    // OpenCV's upstream generated loader is fingerprinted without transforming it.
    if (path.basename(file) !== 'opencv.js') {
      code = (await transform(code, {
        loader: css ? 'css' : 'js',
        sourcefile: relative,
        target: 'safari12',
        minifyWhitespace: true,
        minifySyntax: true,
        // esbuild may shorten its own global helpers even without bundling. These scripts
        // share a global scope, so local identifier mangling is done separately by Terser.
        minifyIdentifiers: false,
        legalComments: 'eof',
        charset: 'utf8',
        // No format or bundle: top-level names are shared by the existing classic scripts.
      })).code;
      if (!css) {
        const minified = await minify(code, {
          ecma: 2018,
          safari10: true,
          compress: false,
          mangle: { toplevel: false },
          keep_fnames: true,
          keep_classnames: true,
          format: { comments: /@license|@preserve|^!|copyright/i },
        });
        if (!minified.code) throw new Error(`No minified JavaScript for ${file}`);
        code = (legal ? legal + '\n' : '') + minified.code + '\n';
      }
    }
    const hash = createHash('sha256').update(code).digest('hex').slice(0, 20);
    const built = relative.replace(/\.(js|css)$/, `.${hash}.built.$1`);
    const output = path.join(outputRoot, 'public', built);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, code);
    // Some shared scripts are also required by the server/tests. Their original names are
    // relative aliases to the minified asset, never a second copy of the unminified source.
    const alias = path.join(outputRoot, 'public', relative);
    fs.rmSync(alias, { force: true });
    fs.symlinkSync(path.basename(output), alias);
    manifest['/' + relative.split(path.sep).join('/')] = '/' + built.split(path.sep).join('/');
  }
  fs.mkdirSync(path.join(outputRoot, 'config'), { recursive: true });
  fs.writeFileSync(path.join(outputRoot, 'config', 'assets-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Built ${Object.keys(manifest).length} fingerprinted browser assets`);
  return manifest;
}

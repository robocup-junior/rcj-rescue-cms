# Building and distributing with Docker

The application source lives in `src/` and is written in TypeScript. The build produces the
files used in production. The server uses Node.js with CommonJS, and the browser uses AngularJS
with classic script tags.

## Source and build directories

| Path | Contents | Tracked in Git |
|---|---|---|
| `src/` | Application source, build tools, and tests | Yes |
| `public/`, `test/fixtures/`, `e2e/access.reviewed.txt`, `views/` | Vendor files, Pug templates, CSS, and static test data | Yes |
| `package-lock.json` | Resolved npm dependencies | Yes |
| `.build/ts/` | Intermediate TypeScript output | No |
| `dist/` | Production runtime | No |
| `.build/test-runtime/` | Production runtime with tests and fixtures | No |

The build generates JavaScript such as `dist/helper/crypto.js` from `src/helper/crypto.ts`. It
preserves dynamic rule loading, `require()` calls, and relative paths to templates and storage
directories. Edit the source files and store operational data outside `dist/`, which is
regenerated on every build.

```sh
npm ci --ignore-scripts
npm run bower:install
npm run build
npm start
```

`npm start` launches the built server. When running locally, it reads the existing `process.env`
and links uploads, logs, mail templates, and signage to their storage directories in the source
tree so they survive a rebuild. `npm run dev` watches for changes, rebuilds, and restarts the server.

## Browser JavaScript and CSS

1. Add explicit AngularJS dependency injection annotations.
2. Transform syntax for Safari 12 and minify the output.
3. Use Terser to shorten local variable names while preserving global names, public property names, and function names.
4. Use the first 20 hexadecimal characters of the final file's SHA-256 hash to name it, for example `home.<hash>.built.js`.
5. Write `dist/config/assets-manifest.json` so Pug can look up the generated URL with `assetPath()`.

The `.js` URLs in Pug point to the generated browser files. TypeScript handles the application's
browser logic, and Pug embeds the page data supplied by the server.

The classic scripts share global variables and depend on their load order. The build keeps
scripts separate and preserves their load order and property names. Each browser TypeScript file
uses an empty `export {}` to give the type checker its own scope. The build strips that marker
and rejects runtime `import` or `export` statements.

The build adds a content hash to the upstream OpenCV loader's filename and serves its code as
provided. Bower libraries use their existing distribution files.

Identical file content yields the same URL. Changed content yields a new URL. Hashed assets
are served with `Cache-Control: public, max-age=31536000, immutable`. Original JavaScript and CSS
URLs redirect to the built files with `no-store`. CSS stays in the original directory so relative
references to fonts and images continue to work. The original filenames are relative symbolic
links to the same minified files, which also support server-side `require()` calls for shared
scripts.

The build preserves license comments and ships minified JavaScript with shortened local variable
names. Source maps stay out of the distribution, and secrets belong in the server's runtime
environment. If you deploy multiple versions at the same time, keep the hashed assets referenced
by older HTML available, for example on a CDN.

## Docker image

```sh
docker build --target runtime -t rcj-cms:local .
# Start the production stack.
docker compose -f docker-compose.yml up -d --build
```

The Dockerfile has four stages.

- `production-dependencies` installs production dependencies from the lockfile with `npm ci --omit=dev`.
- `build` uses development dependencies and Bower to check types, transform and minify assets, and assemble `dist/`.
- `development` provides the watch and rebuild environment for the Docker Compose development override.
- `runtime` copies the production dependencies and `dist/` and starts Node.js directly as the `node` user.

The runtime image includes the files needed to run the app and system packages such as ffmpeg,
zip and unzip, and PDF fonts. Application TypeScript, tests, build tools, MongoDB data, and host
uploads and settings stay outside the image, along with vendor tests, type declarations, and
source maps from `public/components`. The image includes an empty `/opt/rcj-cms/process.env` for
the legacy loader. Supply `DB_CONNECT_STR`, `REDIS_HOST`, `REDIS_PORT`, and initial account
settings at runtime through the existing Compose `env_file: ./process.env` setting or
`docker run --env-file`.

To retain uploads, backups, signage, and edited mail templates, mount persistent volumes at the
paths you use under `/opt/rcj-cms`, including `documents`, `cabinet`, `survey`, `mailAttachment`,
`backup`, `templates`, and `public/signage_content`. For existing bind mounts, set ownership and
permissions so the container's `node` user (UID and GID 1000) can read and write the files.
Existing data formats are supported.

The npm lockfile pins npm dependencies. Existing Bower definitions still use version ranges and
mutable URLs. Moving those front-end dependencies to npm and pinning them requires separate
compatibility testing.

## Verification

```sh
npm run typecheck
npm test
npm run e2e
```

The tests run against the built server and minified browser code. They cover scoring, APIs,
PDF generation, authentication, and page behavior. They also check that hashes match file
contents, unchanged builds retain the same URLs, production artifacts contain only runtime
files, and browsers can load hashed assets with the expected cache headers.

CI builds the production Docker image and verifies startup as a non-root user, native module
loading with production dependencies, connections to MongoDB and Redis, login, and browser asset
delivery. The Safari 12 tests use Chromium compatibility emulation. Check Safari on a physical
device before release.

- [Docker build best practices](https://docs.docker.com/build/building/best-practices/)
- [Official Node.js image best practices](https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md)
- [esbuild minification options](https://esbuild.github.io/api/#minify)

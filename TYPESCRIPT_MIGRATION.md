# TypeScript migration

All maintained application JavaScript has moved to strict TypeScript under `src/`:
server entry points, configuration, all models, helpers, queues, 35 route modules (22 APIs),
111 original browser modules, build tools, and all Node/Playwright test sources.
Eleven additional browser modules replace executable inline Pug scripts, covering login,
language selection, loading animations, layout, view rotation, iframe sizing and Quill images.
Pug retains server-provided page data and template expressions; it refers to compiled `.js`
URLs through `assetPath()`. Templates, CSS, JSON and vendor distributions retain their formats.

## Sources and deployment

`npm run build` checks the server, browser, tests and Playwright configuration with `strict: true`.
It emits intermediate files under `.build/ts/`, then assembles the disposable `dist/` runtime.
Application JavaScript is generated, not maintained twice. The browser asset builder rejects
new maintained `.js` sources outside the four explicitly allowed vendor distributions:
OpenCV, inflate, deflate and slide-to-unlock. Generated API documentation and Bower dependencies
are third-party/generated output, not application TypeScript sources.

The server stays CommonJS. Browser files use an empty `export {}` for isolated type checking;
the builder removes this marker and rejects runtime imports/exports to retain classic script
globals, loading order and AngularJS dependency injection. DTOs describe populated documents,
stored records, scoring inputs, editor state and actual library APIs. There is no blanket `any`,
`@ts-nocheck` or disabled strictness. JSON still requires runtime validation at input boundaries.

Browser assets are minified, locally mangled, named by a hash of their final content, and
referenced through a generated manifest. HTML refreshes its asset references while hashed assets
can be cached immutably. See [BUILD.md](BUILD.md) for local startup, Docker stages, persistence,
runtime settings and cache behavior. The final non-root Docker image contains production
JavaScript and dependencies, without application TypeScript, tests, compilers or source maps.

## Compatibility and corrections

Database schemas, stored data formats, password formats, API response fields, scoring return
values and the existing AngularJS UI are preserved. In particular, Line scoring retains its
existing `undefined` result on a caught scoring error. Boolean arithmetic is made explicit
at its original conversion sites. All 29 schema constructor definitions were compared with
the original source after type erasure and match.

Type checking also exposed existing runtime defects that were corrected:

- Role updates and bulk team uploads used implicit global variables; indices and upload paths
  are local. Bulk-created teams retain their technical-challenge records.
- Missing documents/rule selections and missing upload files follow existing error/fallthrough
  responses instead of dereferencing null. An initial survey answer can be created and uploaded.
- Empty document forms and signage queues no longer dereference absent entries. Simulation
  ranking uses its actual ranking length. Signage handles cross-origin iframe restrictions.
- Reservation/survey language initialization compares the requested language rather than a
  shadowed variable. Survey answer deletion reloads the answer list through its actual loader.
- The review editor checks the review field it consumes. Line map editors return the initial
  cached tile count. Maze judging initializes a missing blue counter before incrementing it.
- Internal browser temporaries no longer overwrite other scripts' globals. Legacy Simulation
  2025 world generation remains separate from the 2026 rules and custom room tooling.

## Validation

`npm test` builds and exercises `.build/test-runtime/`; `npm run e2e` builds and tests the
minified browser assets. Coverage includes scoring, authentication/access, APIs, PDF generation,
map editors, judging/signing, ranking, backup/restore, mail, documents, registration,
reservations, simulations, deterministic asset hashing and classic-script global sharing.
The 2026 simulation world exports are compared exactly with existing frozen `.wbt` fixtures.
An additional comparison of the legacy 2025 generator against the original source also produced
identical world output for three maps.

Before migration, all 427 existing Node tests passed. Additional regression coverage was added
throughout migration. Final strict checks and all 581 Node tests passed. A separate declaration
audit performed 71 declaration checks across the four configurations without errors.
The final full Playwright run passed all 263 tests using the built, minified application
(Chromium plus Safari 12 compatibility scenarios), with no failures or retries.
The production Docker image was built and passed all smoke checks listed below.
The Safari 12 project runs compatibility emulation in Chromium, not a physical iPad.
Docker validation checks non-root execution, production-only contents, writable storage,
native PNG/Japanese PDF generation, MongoDB/Redis startup, login and asset cache behavior.

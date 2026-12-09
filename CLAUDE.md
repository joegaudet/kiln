# Kiln

Kiln is a review app for GitHub pull request stacks: one Ember app with an Electron build and a
PWA build. The plan and each design decision are in the PRD page
`docs/prd/2026-12-04-kiln-plan/index.html`. Its source is the one-pager
`docs/one-pagers/2026-12-04-kiln/index.html`, with the mock-ups in its `ui/` folder.
Work proceeds one release step at a time, one pull request for each work item, test first. Do
not reopen a decision that the plan records without a question to Joe. If a prototype shows
that a decision is wrong, say so, and record the change in the plan (see "Plans and decisions").

## The gate

Run the gate; do not assume it. Use Node 24 (`volta run --node 24.11.1`, or Node 24 first in
`PATH`).

```bash
pnpm install
pnpm gate
```

`pnpm gate` runs each check that CI runs, in the same order: format, the copies check
(`scripts/check-copies.mjs`: one version of `@switchyard-ts/ember` and of `@harnessed-ts/core` in
the lockfile), build, the check of the PWA
build (`scripts/check-pwa.mjs`: the policy, the manifest, the shell list, no `FakeHost`, and the
scripts of the page at 435,639 bytes with gzip or less, rebuild NFR-1), the check of the guide
build (`scripts/check-guide.mjs`), lint,
typecheck, the unit tests (Vitest) and the Ember tests (`app`, in headless Chrome), then the
Ember tests of the guide (`docs-app`). CI runs
`pnpm gate` and nothing else. `pnpm gate --from <step>` starts at one step.

`pages.yml` deploys the site of Kiln to GitHub Pages under `/kiln/` (`https://ember-workbench.dev/kiln/`).
`pnpm site` (`scripts/site.mjs`) copies the parts into `dist-site` and checks the links:

- `/kiln/`: the page of Kiln, from `docs/site/`. It has no framework and the look of the BRAND.md
  of the Workbench. Each card of a planned feature says what is built now.
- `/kiln/app/`: the PWA. `KILN_BASE` sets the path of the PWA for the build and for the check
  (`/kiln/app/` in `pages.yml`). With no `KILN_BASE`, the path is `/`, as the desktop build needs.
- `/kiln/demo/`: the PWA on the recorded answers of the stories (`pnpm --filter kiln build:demo`).
  It needs no sign-in and calls no network.
- `/kiln/guide/`: the guide (`docs-app`). `/kiln/stories/`: the Jig stories. `/kiln/docs/`: the
  knowledge base.

`docs/site/sw.js` removes the service worker of the old address `/kiln/`. The share image
`docs/site/og-image.png` comes from `docs/social-card.html`: run `node scripts/render-card.mjs`
after a change. The Kiln GitHub App needs the Callback URL `https://ember-workbench.dev/kiln/app/`.

The gate does not start Electron. The CI job `smoke-desktop` runs the smoke test of the desktop
build in real Electron (NFR-1). To run it on your computer, run it after `pnpm build`. It uses a
fake gh and a fake GitHub on 127.0.0.1 for the device flow, so it calls no network. On Linux it needs a display, and as root it needs
`KILN_SMOKE_NO_SANDBOX=1`:

```bash
xvfb-run -a pnpm smoke:desktop
```

## The macOS package and the versions

electron-builder packages the desktop app (ADR-0007). Its config is the `build` key of
`desktop/package.json`, and `desktop/tests/package.test.ts` checks it. Run this command on a Mac:

```bash
pnpm package:desktop
```

- The command runs `pnpm build`, then `electron-builder --mac --arm64 --publish never` in
  `desktop/`.
- It writes to `desktop/out/`: `Kiln-<version>-arm64.dmg`, `Kiln-<version>-arm64.zip`, a
  `.blockmap` for each, and `latest-mac.yml`. A release uploads the four `Kiln-*` files.
  `latest-mac.yml` goes up later, with the update feed.
- The release: `release.yml` comes from the Workbench release kit (`release-kit.json`, the `app`
  target). Do not edit it. A tag `v<version>` on `main` builds on `macos-latest`, attests each
  file, and attaches it to the GitHub release. The tag must equal the version of
  `app/package.json`. Run `node scripts/release-kit/release-kit.mjs --check` after a kit change.
- The app is signed ad hoc, and Apple does not notarize it. The Developer ID signature comes when
  the owner has an Apple Developer account.
- The asar archive holds only `dist/*.cjs` and the Ember build in `web/`. So `desktop` has no
  runtime dependency: esbuild bundles each one.
- The CI job `package-desktop` packages the app on `macos-latest`. It opens the zip, checks the
  signature, and runs the smoke test against the packaged app.

Run the smoke test against a packaged app. A packaged app ignores `KILN_DEV_GITHUB_URL`, so the
test does not start the device flow:

```bash
ditto -x -k desktop/out/Kiln-*-arm64.zip /tmp/kiln-packed
KILN_SMOKE_APP=/tmp/kiln-packed/Kiln.app pnpm smoke:desktop
```

The product has one version: the version of `app/package.json`. Changesets
(`.changeset/config.json`) keeps `kiln` and `@kiln/desktop` in one fixed group, so the two
versions stay the same. Each package is private, so changesets makes no git tag. For a change
that users can see, add a changeset:

```bash
pnpm changeset
```

Two scripts run spikes of the plan against the real services: `scripts/fw1.mjs` (FW-1: the
device flow, the lists and their cost in points, and the links, with a real account) and `scripts/fw8.mjs`
(FW-8: the deployed auth worker). The gate runs only their tests. A cloud session cannot run
them: its proxy refuses the device flow routes of github.com, GraphQL and vercel.com. The owner
runs them, and their reports have no token.

`scripts/perf.mjs` is the performance test of NFR-5. It serves the Jig build (`pnpm --filter kiln
build:jig`) on 127.0.0.1 and opens each story of `app/app/stories/perf/` 20 times in Chromium:
the desktop, and a phone with the 4G profile and a CPU 4 times slower. It is not in the gate,
because the times depend on the computer. Give it a browser:

```bash
node scripts/perf.mjs --channel chrome --out perf-report.json
```

The route `#/fw7` is the probe of FW-7: the CSS viewport of each screen, the events of a fold,
and markers in IndexedDB and in the cache that a later visit reads again. No page links to it.
Remove it when FW-7 closes.

`pnpm install` runs no install script of Electron (`allowBuilds` in `pnpm-workspace.yaml`).
The Electron binary downloads when it starts for the first time.

## The packages

- `packages/github`: the GitHub client (GraphQL and REST with `fetch`) and the queries. A test
  checks each query against the GitHub schema of `@octokit/graphql-schema`.
  - The answers are Millwork values (rebuild WI-6): `values.ts` has the field helpers and
    `readValue`, and `answers.ts` has a value class for the list answer and the PR answer.
  - `defineValue<W>` needs a field for each key of the wire type `W`, of the same type. Use
    `orNull` for a field that GitHub sends as null.
  - The lists of nodes (`nodes`, `searchNodes`, `entries`) are forgiving. Kiln drops a bad node,
    and `readValue` counts it in `dropped`. The list and the PR frame show the count.
  - Each other field is strict: a bad field refuses the answer with `UnreadableAnswer`.
  - The loaders of the page read the answers, not the client: on the desktop the client runs in
    the main process, and IPC sends only JSON. The enums stay wire strings, and the mappers read
    them with `valueFor`.
  - Each recorded answer must read with no drop (`packages/pr/tests/recorded-answers.test.ts`).
- `packages/stacks`: the groups of the list, the signals and the merge line. Also the links of
  FR-7: the read of `links.json` of a knowledge base (`load-links.ts`, one query of 1 point, read
  again after 15 minutes), and the issue ID by the rules of Linear (`links.ts`). Only the keys of
  a links file count. `LinksFileValue` reads `links.json`: each link is https, and Kiln drops an
  item or a page with another link.
- `packages/tracker`: the engine of the tracker (Kiln Tracker PRD,
  `docs/prd/2026-12-06-kiln-tracker/index.html`). `schedule.ts` places the bars of the story
  stick in points, `simulate.ts` gives the range of a plan, and `forecast.ts` gives the forecast
  in calendar days and the check of the ranges. `cycles.ts` makes the cycle of a feature (one
  Benchdog flag and its issues) from the changes of state, the merges and the Benchdog audit
  log. `predict.ts` predicts a feature from the 10 most similar Live features. `keys.ts` has the
  rules of issue keys: `MemoryKeyLedger` is the reference. Each key ledger runs the tests of
  `src/testing.ts` (the export `@kiln/tracker/testing`, for tests only). Pure functions
  with a seed. The vectors of the plan in `spec/vectors` come from the engine of the one-pager
  mock-up. `spec/gen-feature-cycles.mjs` makes the history of the feature vectors. Each project
  with the engine runs them (NFR-2 and NFR-9).
- `packages/db`: the Postgres of the Kiln server (Kiln Tracker DEC-16, NFR-10 and WI-34).
  - `config.ts` reads `KILN_DATABASE_URL` and finds the provider by the host: Neon, Supabase or
    any Postgres. It sets the pool mode, the URL of the migrations and TLS. TLS checks the
    certificate by default. Supabase needs its CA in `KILN_DATABASE_CA_FILE`. The comments name
    the pages of Neon and Supabase that give each fact. Read them again before you change a rule.
  - The code keeps no session state outside a transaction (no `SET`, `LISTEN` or session
    advisory lock), because Neon and Supabase pool in transaction mode. Run the migrations with
    `createDatabase(config, { migrations: true })`: the Kysely migrator needs a session.
  - `PostgresKeyLedger` passes the tests of `MemoryKeyLedger`. The gate runs them on PGlite
    (`tests/pglite.ts`). With `KILN_TEST_DATABASE_URL`, the unit step also runs them on that
    Postgres server with a real pool. CI sets it to the Postgres service of the gate job.
- `packages/host`: the `Host` interface, the capabilities of each build, `DesktopHost` (it calls
  `window.kiln.invoke` of the preload script), `FakeHost` and `fakeMainProcess`.
- `packages/web`: the PWA: WebHost, the sign-in machine (Switchyard), the sealed token store on
  IndexedDB, the server check, and the page side of the service worker. Its `./build` entry has
  the build parts: the policy, the manifest, the shell list and the service worker itself
  (`app/vite-pwa.mjs` uses them).
- `packages/test-support`: the Harnessed harnesses of the Kiln components. It is built (tsup and
  tsc), because the harnesses use the TC39 decorators and the app compiles legacy ones.
- `worker`: the auth worker, as Vercel functions and as one Node server for Railway. The two
  serve the same routes from `handle` of `src/routes.ts`. Vercel serves
  `kiln-auth.ember-workbench.dev` until the cutover.
  - `src/node.ts` is the Node server, and `src/main.ts` starts it on `PORT`.
    `pnpm --filter @kiln/worker bundle` writes `dist/main.mjs` with esbuild.
  - `worker/Dockerfile` builds the image from the root of the repo. `worker/railway.json` sets
    the Dockerfile and the health check `GET /health`. `worker/railyard.json` is the Railyard
    spec of the service `kiln-auth`. It has no secret.
  - `tests/node.test.ts` sends each call to the Node server and to the Vercel functions, and
    the answers must be equal. `tests/railway.test.ts` bundles `main.ts` and starts it in Node.
  - `POST /railway/environments` gives the Railway PR environments of a project to the PWA:
    the state, the URL and the page of the logs (`src/railway.ts`). The Railway API allows only
    the origin `https://railway.com` (CORS), so the browser cannot call it. The page sends the
    Railway token of the user in `authorization`, and the worker keeps no token. The worker
    calls Railway through `RailwayPort`. With no port, the route answers 501.
  - `@railyard-ts/core` is not on npm yet (joegaudet/railyard#1). `railwayPort` of
    `src/railway.ts` has one TODO line where its `createClient` goes, and the types there are a
    copy. `main.ts` and `vercel.ts` both use `railwayPort`.
  - The cutover to Railway, in this order:
    1. Set the IDs in `worker/railyard.json`. Then run `railyard deploy worker/railyard.json`.
       It makes the service and builds `worker/Dockerfile` (the variable
       `RAILWAY_DOCKERFILE_PATH`).
    2. In the settings of the service, set the config file to `/worker/railway.json`. The path
       does not follow the root directory. From now on, each deploy needs `GET /health`.
    3. Copy the five keys of `KEYS` in `src/config.ts` from the Vercel project of the worker (team
       `josephgaudet-3780`) to the Railway service: `KILN_APP_ID`, `KILN_CLIENT_ID`,
       `KILN_CLIENT_SECRET`, `KILN_PRIVATE_KEY` and `KILN_ALLOWED_ORIGINS`. Copy them in the
       dashboards. Do not write a value in a file, a log or a message. Then deploy again.
    4. Make sure that `GET /health` of the Railway domain gives the slug of the app. The health
       check calls GitHub, so a deploy with a bad key or no GitHub fails.
    5. Add the custom domain `kiln-auth.ember-workbench.dev` to the service, and change its
       DNS record to the target that Railway gives. The URL stays the same, so `KILN_SERVER`
       and the server of the PWA do not change.
    6. Run `node scripts/fw8.mjs --server https://kiln-auth.ember-workbench.dev`. Then remove the
       Vercel project.
- `desktop`: the Electron main process (esbuild, CommonJS): the window, the preload script, the
  IPC router, the gh accounts, the scheme `kiln://app`, and the sign-in with the Kiln GitHub App
  by the device flow (DEC-25, ADR-0005). The logic is in `desktop/src` with Vitest tests.
  `desktop/electron` has only the Electron glue. It has its own `tsconfig.json`, which
  `pnpm typecheck` checks.
  - The tokens of the app stay in the main process, sealed with the async API of `safeStorage`
    in `kiln-app-accounts.bin` of the user data folder. With no secret store, they stay in memory.
  - A refresh needs the client secret, so it goes through `POST /auth/refresh` of the worker, with
    the origin `kiln://app`.
  - `KILN_CLIENT_ID` and `KILN_SERVER` set the app and the worker. A build that is not packaged
    also reads `KILN_DEV_GITHUB_URL` and `KILN_DEV_API_URL`: the smoke test sets them to its fake
    GitHub.
- `docs-app`: the guide at `/kiln/guide/` (Ember, Joinery): the overview page and the guide
  pages, one route each, in four groups: Start, Review, Plan and Connect (`app/pages.ts`). A
  production build is for `/kiln/guide/`, and the gate step `guide` (`scripts/check-guide.mjs`)
  checks it. The tests (`pnpm test:guide`) use `GuideBarHarness`, `GuideNavHarness` and
  `GuidePageHarness`. See it: `pnpm --filter docs-app start`.
  - A page of a feature that Kiln does not have yet starts with `<GuideStatus>`: Planned or In
    progress, and what is built now. The test of the contents checks each status.
  - The footer is the Ember Workbench footer kit (`workbench-footer.json`,
    `scripts/workbench-footer/`). Do not edit the kit or the footer that it writes. Update them
    with `node scripts/workbench-footer/footer.mjs --from <kit>`.
  - Write the guide from the code, the PRD and the README. Do not describe a feature that Kiln
    does not have.
- The Railway PR environments (the PWA only): the account menu has the item Railway PR
  environments. Its dialog keeps the project ID and the Railway token, sealed together in the
  IndexedDB store `kiln-railway` (`TokenStore`). Railway is off until the user saves them. The
  service `railway` reads the environments with each read of the list. A failed read shows
  nothing. Sign out deletes the token. `DeployState` of `app/enums.ts` maps each Railway status to Building, Live or Failed.
- `app`: the Ember app (Vite and Embroider). Its render and acceptance tests use the harnesses,
  and each one ends with `a11yAuditChecked()`. They check with `should`, never with `assert`, and
  they read no element with `querySelector`: the lint step refuses both. A value that is not on
  the page (a call of a fake, the URL) goes through `value()` of `app/tests/helpers/value.ts`:
  `await value(() => callsOf(host)).should.eql([...])`. A new harness read gets a test in
  `app/tests/integration/harnesses-test.gts`.

## Jig stories

Each component of the page has Jig stories in `app/app/stories/`, as `<name>.story.gts`. A story
gets its data from `app/app/stories/seed.ts`: a `FakeHost` with recorded answers and a fake
clock, so no story calls the network or starts a timer. The app does not load the stories: only
the Jig page (`app/jig/`) and the story tests do. `staticAppPaths` in `app/ember-cli-build.mjs`
keeps the folder out of the modules of the app, and the check of the PWA build refuses the code
of `FakeHost`.

- A play function reads the page with the Kiln harnesses. The plugin `harnessed()` of
  `@jig-ts/harnessed` gives it `env`: build each harness with it, and check with `should`. The
  `harness` of the context has no `should` in 0.2.0, so do not check with it.
- See the stories: `pnpm --filter kiln exec vite`, then open `/jig/`.
- Build the Jig page: `pnpm --filter kiln build:jig` (to `app/dist-jig/`).
- `app/tests/stories-test.ts` runs each story as an Ember test: the story renders, its play
  function passes, and it passes the axe audit in the light and in the dark theme.

## The phone layout

Under 600 CSS px of the shell, the list has the phone layout (FR-24): `data-layout='phone'` on
the list. `app/app/components/stack-list/layout.ts` has the limit and the width observer. The
Tree has one `LatticeGrid` for each layout, in the template form of Lattice 1.1, because the row
height of a grid does not change. The two grids share the expanded rows through `@state` and
`@onStateChange`, so a stack that the user collapsed stays collapsed after a refresh or a change
of the layout.

The tests of the phone layout count lines of text, and `system-ui` is a different font on each
computer. So `app/tests/index.html` sets `--font-sans` to the metrics of Arial: Arial on macOS,
Liberation Sans on Linux (`fonts-liberation`). `app/tests/unit/test-font-test.ts` fails when the
computer has neither font.

A plain package exports its source (`src/index.ts`). A test imports a package by its name.

## Rules

- Write the test first, and see it fail. Then write the code.
- Use the Ember Workbench libraries: Joinery components and tokens, Lattice for the lists and
  the diff, Switchyard for the flows, Harnessed harnesses and `should` matchers for the tests,
  and Jig stories. Before you write a part of the page by hand, look for a Joinery or Lattice
  component that does it (the shell, a badge, a spinner, a dialog, a menu). Write it by hand
  only when no Workbench component fits, and say why in a comment.
- No test calls the network. A GitHub test uses a recorded answer and the `fetch` option.
- Do not write a GitHub request or response from memory. Read the GitHub documentation or the
  schema, and put its URL next to the code. Spike FW-1 of the plan checks each name.
- A document of a pull request is untrusted HTML. Show it only in a sandboxed frame with no
  token.
- Kiln never sets `ANTHROPIC_API_KEY` and never runs `claude --bare`: the Claude panel uses the
  user's own `claude` login.
- Write all prose in ASD-STE100 Simplified Technical English.

## Plans and decisions

The plan, the one-pager and the ADRs are skillsaw pages: one HTML file for each, and the HTML is
the source. `docs/index.html` is their knowledge base. Do not write a new plan or ADR in
Markdown.

- A new decision: `npx @skillsaw/cli adr new <slug> --title "<Decision>" --owner "<Deciders>" --prd docs/prd/2026-12-04-kiln-plan`.
- After you edit a page: `npx @skillsaw/cli prd build <file>` (or `adr build`, `one-pager build`),
  then `npx @skillsaw/cli tree build`. Do not edit `docs/prd/index.html`,
  `docs/one-pagers/index.html`, `docs/index.html` or `docs/*/_assets/`: the CLI writes them.
- `docs/tree.json` places the pages in the knowledge base. Its `up` link goes to the Ember
  Workbench knowledge base.

## Prose

Write the site, the guide and the pages at about 80% strictness to ASD-STE100 Simplified
Technical English:

- Use the active voice. Use the imperative for instructions.
- Use simple, common words: "use", not "utilize"; "show", not "display".
- Keep each sentence under 20 words. Put one action in each sentence.
- Remove fluff, filler adjectives, jokes and ambiguity. Write "do not", not "don't".

Code, commands, identifiers, quoted text and the UI copy of examples stay as they are.

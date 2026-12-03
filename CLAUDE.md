# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for Brewfather, the home-brewing
app: a Node.js service (Node 22+, ESM, no build step) that runs in its own
sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. The batches and the hydrometer readings come from
the official **Brewfather REST API v2** (https://docs.brewfather.app/api), with
the user id and an API key the user creates in Brewfather (HTTP Basic), under
the Brewfather API Terms of Service. Transport: cloud.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run coverage                          # tests with the coverage of node --test
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the clock
                        (tick), the readings (batch list + last reading of
                        each active batch), the hydrometers, the errors
                        (refused key, missing scope, 429), the status
src/brewfather-api.js   the HTTP client: Basic userid:apikey, one request every
                        2 s at most, calls of the last hour counted, 401 / 403
                        / 429 (Retry-After) as error classes; never logs the key
src/brewfather.js       the data model: batch, reading, steps of the
                        fermentation profile, events, ABV, attenuation, stable
src/device.js           one Gladys device per hydrometer, its features and states
src/events.js           scene trigger detection (transitions) and action keys
src/widgets.js          fermentation, gravity curve and status widgets
src/state.js            /data/state.json: trigger snapshots, known hydrometers,
                        gravity of the last 7 days per batch
src/config.js           configuration (user id, key, interval, windows, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
.github/scripts/release.mjs         version, changelog, bump (tested in test/)
```

## Rules

- **External ids are forever**, and so is every key users store: the device
  external id `ext:<selector>:hydrometer:<type>:<device name>` (lower-case
  type of the reading, the `id` of the reading; URI-encoded), the feature keys
  (`gravity`, `temperature`, `abv`, `profile_temperature`, `batch`, `step`),
  feature `category` / `type` / `unit` / `min` / `max` / `step`, the keys of
  `config_schema`, `actions`, the select values, the widgets and their
  settings, the widget button action (`refresh`), the scene triggers (fields,
  variables) and scene actions (fields, options, outputs).
  `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **One device per HYDROMETER**, never per batch: a batch ends, the
  hydrometer stays. A hydrometer seen once stays offered (kept in /data); its
  features follow the active batch whose last reading it sent.
- **Category / type pairs**: Gladys has no gravity category and accepts no
  unit on a counter sensor: `gravity` and `abv` are `counter-sensor` /
  `decimal` without unit; `temperature-sensor` / `decimal` (celsius); `text` /
  `text` published as `{ text }`, never a string `state`.
- **`should_poll` stays false**: one batch list plus one last reading per
  active batch (10 at most) on the integration's own clock (5 to 30 minutes);
  the curve widget reads every reading of one batch at most once per 10
  minutes. The allowance is 500 calls per hour per key: never spread calls
  over several keys (API Terms).
- **API Terms of Service** (https://docs.brewfather.app/legal/api-terms-of-service):
  a 403 (missing scope) is never retried in a loop (once an hour or a new
  key); only the scopes needed (`batches.read`, `batches.write` for the status
  action); the "Your data" section of the configuration tells what is read and
  where it goes; distributing the integration to other users requires
  registering it with Brewfather (hello@brewfather.app).
- **The API key** is a `secret`: never logged, never in /data, never in a
  scene variable nor an error message.
- **Scene events**: one per transition (baseline at the first reading, kept in
  /data across restarts); a status Gladys set never fires (30 minutes); a
  batch reminder fires once, never more than 6 hours late.
- **Gladys does not pass DEBUG / LOG_LEVEL to the container**: never tell a
  store user to set them; "Test the connection" is the diagnostic button.
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **No copied code.** The protocol facts come from the official Brewfather
  API documentation only.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `>=5.3.0` for `keywords`; no `countries`; no permission, no webhook.
  Transport: `["cloud"]`.
- **CI smoke test.** `ci.yml` counts the features (6) and states (5) of a
  hydrometer in the Docker image: update it with the features.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network.

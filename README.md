# Gladys Brewfather

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-brewfather?sort=semver)](https://github.com/William-De71/gladys-brewfather/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-brewfather/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-brewfather/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Brewfather for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for **Brewfather**, the home-brewing app: your hydrometer readings (iSpindel, Tilt, RAPT Pill, Float…), your batches and their fermentation profile. It uses the official Brewfather API v2 with your own key, and adds scene triggers (fermentation stable, new step of the profile to drive a fermentation chamber, dry-hop reminder…), scene actions and dashboard widgets.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Not affiliated with Brewfather. **Not tested with a real Brewfather account yet**: the requests follow the official Brewfather API documentation. Use of the API follows the [Brewfather API Terms of Service](https://docs.brewfather.app/legal/api-terms-of-service).

## Features

- **One device per hydrometer**, kept from one batch to the next: gravity, wort temperature, ABV, temperature of the current step of the fermentation profile, batch and step.
- The batches read every 5 to 30 minutes: one list plus one last reading per active batch, far below the 500 calls an hour Brewfather allows (the status widget counts them).
- **6 scene triggers**, **2 scene actions** and **3 dashboard widgets** (below), a **Test the connection** button.
- Brewfather limits handled: a 429 waits as long as its `Retry-After`, a missing scope is never retried in a loop.
- Four languages everywhere: English, French, German, Spanish.

## How it works

![Architecture: the hydrometer logs to Brewfather; the integration container reads the batches and the readings there and gives Gladys devices, scene events and widgets (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[gladys-brewfather container]
  I -- "hydrometers, changed states, scene events, widgets" --> G
  I -- "GET /v2/batches every 5-30 min (Basic user id + key)" --> B[Brewfather API]
  I -- "GET /v2/batches/:id/readings/last per active batch" --> B
  H[Hydrometer: iSpindel, Tilt, RAPT…] -- "reading every ~15 min" --> B
  S[(/data/state.json)] -- "trigger baselines, gravity of 7 days" --> I
```

From a reading to a scene:

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant B as Brewfather API
  participant H as iSpindel
  H->>B: reading 1.014, 19.4 °C
  I->>B: GET /v2/batches, then readings/last of #12 Pale Ale
  B-->>I: Fermenting, OG 1.052, profile Primary 19 °C, iSpindel GREEN
  I->>G: discovered devices (iSpindel GREEN)
  U->>G: Discover, add "iSpindel GREEN"
  G->>I: device created
  I->>G: gravity 1.014, ABV 5, profile 19 °C…
  Note over I: day 7: the profile goes to "Diacetyl rest 21 °C"
  I->>G: scene event fermentation_step_started (21 °C)
  G->>G: the scene sets the fermentation chamber to 21 °C
```

### Transport

`transports: ["cloud"]`: every request goes to `api.brewfather.app` with your user id and key; Gladys never talks to the hydrometer. `/data` keeps the trigger baselines, the hydrometers seen and the gravity of the last 7 days of each batch.

## Devices and features

| Feature             | Category / type                  | Unit | Notes                           |
| ------------------- | -------------------------------- | ---- | ------------------------------- |
| Gravity (SG)        | `counter-sensor` / `decimal`     | —    | Gladys has no gravity unit      |
| Wort temperature    | `temperature-sensor` / `decimal` | °C   | of the hydrometer               |
| Alcohol (% ABV)     | `counter-sensor` / `decimal`     | —    | (OG − SG) × 131.25              |
| Profile temperature | `temperature-sensor` / `decimal` | °C   | the current step of the profile |
| Batch               | `text` / `text`                  | —    | "#12 Pale Ale · Fermenting"     |
| Fermentation step   | `text` / `text`                  | —    | "Primary · 19 °C"               |

The external id comes from the type and the name of the hydrometer in its readings (`ispindel:GREEN`). Every feature is read-only.

## Scene triggers, actions and widgets

![Generated illustration of the three widgets: the fermentations, the gravity curve of a batch and the connection to the Brewfather API — not a screenshot](docs/assets/widgets.en.png)

Widgets:

- **Fermentations**: the batches fermenting and conditioning, gravity, temperature, ABV, a badge (fermenting, stable, conditioning, no reading), details on tap (OG, expected FG, attenuation, step, next step, next reminder, hydrometer), **Refresh**.
- **Gravity curve**: the gravity of one batch since its start, with gravity, ABV and attenuation now. Settings: the hydrometer (empty: the first batch fermenting).
- **Brewfather**: batches in progress, connection, last reading, calls of the hour against the 500 allowed, **Refresh**.

Scene triggers: the status of a batch changes (in Brewfather, never by Gladys), the fermentation is stable, a fermentation step starts, a batch reminder is due, a hydrometer stops sending, sends again.

Scene actions: set the status of a batch (by hydrometer or batch number, needs "Edit Batches"), read Brewfather now.

Examples:

- When a fermentation step starts → set the fermentation chamber thermostat to the step temperature.
- When the fermentation is stable → notify the gravity and ABV, set the batch to Conditioning.
- When a dry-hop reminder is due → notify.

## Requirements

- Gladys Assistant **5.3.0** or later (older instances cannot install it).
- A Brewfather plan with the API, and a hydrometer logging to Brewfather.
- A key of Brewfather, Settings → API keys, scope "Read Batches" (and "Edit Batches" for the status action), and the user id shown there.

## Installation

- **From the store**: Integrations → Brewfather → Install.
- **From the repository URL**: Integrations → external integration → `https://github.com/William-De71/gladys-brewfather`.
- **Developer mode**: run `npm start` with the variables given by Gladys (see Development).

## Configuration

| Field or button              | Default   | Meaning                                             |
| ---------------------------- | --------- | --------------------------------------------------- |
| User id                      | —         | Required, shown in Brewfather, Settings → API keys  |
| API key                      | —         | Required, a secret: never shown again, never logged |
| Reading interval             | 10 min    | 5, 10, 15 or 30 minutes                             |
| Stable gravity after         | 48 h      | Window of the "fermentation stable" trigger         |
| No reading after (hours)     | 3         | The "hydrometer stops sending" trigger              |
| Language of the device texts | automatic | Feature names, batch and step texts                 |
| Test the connection          | —         | Reads the batches now and lists those in progress   |

## Usage

1. Paste the user id and the key, then press **Test the connection** (Integrations → Brewfather → Configuration).
2. **Discover**, then add your hydrometers.
3. Add the **Fermentations**, **Gravity curve** and **Brewfather** widgets to a dashboard.
4. Build scenes with the triggers and the actions.

## Development

```bash
npm install
npm test                       # node --test, never touches the network
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR` (given by Gladys in developer mode), and the integration reads `TZ` (the dates of the widgets). `DEBUG=gladys-integration-sdk` shows the SDK logs.

The tests cover the API client (Basic credentials, paging, 401 / 403 / 429 with Retry-After / 5xx, unreachable API, odd ids kept out of URLs, spacing), the data model (gravities, ABV, attenuation, profile steps, reminders, stable gravity), the devices (the fields the Discovery screen requires, category / type pairs, units), the scene triggers, the widgets (`validateWidgetContent`), the manifest, the four languages, the release script, and the whole integration against the fake Gladys of the SDK and a fake API (hydrometers, triggers, actions, curve cache, refused key, missing scope, 429, restart). `test/structure.test.js` freezes every key users store.

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, your hydrometer, the result of "Test the connection" and the logs of the integration. Never paste your API key.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The API key is a `secret` field: never logged, never written to `/data`, sent only to `api.brewfather.app` over HTTPS. The integration asks only for the scopes it uses. Revoke the key in Brewfather, Settings → API keys, to stop the access at any time.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (user id, key and "Test the connection"), `discovery.png`, `device.png` (a hydrometer), `scene.png`.

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). Brewfather is a trademark of Warpkode AS. The API facts come from the official Brewfather API documentation; no code was copied. Thanks to the Gladys documentation and SDK.

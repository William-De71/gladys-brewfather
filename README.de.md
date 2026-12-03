# Gladys Brewfather

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-brewfather?sort=semver)](https://github.com/William-De71/gladys-brewfather/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-brewfather/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-brewfather/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Brewfather für Gladys Assistant](cover.jpg)

Externe Integration für [Gladys Assistant](https://gladysassistant.com) für **Brewfather**, die Heimbrau-App: die Messwerte Ihrer Spindel (iSpindel, Tilt, RAPT Pill, Float…), Ihre Sude und deren Gärprofil. Sie nutzt die offizielle Brewfather-API v2 mit Ihrem eigenen Schlüssel und ergänzt Szenenauslöser (Gärung stabil, neue Stufe des Profils zum Steuern einer Gärkammer, Erinnerung ans Hopfenstopfen…), Szenenaktionen und Dashboard-Widgets.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Nicht mit Brewfather verbunden. **Noch nicht mit einem echten Brewfather-Konto getestet**: Die Anfragen folgen der offiziellen Dokumentation der Brewfather-API. Die Nutzung der API folgt den [API Terms of Service von Brewfather](https://docs.brewfather.app/legal/api-terms-of-service).

## Funktionen

- **Ein Gerät je Spindel**, das von Sud zu Sud bleibt: Dichte, Würzetemperatur, Alkohol, Temperatur der aktuellen Stufe des Gärprofils, Sud und Stufe.
- Die Sude alle 5 bis 30 Minuten abgefragt: eine Liste plus ein letzter Messwert je aktivem Sud, weit unter den 500 Aufrufen pro Stunde, die Brewfather erlaubt (das Status-Widget zählt sie).
- **6 Szenenauslöser**, **2 Szenenaktionen** und **3 Dashboard-Widgets** (unten), eine Schaltfläche **Verbindung testen**.
- Grenzen von Brewfather beachtet: Ein 429 wartet sein `Retry-After` ab, eine fehlende Berechtigung wird nie in Schleife wiederholt.
- Vier Sprachen überall: Englisch, Französisch, Deutsch, Spanisch.

## Funktionsweise

![Architektur: Die Spindel sendet an Brewfather; der Container der Integration liest dort Sude und Messwerte und liefert Gladys Geräte, Szenenereignisse und Widgets (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[Container gladys-brewfather]
  I -- "Spindeln, geänderte Zustände, Szenenereignisse, Widgets" --> G
  I -- "GET /v2/batches alle 5-30 Min. (Basic Benutzer-ID + Schlüssel)" --> B[Brewfather-API]
  I -- "GET /v2/batches/:id/readings/last je aktivem Sud" --> B
  H[Spindel: iSpindel, Tilt, RAPT…] -- "Messwert etwa alle 15 Min." --> B
  S[(/data/state.json)] -- "Referenzen der Auslöser, Dichte über 7 Tage" --> I
```

Von einem Messwert zu einer Szene:

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant B as Brewfather-API
  participant H as iSpindel
  H->>B: Messwert 1.014, 19,4 °C
  I->>B: GET /v2/batches, dann readings/last von #12 Pale Ale
  B-->>I: Gärung, SW 1.052, Profil Primary 19 °C, iSpindel GREEN
  I->>G: gefundene Geräte (iSpindel GREEN)
  U->>G: Entdecken, „iSpindel GREEN“ hinzufügen
  G->>I: Gerät angelegt
  I->>G: Dichte 1.014, Alkohol 5, Profil 19 °C…
  Note over I: Tag 7: Das Profil geht auf „Diacetyl rest 21 °C“
  I->>G: Szenenereignis fermentation_step_started (21 °C)
  G->>G: Die Szene stellt die Gärkammer auf 21 °C
```

### Transport

`transports: ["cloud"]`: Jede Anfrage geht mit Ihrer Benutzer-ID und Ihrem Schlüssel an `api.brewfather.app`; Gladys spricht nie mit der Spindel. `/data` behält die Referenzen der Auslöser, die gesehenen Spindeln und die Dichte der letzten 7 Tage jedes Suds.

## Geräte und Funktionen

| Funktion         | Kategorie / Typ                  | Einheit | Hinweise                        |
| ---------------- | -------------------------------- | ------- | ------------------------------- |
| Dichte (SG)      | `counter-sensor` / `decimal`     | —       | Gladys hat keine Dichte-Einheit |
| Würzetemperatur  | `temperature-sensor` / `decimal` | °C      | der Spindel                     |
| Alkohol (% vol.) | `counter-sensor` / `decimal`     | —       | (SW − SG) × 131,25              |
| Profiltemperatur | `temperature-sensor` / `decimal` | °C      | die aktuelle Stufe des Profils  |
| Sud              | `text` / `text`                  | —       | „#12 Pale Ale · Gärung“         |
| Gärstufe         | `text` / `text`                  | —       | „Primary · 19 °C“               |

Die externe ID stammt aus Typ und Name der Spindel in ihren Messwerten (`ispindel:GREEN`). Alle Funktionen sind schreibgeschützt.

## Szenenauslöser, -aktionen und Widgets

![Generierte Illustration der drei Widgets: die Gärungen, die Dichtekurve eines Suds und die Verbindung zur Brewfather-API — kein Screenshot](docs/assets/widgets.de.png)

Widgets:

- **Gärungen**: die gärenden und reifenden Sude, Dichte, Temperatur, Alkohol, ein Badge (gärt, stabil, Reifung, kein Messwert), Details beim Antippen (SW, erwartete Restdichte, Vergärungsgrad, Stufe, nächste Stufe, nächste Erinnerung, Spindel), **Aktualisieren**.
- **Dichtekurve**: die Dichte eines Suds seit Beginn mit aktueller Dichte, Alkohol und Vergärungsgrad. Einstellung: die Spindel (leer: der erste gärende Sud).
- **Brewfather**: laufende Sude, Verbindung, letzte Abfrage, Aufrufe der Stunde gegenüber den 500 erlaubten, **Aktualisieren**.

Szenenauslöser: Der Status eines Suds ändert sich (in Brewfather, nie durch Gladys), die Gärung ist stabil, eine Gärstufe beginnt, eine Sud-Erinnerung ist fällig, eine Spindel sendet nicht mehr, sendet wieder.

Szenenaktionen: Status eines Suds setzen (über Spindel oder Sudnummer, „Edit Batches“ nötig), Brewfather jetzt abfragen.

Beispiele:

- Wenn eine Gärstufe beginnt → das Thermostat der Gärkammer auf die Stufentemperatur stellen.
- Wenn die Gärung stabil ist → Dichte und Alkohol melden, den Sud auf Reifung setzen.
- Wenn eine Erinnerung ans Hopfenstopfen fällig ist → melden.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (ältere Instanzen können sie nicht installieren).
- Ein Brewfather-Tarif mit API und eine Spindel, die an Brewfather sendet.
- Ein Schlüssel aus Brewfather, Einstellungen → API keys, Berechtigung „Read Batches“ (und „Edit Batches“ für die Status-Aktion), und die dort angezeigte Benutzer-ID.

## Installation

- **Aus dem Store**: Integrationen → Brewfather → Installieren.
- **Über die URL des Repositorys**: Integrationen → externe Integration → `https://github.com/William-De71/gladys-brewfather`.
- **Entwicklermodus**: `npm start` mit den von Gladys gegebenen Variablen starten (siehe Entwicklung).

## Konfiguration

| Feld oder Schaltfläche       | Standard    | Bedeutung                                                  |
| ---------------------------- | ----------- | ---------------------------------------------------------- |
| Benutzer-ID                  | —           | Pflicht, angezeigt in Brewfather, Einstellungen → API keys |
| API-Schlüssel                | —           | Pflicht, geheim: nie wieder angezeigt, nie geloggt         |
| Abfrageintervall             | 10 Min.     | 5, 10, 15 oder 30 Minuten                                  |
| Stabile Dichte nach          | 48 Std.     | Zeitraum des Auslösers „Gärung stabil“                     |
| Kein Messwert nach (Stunden) | 3           | Der Auslöser „Eine Spindel sendet nicht mehr“              |
| Sprache der Gerätetexte      | automatisch | Funktionsnamen, Texte zu Sud und Stufe                     |
| Verbindung testen            | —           | Liest die Sude jetzt und listet die laufenden auf          |

## Verwendung

1. Benutzer-ID und Schlüssel einfügen, dann **Verbindung testen** drücken (Integrationen → Brewfather → Konfiguration).
2. **Entdecken**, dann Ihre Spindeln hinzufügen.
3. Die Widgets **Gärungen**, **Dichtekurve** und **Brewfather** einem Dashboard hinzufügen.
4. Szenen mit den Auslösern und den Aktionen bauen.

## Entwicklung

```bash
npm install
npm test                       # node --test, nie mit Netzwerk
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<Sprache>.png
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR` (von Gladys im Entwicklermodus gegeben), und die Integration liest `TZ` (die Daten der Widgets). `DEBUG=gladys-integration-sdk` zeigt die Logs des SDK.

Die Tests decken den API-Client (Basic-Zugangsdaten, Seitenweise Abfrage, 401 / 403 / 429 mit Retry-After / 5xx, nicht erreichbare API, seltsame IDs aus URLs ferngehalten, Abstand), das Datenmodell (Dichten, Alkohol, Vergärungsgrad, Profilstufen, Erinnerungen, stabile Dichte), die Geräte (von der Entdeckung verlangte Felder, Kategorie-/Typ-Paare, Einheiten), die Szenenauslöser, die Widgets (`validateWidgetContent`), das Manifest, die vier Sprachen, das Release-Skript und die ganze Integration gegen das falsche Gladys des SDK und eine falsche API ab (Spindeln, Auslöser, Aktionen, Kurven-Cache, abgelehnter Schlüssel, fehlende Berechtigung, 429, Neustart). `test/structure.test.js` friert alle von Benutzern gespeicherten Schlüssel ein.

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (Minor vor 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub-Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel der Pull-Request wird zum Squash-Commit, dann zur Changelog-Zeile: auf Englisch und für den Benutzer schreiben (`pr-title.yml` prüft ihn). `CHANGELOG.md` nie von Hand bearbeiten.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen eine Pull-Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy-Keys kommen durch. Das Release pusht mit dem Deploy-Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf aus einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starten Sie sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Nach dem ersten Release das `ghcr.io`-Paket öffentlich machen (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melden Sie Probleme mit den Versionen von Gladys und der Integration, Ihrer Spindel, dem Ergebnis von „Verbindung testen“ und den Logs der Integration. Fügen Sie nie Ihren API-Schlüssel ein.

## Mitwirken

Issues und Pull-Requests sind willkommen. Führen Sie vor einer Pull-Request `npm run format:check && npm run lint && npm test` aus und lassen Sie jede externe ID und jeden gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Schwachstellen bitte vertraulich melden. Der API-Schlüssel ist ein `secret`-Feld: nie geloggt, nie in `/data` geschrieben, nur per HTTPS an `api.brewfather.app` gesendet. Die Integration verlangt nur die Berechtigungen, die sie nutzt. Widerrufen Sie den Schlüssel in Brewfather, Einstellungen → API keys, um den Zugriff jederzeit zu beenden.

## Kommende Screenshots

Die Bilder oben sind Illustrationen, keine Screenshots. Echte Screenshots kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (Benutzer-ID, Schlüssel und „Verbindung testen“), `discovery.png`, `device.png` (eine Spindel), `scene.png`.

## Lizenz

[Apache License 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). Brewfather ist eine Marke von Warpkode AS. Die API-Fakten stammen aus der offiziellen Dokumentation der Brewfather-API; kein Code wurde kopiert. Danke an die Dokumentation und das SDK von Gladys.

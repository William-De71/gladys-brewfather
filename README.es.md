# Gladys Brewfather

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-brewfather?sort=semver)](https://github.com/William-De71/gladys-brewfather/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-brewfather/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-brewfather/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Brewfather para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) para **Brewfather**, la app de elaboración casera de cerveza: las lecturas de su densímetro (iSpindel, Tilt, RAPT Pill, Float…), sus lotes y su perfil de fermentación. Usa la API oficial de Brewfather v2 con su propia clave y añade disparadores de escena (fermentación estable, nueva etapa del perfil para controlar una cámara de fermentación, recordatorio de dry hop…), acciones de escena y widgets.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Sin relación con Brewfather. **Aún no probada con una cuenta real de Brewfather**: las peticiones siguen la documentación oficial de la API de Brewfather. El uso de la API sigue los [API Terms of Service de Brewfather](https://docs.brewfather.app/legal/api-terms-of-service).

## Funciones

- **Un dispositivo por densímetro**, que se conserva de un lote al siguiente: densidad, temperatura del mosto, alcohol, temperatura de la etapa actual del perfil de fermentación, lote y etapa.
- Los lotes leídos cada 5 a 30 minutos: una lista más una última lectura por lote activo, muy por debajo de las 500 llamadas por hora que permite Brewfather (el widget de estado las cuenta).
- **6 disparadores de escena**, **2 acciones de escena** y **3 widgets** (abajo), un botón **Probar la conexión**.
- Límites de Brewfather respetados: un 429 espera su `Retry-After`, un permiso que falta nunca se reintenta en bucle.
- Cuatro idiomas en todas partes: inglés, francés, alemán, español.

## Cómo funciona

![Arquitectura: el densímetro envía sus lecturas a Brewfather; el contenedor de la integración lee allí los lotes y las lecturas y da a Gladys dispositivos, eventos de escena y widgets (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[contenedor gladys-brewfather]
  I -- "densímetros, estados cambiados, eventos de escena, widgets" --> G
  I -- "GET /v2/batches cada 5-30 min (Basic id de usuario + clave)" --> B[API Brewfather]
  I -- "GET /v2/batches/:id/readings/last por lote activo" --> B
  H[Densímetro: iSpindel, Tilt, RAPT…] -- "lectura cada ~15 min" --> B
  S[(/data/state.json)] -- "referencias de los disparadores, densidad de 7 días" --> I
```

De una lectura a una escena:

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant B as API Brewfather
  participant H as iSpindel
  H->>B: lectura 1.014, 19,4 °C
  I->>B: GET /v2/batches, luego readings/last del #12 Pale Ale
  B-->>I: Fermentando, DO 1.052, perfil Primary 19 °C, iSpindel GREEN
  I->>G: dispositivos descubiertos (iSpindel GREEN)
  U->>G: Descubrir, añade «iSpindel GREEN»
  G->>I: dispositivo creado
  I->>G: densidad 1.014, alcohol 5, perfil 19 °C…
  Note over I: día 7: el perfil pasa a «Diacetyl rest 21 °C»
  I->>G: evento de escena fermentation_step_started (21 °C)
  G->>G: la escena pone la cámara de fermentación a 21 °C
```

### Transporte

`transports: ["cloud"]`: cada petición va a `api.brewfather.app` con su id de usuario y su clave; Gladys nunca habla con el densímetro. `/data` guarda las referencias de los disparadores, los densímetros vistos y la densidad de los últimos 7 días de cada lote.

## Dispositivos y funciones

| Función                | Categoría / tipo                 | Unidad | Notas                              |
| ---------------------- | -------------------------------- | ------ | ---------------------------------- |
| Densidad (SG)          | `counter-sensor` / `decimal`     | —      | Gladys no tiene unidad de densidad |
| Temperatura del mosto  | `temperature-sensor` / `decimal` | °C     | del densímetro                     |
| Alcohol (% vol.)       | `counter-sensor` / `decimal`     | —      | (DO − SG) × 131,25                 |
| Temperatura del perfil | `temperature-sensor` / `decimal` | °C     | la etapa actual del perfil         |
| Lote                   | `text` / `text`                  | —      | «#12 Pale Ale · Fermentando»       |
| Etapa de fermentación  | `text` / `text`                  | —      | «Primary · 19 °C»                  |

El id externo viene del tipo y del nombre del densímetro en sus lecturas (`ispindel:GREEN`). Todas las funciones son de solo lectura.

## Disparadores, acciones de escena y widgets

![Ilustración generada de los tres widgets: las fermentaciones, la curva de densidad de un lote y la conexión a la API Brewfather — no es una captura de pantalla](docs/assets/widgets.es.png)

Widgets:

- **Fermentaciones**: los lotes fermentando y madurando, densidad, temperatura, alcohol, una insignia (fermentando, estable, maduración, sin lectura), detalles al tocar (DO, densidad final esperada, atenuación, etapa, siguiente etapa, próximo recordatorio, densímetro), **Actualizar**.
- **Curva de densidad**: la densidad de un lote desde su inicio, con densidad, alcohol y atenuación actuales. Ajuste: el densímetro (vacío: el primer lote fermentando).
- **Brewfather**: lotes en curso, conexión, última lectura, llamadas de la hora frente a las 500 permitidas, **Actualizar**.

Disparadores: cambia el estado de un lote (en Brewfather, nunca por Gladys), la fermentación es estable, empieza una etapa de fermentación, llega un recordatorio de lote, un densímetro deja de enviar, vuelve a enviar.

Acciones: cambiar el estado de un lote (por densímetro o número de lote, requiere «Edit Batches»), leer Brewfather ahora.

Ejemplos:

- Cuando empieza una etapa de fermentación → ajustar el termostato de la cámara de fermentación a la temperatura de la etapa.
- Cuando la fermentación es estable → notificar densidad y alcohol, pasar el lote a maduración.
- Cuando llega un recordatorio de dry hop → notificar.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (las instancias anteriores no pueden instalarla).
- Un plan de Brewfather con API y un densímetro que envíe a Brewfather.
- Una clave de Brewfather, Ajustes → API keys, permiso «Read Batches» (y «Edit Batches» para la acción de estado), y el id de usuario que aparece allí.

## Instalación

- **Desde la tienda**: Integraciones → Brewfather → Instalar.
- **Desde la URL del repositorio**: Integraciones → integración externa → `https://github.com/William-De71/gladys-brewfather`.
- **Modo desarrollador**: ejecute `npm start` con las variables que da Gladys (ver Desarrollo).

## Configuración

| Campo o botón                            | Por defecto | Función                                                        |
| ---------------------------------------- | ----------- | -------------------------------------------------------------- |
| Id de usuario                            | —           | Obligatorio, se muestra en Brewfather, Ajustes → API keys      |
| Clave de API                             | —           | Obligatoria, secreta: nunca se vuelve a mostrar ni se registra |
| Intervalo de lectura                     | 10 min      | 5, 10, 15 o 30 minutos                                         |
| Densidad estable tras                    | 48 h        | Periodo del disparador «fermentación estable»                  |
| Sin lectura tras (horas)                 | 3           | El disparador «un densímetro deja de enviar»                   |
| Idioma de los textos de los dispositivos | automático  | Nombres de las funciones, textos del lote y de la etapa        |
| Probar la conexión                       | —           | Lee los lotes ahora y lista los que están en curso             |

## Uso

1. Pegue el id de usuario y la clave y pulse **Probar la conexión** (Integraciones → Brewfather → Configuración).
2. **Descubrir** y añada sus densímetros.
3. Añada los widgets **Fermentaciones**, **Curva de densidad** y **Brewfather** a un panel.
4. Cree escenas con los disparadores y las acciones.

## Desarrollo

```bash
npm install
npm test                       # node --test, nunca toca la red
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<idioma>.png
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR` (los da Gladys en modo desarrollador), y la integración lee `TZ` (las fechas de los widgets). `DEBUG=gladys-integration-sdk` muestra los registros del SDK.

Las pruebas cubren el cliente de la API (credenciales Basic, paginación, 401 / 403 / 429 con Retry-After / 5xx, API inaccesible, ids raros fuera de las URL, espaciado), el modelo de datos (densidades, alcohol, atenuación, etapas del perfil, recordatorios, densidad estable), los dispositivos (campos que exige el descubrimiento, pares categoría / tipo, unidades), los disparadores, los widgets (`validateWidgetContent`), el manifiesto, los cuatro idiomas, el script de release y toda la integración frente al Gladys falso del SDK y una API falsa (densímetros, disparadores, acciones, caché de la curva, clave rechazada, permiso que falta, 429, reinicio). `test/structure.test.js` congela todas las claves que guardan los usuarios.

## Proceso de release

![Pipeline de release (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y luego calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (menor antes de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de release, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbalo en inglés, para el usuario (`pr-title.yml` lo comprueba). Nunca edite `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La release sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la release los llama, o láncelos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una release.
- Tras la primera release, haga público el paquete de `ghcr.io` (Package settings → Change visibility); si no, Gladys no puede descargarlo.

## Solución de problemas

Vea [docs/es.md](docs/es.md#solución-de-problemas). Informe de los problemas con las versiones de Gladys y de la integración, su densímetro, el resultado de «Probar la conexión» y los registros de la integración. Nunca pegue su clave de API.

## Contribuir

Las issues y pull requests son bienvenidas. Ejecute `npm run format:check && npm run lint && npm test` antes de abrir una pull request y mantenga sin cambios todos los ids externos y claves guardadas (ver [CLAUDE.md](CLAUDE.md)).

## Seguridad

Vea [SECURITY.md](SECURITY.md): informe de las vulnerabilidades en privado. La clave de API es un campo `secret`: nunca se registra, nunca se escribe en `/data`, solo se envía a `api.brewfather.app` por HTTPS. La integración solo pide los permisos que usa. Revoque la clave en Brewfather, Ajustes → API keys, para retirar el acceso en cualquier momento.

## Capturas por venir

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (id de usuario, clave y «Probar la conexión»), `discovery.png`, `device.png` (un densímetro), `scene.png`.

## Licencia

[Apache License 2.0](LICENSE) — vea también [NOTICE](NOTICE). Brewfather es una marca de Warpkode AS. Los datos de la API vienen de la documentación oficial de la API de Brewfather; no se copió ningún código. Gracias a la documentación y al SDK de Gladys.

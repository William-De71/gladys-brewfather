# Brewfather

## Presentación

Esta integración lleva sus lotes de **Brewfather** a Gladys: las lecturas de su densímetro (iSpindel, Tilt, RAPT Pill, Float, Plaato…), el perfil de fermentación del lote y sus recordatorios. Usa la **API oficial de Brewfather v2**, con su id de usuario y una clave de API que usted crea en Brewfather.

- Un dispositivo de Gladys por **densímetro**, que se conserva de un lote al siguiente: densidad (SG), temperatura del mosto, alcohol, temperatura de la etapa actual del perfil de fermentación, el lote y la etapa en texto.
- Disparadores de escena (cambio de estado de un lote, fermentación estable, empieza una etapa, recordatorio de lote, densímetro silencioso o de vuelta) y acciones de escena (cambiar el estado de un lote, leer ahora).
- Tres widgets del panel: los lotes fermentando y madurando, la curva de densidad de un lote y la conexión.

**Transporte: nube.** Su densímetro envía sus lecturas a Brewfather; Gladys las lee allí cada 5 a 30 minutos (10 por defecto), nunca en el propio densímetro. Sus datos de elaboración ya están en Brewfather; la integración solo añade la copia que guarda Gladys.

Sin relación con Brewfather. Aún no probada con una cuenta real de Brewfather: indique lo que funciona y lo que no.

![Ilustración generada de los tres widgets: las fermentaciones (Pale Ale a 1.014, 19,4 °C, 5 % vol.; Oatmeal Stout madurando), la curva de densidad de la Pale Ale con su densidad, alcohol y atenuación, y la conexión a la API Brewfather — no es una captura de pantalla](https://raw.githubusercontent.com/William-De71/gladys-brewfather/main/docs/assets/widgets.es.png)

## Requisitos previos

- Gladys Assistant **5.3.0** o posterior.
- Una cuenta de Brewfather cuyo plan incluya la API, y un densímetro que envíe sus lecturas a Brewfather (configurado en Brewfather, Ajustes → Integraciones).
- Una **clave de API**: en Brewfather, abra **Ajustes → API keys**, cree una clave con el permiso **Read Batches** (añada **Edit Batches** si una escena debe cambiar el estado de un lote) y anote el **id de usuario** que aparece. Use una clave solo para Gladys: podrá revocarla en cualquier momento sin tocar sus otras herramientas.

## Configuración

En Gladys, abra **Integraciones → Brewfather**:

| Campo                                    | Descripción                                                                                     |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Id de usuario                            | Se muestra en Brewfather, Ajustes → API keys.                                                   |
| Clave de API                             | Permiso «Read Batches» (y «Edit Batches» para la acción de estado). Solo se envía a Brewfather. |
| Intervalo de lectura                     | Cada 5, 10, 15 o 30 minutos (10 por defecto). Brewfather permite 500 llamadas por hora.         |
| Densidad estable tras                    | 24, 48 o 72 horas (48 por defecto): el periodo del disparador «fermentación estable».           |
| Sin lectura tras (horas)                 | 1 a 48 (3 por defecto): el disparador «un densímetro deja de enviar».                           |
| Idioma de los textos de los dispositivos | Nombres de las funciones, textos del lote y de la etapa; automático por defecto.                |

Pulse **Probar la conexión**: la integración lee sus lotes y lista los que están en curso con su densímetro. Después abra la pestaña **Descubrir** y añada sus densímetros: nada se crea sin usted. Un densímetro aparece en cuanto envía una lectura a un lote fermentando o madurando.

## Uso

### Dispositivos

| Función                | Tipo en Gladys             | Notas                                                                 |
| ---------------------- | -------------------------- | --------------------------------------------------------------------- |
| Densidad (SG)          | Contador, sin unidad       | La última lectura, p. ej. 1.014 (Gladys no tiene unidad de densidad). |
| Temperatura del mosto  | Sensor de temperatura (°C) | Medida por el densímetro.                                             |
| Alcohol (% vol.)       | Contador, sin unidad       | (DO − SG) × 131,25, con la DO medida (si no, la prevista).            |
| Temperatura del perfil | Sensor de temperatura (°C) | La temperatura de la etapa actual del perfil de fermentación.         |
| Lote                   | Texto                      | «#12 Pale Ale · Fermentando», o «Ningún lote en curso».               |
| Etapa de fermentación  | Texto                      | «Primary · 19 °C».                                                    |

La etapa del perfil se calcula desde la fecha de inicio de la fermentación y la duración de cada etapa (rampa y luego duración), tal como las planifica Brewfather.

### Widgets del panel

- **Fermentaciones**: cada lote fermentando o madurando con su densidad, temperatura y alcohol, una insignia (fermentando, estable, maduración, sin lectura). Toque un lote para ver sus detalles: estilo, densidad original y final esperada, atenuación, días de fermentación, etapa hasta cuándo, siguiente etapa, próximo recordatorio, densímetro y su batería. **Actualizar** lee ahora.
- **Curva de densidad**: la densidad de un lote desde su inicio (300 puntos como máximo), con su densidad, alcohol y atenuación actuales. Elija el densímetro en los ajustes del widget; vacío, el primer lote fermentando.
- **Brewfather**: los lotes fermentando y madurando, el estado de la conexión, la última lectura, las llamadas de la última hora frente a las 500 permitidas, un botón **Actualizar**.

### Escenas

Disparadores:

- **Cambia el estado de un lote** (se puede limitar a un estado): en Brewfather, nunca por Gladys. Variables: lote, número, estado, estado anterior.
- **La fermentación es estable** (por densímetro): la densidad ha variado 0,001 como máximo en el periodo de la configuración. Variables: densidad, alcohol, atenuación.
- **Empieza una etapa de fermentación** (por densímetro): una nueva etapa del perfil, con su temperatura y la anterior.
- **Llega un recordatorio de lote** (se puede limitar a un tipo: dry hop, embotellado, fin de fermentación…).
- **Un densímetro deja de enviar** / **vuelve a enviar** (por densímetro): ninguna lectura durante las horas de la configuración con el lote activo.

Acciones:

- **Cambiar el estado de un lote**: el lote de un densímetro, o un lote reciente por su número (requiere «Edit Batches»; salidas: nombre del lote, estado).
- **Leer Brewfather ahora**: salidas: lotes fermentando y madurando.

Ejemplos:

- Cuando empieza una etapa de fermentación → ajustar el termostato de la cámara de fermentación a {{triggerEvent.data.target_temperature}} °C.
- Cuando la fermentación es estable → notificar «{{triggerEvent.data.batch_name}} ha terminado: {{triggerEvent.data.gravity}}, {{triggerEvent.data.abv}} % vol.» y pasar el lote a maduración.
- Cuando llega un recordatorio de «dry hop» → notificar «Hora del dry hop de {{triggerEvent.data.batch_name}}».
- Cuando un densímetro deja de enviar → alerta: probablemente tiene la batería vacía.

### Transporte

El catálogo muestra la insignia **nube**: cada petición va a `api.brewfather.app` con su id de usuario y su clave. La integración solo lee sus lotes y lecturas, y solo cambia el estado de un lote si una escena lo pide; nada va al autor de la integración ni a otro servicio, y lo que guarda (la densidad de los últimos 7 días, para los disparadores) se queda en su Gladys. El uso de la API sigue las [condiciones de uso de la API de Brewfather](https://docs.brewfather.app/legal/api-terms-of-service).

## Solución de problemas

- **«Brewfather rechaza el id o la clave de API»**: compruebe ambos en Ajustes → API keys, o cree una clave nueva.
- **«Falta un permiso»**: la clave no tiene «Read Batches»; cree una clave con él. Sin «Edit Batches», solo falla la acción de estado.
- **Ningún densímetro en Descubrir**: el densímetro debe haber enviado una lectura a un lote fermentando o madurando; una lectura manual no tiene densímetro.
- **«Demasiadas peticiones»**: la clave se comparte con otras herramientas; la integración espera lo que pide Brewfather. Dé a Gladys su propia clave.
- **Insignia «Sin lectura»**: el densímetro no ha enviado nada durante las horas de la configuración (batería, Wi-Fi, registro configurado en otro lote).
- Informe de un problema en [GitHub](https://github.com/William-De71/gladys-brewfather/issues) con su versión de Gladys, la versión de la integración y el resultado de «Probar la conexión».

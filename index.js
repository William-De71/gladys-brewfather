// -----------------------------------------------------------------------------
// Entry point of the Brewfather external integration.
//
// Home-brewing batches of Brewfather, through the official Brewfather REST
// API v2 and an API key the user creates in Brewfather (Settings → API keys):
//   - devices: one per hydrometer sending its readings to Brewfather
//     (iSpindel, Tilt, RAPT Pill, Float…): gravity, wort temperature, ABV,
//     the temperature of the fermentation profile, the batch and its step
//     (see src/device.js);
//   - scene triggers: batch status changed, fermentation stable, new step of
//     the fermentation profile, batch reminder due, readings stopped / resumed;
//   - scene actions: set the status of a batch, read now;
//   - dashboard widgets: the batches in progress, the gravity curve, the
//     connection.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
//   TZ (the timezone of Gladys: the dates of the widgets)
// The SDK reads the first three: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';
import { createBrewfatherApi } from './src/brewfather-api.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const gladys = new GladysIntegration();
createApp(gladys, { api: createBrewfatherApi({ userAgent: `gladys-brewfather/${version}` }) });

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the Brewfather integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});

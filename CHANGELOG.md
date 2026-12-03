# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - 2026-12-03

### Added

- Brewfather home brewing through the official Brewfather API v2, with the user id and an API key created in Brewfather; the batches read every 5 to 30 minutes, far below the 500 calls an hour allowed, a "Test the connection" button.
- One device per hydrometer that sends its readings to Brewfather (iSpindel, Tilt, RAPT Pill, Float…), kept from one batch to the next: gravity, wort temperature, alcohol by volume, the temperature of the current step of the fermentation profile, the batch and its step.
- Scene triggers: the status of a batch changes, the fermentation is stable, a fermentation step starts (to drive a fermentation chamber), a batch reminder is due (dry hop, bottling day…), a hydrometer stops or starts sending again.
- Scene actions: set the status of a batch, read Brewfather now.
- Dashboard widgets: the batches fermenting and conditioning (gravity, temperature, ABV, profile step and details on tap), the gravity curve of a batch, and the connection to the Brewfather API.
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-brewfather/releases/tag/v0.1.0

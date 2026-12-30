# Geo Copter

A 16-bit style geography game. Fly a helicopter over a pixel-art map and find each place before the timer runs out.

**[Play it now](https://brianwilgus.github.io/geocopter/)** in your browser.

- **Play offline:** open `dist/geo-copter.html`, or run `npm start` and go to http://localhost:8123
- **Controls:** arrows or WASD to fly (or hold the mouse / a finger where you want to go), Tab for the flight log, P to pause, M for sound, F for the frame rate
- **Free fly:** practice any city set with no timer. An arrow, distance and compass direction lead to the next city; Enter skips to another one
- **Settings:** (title screen or pause menu) clouds, road traffic and water shimmer can each be Auto, On or Off. Auto hides them only if the game drops below 60 frames per second
- **Requirements:** Node 22 or newer for the tools; no packages to install

## How it fits together

| Path | What it does |
| --- | --- |
| `src/` | The game. `session.js` holds the rules and tuning numbers (speed, glow distance, border limits); `ground.js` picks start and landing spots |
| `packs/` | Finished maps the game loads, listed in `packs/index.json` |
| `tools/packs/*.mjs` | One definition file per map: area, places, difficulty sets, labels |
| `tools/build-map.mjs`, `tools/lib/draw.mjs` | Turn real geographic data into the pixel-art map |
| `data/` | Downloaded source data (not needed to play) |

The live site is served by GitHub Pages straight from `main`, so anything merged there goes live within a minute or two.

After changing anything in `src/` or `packs/`, run `npm run build` to refresh the single-file version. Run `npm test` to check the rules and map data.

## Changing destinations on an existing map

Edit `towns` and `sets` in `tools/packs/georgia.mjs`, then run `npm run map && npm run build`. A set can hold any kind of place, as long as it has a name and a longitude/latitude.

## Adding another US state

1. Copy `tools/packs/georgia.mjs` to, say, `tennessee.mjs`. Set `id`, `name`, the Census `fips` code, `bounds`, `projection`, `start`, places and labels.
2. Run `node tools/fetch-data.mjs tennessee`, then `node tools/build-map.mjs tennessee`.
3. Add `"tennessee"` to `packs/index.json` and run `npm run build`. The title screen then lets players switch maps with left/right.

Maps outside the lower 48 states need different source data, because the land cover, road and river sources are US government ones. The game itself only needs the two files in `packs/`, so any tool that writes the same format will work.

## Data sources

US Census Bureau TIGER/Line and cartographic boundaries (2023), USGS National Hydrography Dataset, MRLC National Land Cover Database (2021), and Terrain Tiles on AWS.

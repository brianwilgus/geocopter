# Geo Copter

A 16-bit style geography game. Fly a helicopter over a pixel-art map and find each place before the timer runs out, or pick up passengers and take them where they ask.

**[Play it now](https://brianwilgus.github.io/geocopter/)** in your browser.

- **Play offline:** each state is one file you can download and open in a browser, no internet needed. [Pick a state](#picture-guide)
- **Run it yourself:** `npm start`, then go to http://localhost:8123
- **Controls:** arrows or WASD to fly (or hold the mouse where you want to go), Tab for the flight log, P to pause, M for sound, F for the frame rate
- **Phones and tablets:** play upright or sideways, and turn the device whenever you like. Hold a finger where you want to go. The two buttons in the top corner pause the game and open the flight log

![The title screen, with a helicopter flying itself behind the menu](docs/title.png)

## Ways to play

Every mode has its own difficulty. Easy covers 10 major cities, Medium 16 and Hard 24.

| | |
| --- | --- |
| **Find Cities**<br>You get one city at a time and a timer. Fly over the city to find it. It starts to glow once you are close, and quicker finds score more. | <img src="docs/find-cities.png" width="400" alt="Flying to a city that has started to glow"> |
| **Passengers**<br>Find a waiting passenger, land beside them, and take them where they ask. Then the next one calls. Trips keep getting tighter and one missed trip ends the run, but there is always enough time for a direct flight. Hard adds the landmarks as stops. | <img src="docs/passengers.png" width="400" alt="A passenger asking for a ride"> |
| **Free Fly**<br>No timer and no score. An arrow, a distance and a compass direction lead you to the next city, and Enter skips to another. All the landmark names are shown, so this is the place to learn the map. | <img src="docs/free-fly.png" width="400" alt="Following the arrow with the flight log open"> |

When a run ends, the results screen labels every place on the map, and you can fly around to see where the ones you missed were.

### Choosing a state

There are two to fly, Georgia and Florida. Pick **State** on the title screen and choose a postcard. The postmark counts the places you have seen there. Your helicopters come with you, each state keeps its own scores and logbook pages, and the game opens on the state you played last.

<img src="docs/states.png" width="480" alt="Two postcards to choose from, with Georgia in front">

### Finding your way

- **Roads and water:** highway shields and the names of rivers and lakes are on the map
- **City and landmark names:** fly over any city or landmark and its name appears, then stays on the map for the rest of that flight. Every landmark has its own icon
- **Latitude and longitude:** there is a line every half degree, and your own position is always at the bottom left
- **Compass and speed:** shown at the bottom left while you are moving, under the name of your helicopter
- **Flight log (Tab):** lists each place with its latitude, longitude and distance from you in miles
- **State line:** fly over another state and the map turns grey, with an arrow pointing back. Open water is free to cross, unless you go a long way out to sea

### The garage

![The garage, with the helicopter you fly, its paint and the ones still to earn](docs/garage.png)

There are twelve machines to fly, each with its own size, sound and paint. You start with the Ranger and earn the rest. Winning means finding 80% of the cities, or delivering 5 passengers on Easy, 6 on Medium or 8 on Hard.

| Helicopter | How to earn it |
| --- | --- |
| **Ranger** | Yours from the start |
| **Bubble** | Win Find Cities on Easy |
| **Bumblebee** | Win Find Cities on Easy 5 times, or find every city before the time to beat |
| **Channel 5** | Win Find Cities on Medium |
| **Lake Hopper** | Win Find Cities on Medium 5 times, or beat the time. It can land on water |
| **Seahawk** | Win Find Cities on Hard |
| **Dolphin** | Win Passengers on Easy |
| **Nightline** | Win Passengers on Medium |
| **Arrow** | Win Passengers on Hard |
| **Skyfan** | Win Passengers on Hard 5 times, or deliver 16 in one go |
| **???** | Something is under a tarp |
| **???** | So is something else |

Faster machines leave more time to look around, and winning flights in a helicopter unlocks more paint for it. Free Fly is the place to try them out.

### Day and night

![City Lights over Atlanta: dark land, glowing streets and highways, and a searchlight showing the map in daylight colors](docs/night.png)

Every flight takes off at ten in the morning, and the sun moves on as you play. In Find Cities the last city is at sunrise. In Passengers each drop-off takes about two hours, so the sun sets around the fifth and rises again around the tenth. Free Fly has a fifteen-minute day. The little picture in the corner shows where the sun or moon is.

After dark, look for the glow. Lights come from the buildings and highways on the map, so big cities shine brightest, and your searchlight shows the land ahead in its daytime colors.

![Sunset over Savannah and the coast](docs/sunset.png)

To stay in one light, choose Day, Sunset, Moonlight or City Lights in Settings. There is one more sky for anyone who finds every city in a single City Lights flight.

### The pilot's logbook

![A logbook page about the Big Chicken, with its picture, story and the day it was first seen](docs/logbook.png)

Fly over any city or landmark, in any mode, and it gets a page in your logbook: its picture, the story behind it, and the day and helicopter you first saw it in. Pages you have not filled in show only a latitude and longitude to look for. The first page keeps your totals and your rank, from New Pilot to Georgia Expert. There is one page nobody will explain.

Scores, helicopters and the logbook are saved in your browser, so each device keeps its own.

### Settings

Open Settings from the title screen or the pause menu. Choose the sky, or keep the full day. Clouds, road traffic and water shimmer can each be Auto, On or Off. Auto hides them only if the game drops below 60 frames per second. You can also hide the latitude and longitude lines, mute the sound, or show the frame rate.

<!-- guide:start -->
## Picture guide

Every city and landmark has a picture and a story. Pick a postcard to read about the places in that state.

<a href="docs/georgia.md"><img src="docs/postcards/georgia.png" width="400" alt="Greetings from Georgia"></a>
<a href="docs/florida.md"><img src="docs/postcards/florida.png" width="400" alt="Greetings from Florida"></a>

- **Georgia:** [picture guide](docs/georgia.md), or [play it offline](dist/geo-copter-georgia.html)
- **Florida:** [picture guide](docs/florida.md), or [play it offline](dist/geo-copter-florida.html)
<!-- guide:end -->

## How it fits together

The tools need Node 22 or newer. There are no packages to install.

| Path | What it does |
| --- | --- |
| `src/` | The game. `session.js` holds the rules and tuning numbers (speed, how close a place glows or shows its name, border limits); `passenger.js` holds Passenger Mode and its timing; `ground.js` picks start and landing spots |
| `src/copters.js` | The helicopters: shapes, paint, speed and turning, all drawn by code |
| `src/hangar.js`, `src/garage.js` | How each helicopter is earned, and the garage screen |
| `src/sky.js` | The light at each hour, what moves the sun, and the choice of skies |
| `src/logbook.js`, `src/pages.js` | What the logbook remembers, and its pages |
| `src/postcards.js`, `tools/lib/card.mjs` | The state picker: paints the postcards, from pictures cut out of each finished map |
| `src/screen.js` | The pixel screen: 320x200 on a computer, or the device's own shape on a phone or tablet |
| `packs/` | Finished maps the game loads, listed in `packs/index.json` |
| `tools/packs/*.mjs` | One definition file per map: area, places, difficulty sets, labels |
| `tools/build-map.mjs`, `tools/lib/draw.mjs` | Turn real geographic data into the pixel-art map |
| `tools/lib/icons.mjs` | Landmark icons, drawn as text grids |
| `tools/build-guide.mjs`, `tools/packs/*-guide.mjs` | Make the pictures in `docs/` and a picture guide page for each state from the game itself |
| `data/` | Downloaded source data (not needed to play) |

The live site is served by GitHub Pages straight from `main`, so anything merged there goes live within a minute or two.

After changing anything in `src/` or `packs/`, run `npm run build` to refresh the offline files in `dist/`, one for each state. Run `npm test` to check the rules and map data, and to play every mode from start to finish, by keyboard and by touch.

## Changing destinations on an existing map

Edit `towns` and `sets` in `tools/packs/georgia.mjs`, then run `npm run map && npm run build`. A set can hold any kind of place, as long as it has a name and a longitude/latitude.

Every map has the same number of landmarks as cities, currently 24 of each. The map build stops with an error if they differ, and `npm test` checks it too.

To add a landmark, draw its icon in `tools/lib/icons.mjs` and list it under `landmarks` in the map's definition file with a name and position.

Every place also needs a name and a short story in `tools/packs/georgia-guide.mjs`, which fills both the logbook and the picture guide. The map build stops if one is missing. Run `node tools/build-guide.mjs georgia` afterwards to refresh the state's page, or `npm run guide` to refresh every page and the pictures in this README.

## Adding another state

[Rules for every state and province](docs/STATE-RULES.md) covers what every map shares, what makes each one its own, and a step-by-step checklist.

The game itself only needs the two files in `packs/`, so any tool that writes the same format will work.

## Data sources

US Census Bureau TIGER/Line and cartographic boundaries (2023), USGS National Hydrography Dataset, MRLC National Land Cover Database (2021), and Terrain Tiles on AWS. Florida's reefs, seagrass and mangroves come from the Florida Fish and Wildlife Conservation Commission (Unified Reef Map v2.2 and Mangroves).

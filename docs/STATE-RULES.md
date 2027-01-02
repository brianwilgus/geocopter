# Rules for every state and province

Georgia set the pattern. Every new map is the same game in a new place, so a player who knows one state knows them all.

## What stays the same everywhere

1. **Real maps at actual size.** Borders, roads, rivers, land cover and city positions come from real geographic data. Every map uses Georgia's scale of 300 meters per pixel, so a bigger state really is a longer flight.
2. **One garage.** Helicopters, paint and unlocks are shared by every map and saved on the player's device. New vehicles, colors and options are added to this garage, never to a separate one for a state.
3. **The same day and night.** The sun moves with the player's progress, and the light, city glow, searchlight and sky settings look and work the same.
4. **The same controls.** Keyboard, mouse and touch all work, on computers and on phones held either way.
5. **The same easter eggs.** The crashed UFO can turn up in any state, and Night Vision is earned the same way.
6. **The same difficulty levels.**

   | Level | Cities | Landmarks |
   | --- | --- | --- |
   | Easy | 10 | |
   | Medium | 16: the Easy ones and 6 more | |
   | Hard | 24: the Medium ones and 8 more | Also passenger stops |

7. **As many landmarks as cities.** That is 24 of each. All of them are on the map at every level.
8. **The same ways to find your way.** Highway shields, names of rivers and lakes, city and landmark names, latitude and longitude, and the state or province line as the boundary. Open water is free to cross. Only other states' land, or going a long way out to sea, turns the map grey.
9. **A full logbook.** Every city and landmark has a page with its picture and story.
10. **An up-to-date README.** It changes along with the game.

## What makes each state its own

11. **Its own personality.** Before drawing anything, sum up the state's character in a sentence or two: what it is known for, what it looks like, and what its own people joke about. Georgia is peaches and mountains. Florida is beaches, neon and glamour, with everyone home in time for the early-bird special. Let that guide the icons, colors, story choices and jokes.
12. **Jokes a local would laugh at.** Tease the place and its reputation, never a group of people. The stories stay true (rule 16), and the humor is in how they are told.
13. **A good mix of landmarks.** Spread them out so there is something to find in every corner. Include all three kinds:
    - natural places, such as mountains, swamps, canyons and islands
    - things people made, such as lighthouses, forts and bridges
    - really quirky things that locals will recognize, such as Georgia's Big Chicken and Titan Missile
14. **Shared tiles first, new ones when a place needs them.** Trees, farms, suburbs, city blocks, rivers and swamps are drawn the same way everywhere, so every map looks like the same game. Add a new kind of tile when the real place would look wrong without it, and make it available to every map.
15. **Well-chosen cities.** Easy has the best-known cities, spread across the state. Medium and Hard add smaller ones and fill the gaps.

## How we work

16. **Check every fact.** Confirm each story with a reliable source, and note the source in a comment beside the story. If it can't be confirmed, leave it out. Say so when something is only a legend or a claim.
17. **Never break a player's save.** An update must keep everyone's helicopters, paint, scores and logbook. Once a map is live, don't rename the ids of its places, levels or helicopters, or the map itself.
18. **Improvements go to every map.** Build features from the map data instead of for one state, so that older states get them too.
19. **Tiny states share a map.** If 24 cities and 24 landmarks don't fit at the normal scale, join neighbors into one region, such as New England. Don't change the scale.
20. **Test, then play.** All automatic tests pass on every map. Then a person plays it on a computer and on a phone before it goes live.

## Checklist for a new state

Copy this list for each state. Steps marked **(stops you)** fail the map build or the tests if they are wrong. The rest need a person to check them.

**Choose the places**

- [ ] The state's personality, in a sentence or two
- [ ] 24 cities, sorted into Easy (10), Medium (6 more) and Hard (8 more)
- [ ] The same number of landmarks as cities **(stops you)**
- [ ] A story for every place **(stops you)**, with its source noted
- [ ] Landmarks of all three kinds: natural, made by people, and quirky
- [ ] Icons for the landmarks, in `tools/lib/icons.mjs`

**Build the map**

- [ ] Copy `tools/packs/georgia.mjs` to, say, `florida.mjs`. Set `id`, `name`, the Census `fips` code, `bounds`, `projection`, `start`, places and labels. Leave `metersPerPixel` at 300
- [ ] Write the stories in `tools/packs/florida-guide.mjs`
- [ ] Run `node tools/fetch-data.mjs florida`, then `node tools/build-map.mjs florida`
- [ ] Add `"florida"` to `packs/index.json` and run `npm run build`

**Check it**

- [ ] `npm test` passes. It checks that cities are inside the border and that names never cover each other **(stops you)**
- [ ] Known distances between cities match the real ones. Add a test like Georgia's
- [ ] Coast, rivers, highways and land colors look right beside a real map
- [ ] Play Find Cities, Passengers and Free Fly, by day and by night
- [ ] Play on a phone, upright and sideways. Check that it runs smoothly
- [ ] An existing player's garage, scores and Georgia logbook are still there

**Finish**

- [ ] Picture guide made with `node tools/build-guide.mjs florida`, and looked over. It opens with the `about` lines from the map's definition file. The README links to it once the state is in `packs/index.json` and `npm run guide` has run
- [ ] README updated. `npm run guide` adds the state's guide and offline links

## To do before the second state

These parts of the project still assume that Georgia is the only map.

- [x] **State picker:** a rack of "Greetings from" postcards, and the game opens on the last state played. The row on the title screen appears once there are two maps. Each map file needs a `card` block: a scene (drawn in `src/postcards.js`), five sky colors, an ink color, one place for each letter of the name, and a landmark for the stamp. The map build cuts the pictures into `packs/<id>-card.json`
- [x] **Picture guide:** each state has its own page in `docs/`, and the README links to them by postcard
- [x] **Tests:** the map checks run on every map, and `tests/ending.test.mjs` plays every mode to the end on every state
- [x] **Land colors:** a map's `look` can recolor the shared palette and swap in its own colors, up to 128 in all. The city lights find buildings and roads by their place in the palette, so those must not move. Florida uses all 128
- [x] **Swapping maps:** the game downloads the next map, lets go of the old one, and only then unpacks the new one, because big states use much more memory
- [x] **Failed downloads:** if a map can't be downloaded, the game stays on the state it was on and says so on the postcard rack
- [x] **Offline files:** `npm run build` makes one file per state in `dist/`, so each download stays small. They have no state picker, because each holds one map

Maps outside the lower 48 states also need different source data. The land cover source covers only those 48, and the road and river sources are US government ones.

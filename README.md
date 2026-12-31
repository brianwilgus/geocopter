# Geo Copter

A 16-bit style geography game. Fly a helicopter over a pixel-art map and find each place before the timer runs out, or pick up passengers and take them where they ask.

**[Play it now](https://brianwilgus.github.io/geocopter/)** in your browser.

- **Play offline:** open `dist/geo-copter.html`, or run `npm start` and go to http://localhost:8123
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

### Finding your way

- **Roads and water:** highway shields and the names of rivers and lakes are on the map
- **City and landmark names:** fly over any city or landmark and its name appears, then stays on the map for the rest of that flight. Every landmark has its own icon
- **Latitude and longitude:** there is a line every half degree, and your own position is always at the bottom left
- **Compass and speed:** shown at the bottom left while you are moving, under the name of your helicopter
- **Flight log (Tab):** lists each place with its latitude, longitude and distance from you in miles
- **State line:** cross it and the map turns grey, with an arrow pointing back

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
## Picture guide to Georgia

These are the 24 cities and 24 landmarks in the game, as they look from the helicopter.

### Cities

The level is the easiest one that includes the city.

| On the map | City | What makes it special |
| --- | --- | --- |
| <img src="docs/places/atlanta.png" width="240" alt="Atlanta on the game map"> | **Atlanta**<br>33.8° N, 84.4° W<br>Easy | It began in 1837 as the end of a railroad line and was simply called Terminus. The first Coca-Cola was poured at a downtown pharmacy in 1886, and the Summer Olympics came to town in 1996. |
| <img src="docs/places/savannah.png" width="240" alt="Savannah on the game map"> | **Savannah**<br>32.1° N, 81.1° W<br>Easy | Georgia's first city, founded in 1733. James Oglethorpe planned it around leafy public squares, and 22 of the original 24 are still there to stroll through. |
| <img src="docs/places/augusta.png" width="240" alt="Augusta on the game map"> | **Augusta**<br>33.5° N, 82.0° W<br>Easy | Georgia's second-oldest city sits on the Savannah River. The Godfather of Soul, James Brown, grew up here, and a life-size bronze of him stands downtown on Broad Street. |
| <img src="docs/places/columbus.png" width="240" alt="Columbus on the game map"> | **Columbus**<br>32.5° N, 85.0° W<br>Easy | Old dams were removed to let the Chattahoochee run wild again, so you can raft big whitewater right through downtown. It was also home to blues pioneer Ma Rainey. |
| <img src="docs/places/macon.png" width="240" alt="Macon on the game map"> | **Macon**<br>32.8° N, 83.6° W<br>Easy | More than 300,000 Yoshino cherry trees turn the city pink every March. Little Richard, Otis Redding and the Allman Brothers Band all launched their careers here. |
| <img src="docs/places/athens.png" width="240" alt="Athens on the game map"> | **Athens**<br>34.0° N, 83.4° W<br>Easy | A college town with an outsized sound: the B-52s and R.E.M. both started here. It also has a white oak known as the Tree That Owns Itself. |
| <img src="docs/places/albany.png" width="240" alt="Albany on the game map"> | **Albany**<br>31.6° N, 84.2° W<br>Easy | Birthplace of Ray Charles. In a riverside plaza, a bronze Ray sits at a grand piano, slowly turning while his music plays. |
| <img src="docs/places/valdosta.png" width="240" alt="Valdosta on the game map"> | **Valdosta**<br>30.8° N, 83.3° W<br>Easy | Football country. The Valdosta High Wildcats have won more than 900 games and spent decades as the winningest high school team in the nation. |
| <img src="docs/places/rome.png" width="240" alt="Rome on the game map"> | **Rome**<br>34.3° N, 85.2° W<br>Easy | Named for the other Rome because it, too, is built among seven hills. A bronze Capitoline Wolf, sent from Italy in 1929, stands in front of City Hall. |
| <img src="docs/places/brunswick.png" width="240" alt="Brunswick on the game map"> | **Brunswick**<br>31.1° N, 81.5° W<br>Easy | Claims to be the birthplace of Brunswick stew, though a Virginia county of the same name disagrees. Its shipyard built 99 cargo ships during World War II. |
| <img src="docs/places/gainesville.png" width="240" alt="Gainesville on the game map"> | **Gainesville**<br>34.3° N, 83.8° W<br>Medium | The self-proclaimed Poultry Capital of the World. A tongue-in-cheek 1961 law makes it illegal to eat fried chicken here with a fork. |
| <img src="docs/places/warnerrobins.png" width="240" alt="Warner Robins on the game map"> | **Warner Robins**<br>32.6° N, 83.6° W<br>Medium | Home of Robins Air Force Base and the Museum of Aviation, where more than 85 historic aircraft are parked across 51 acres. A fine place for a helicopter pilot to visit. |
| <img src="docs/places/statesboro.png" width="240" alt="Statesboro on the game map"> | **Statesboro**<br>32.4° N, 81.8° W<br>Medium | Blind Willie McTell put the town on the musical map with "Statesboro Blues" in 1928, and the Allman Brothers made it a rock classic. It is also home to Georgia Southern University. |
| <img src="docs/places/dalton.png" width="240" alt="Dalton on the game map"> | **Dalton**<br>34.8° N, 85.0° W<br>Medium | The Carpet Capital of the World. It all grew from one hand-tufted bedspread that teenager Catherine Evans made in the 1890s. |
| <img src="docs/places/lagrange.png" width="240" alt="LaGrange on the game map"> | **LaGrange**<br>33.0° N, 85.0° W<br>Medium | Named after the French country estate of the Marquis de Lafayette, whose statue stands in the town square. During the Civil War the town's women formed their own militia, the Nancy Harts. |
| <img src="docs/places/waycross.png" width="240" alt="Waycross on the game map"> | **Waycross**<br>31.2° N, 82.4° W<br>Medium | Named for the place where the ways cross, and still a major railroad town. Its strangest resident is Stuckie, a hound found mummified inside a hollow tree and now on show at Southern Forest World. |
| <img src="docs/places/dublin.png" width="240" alt="Dublin on the game map"> | **Dublin**<br>32.5° N, 82.9° W<br>Hard | Named after the Irish capital, it stretches St. Patrick's Day into weeks of celebration. A teenage Martin Luther King Jr. gave his first public speech at a church here in 1944. |
| <img src="docs/places/tifton.png" width="240" alt="Tifton on the game map"> | **Tifton**<br>31.4° N, 83.5° W<br>Hard | You have probably seen its grass on TV. Tough turf bred at the research station here, with names like Tifway, covers golf courses and stadiums around the world. |
| <img src="docs/places/milledgeville.png" width="240" alt="Milledgeville on the game map"> | **Milledgeville**<br>33.1° N, 83.2° W<br>Hard | Georgia's capital from the early 1800s until 1868, when Atlanta took over. Writer Flannery O'Connor lived on a farm here with a flock of peacocks. |
| <img src="docs/places/thomasville.png" width="240" alt="Thomasville on the game map"> | **Thomasville**<br>30.8° N, 84.0° W<br>Hard | The City of Roses. Its other star is the Big Oak, a live oak thought to be more than 300 years old, with limbs that spread wider than a basketball court is long. |
| <img src="docs/places/vidalia.png" width="240" alt="Vidalia on the game map"> | **Vidalia**<br>32.2° N, 82.4° W<br>Hard | Home of the famously sweet onion. In 1931 farmer Mose Coleman was surprised to find his crop was not hot. By law, only onions from this part of Georgia can use the name. |
| <img src="docs/places/toccoa.png" width="240" alt="Toccoa on the game map"> | **Toccoa**<br>34.6° N, 83.3° W<br>Hard | Toccoa Falls drops 186 feet, farther than Niagara. World War II paratroopers, including the "Band of Brothers", trained nearby by running up and down Currahee Mountain. |
| <img src="docs/places/bainbridge.png" width="240" alt="Bainbridge on the game map"> | **Bainbridge**<br>30.9° N, 84.6° W<br>Hard | A river town that calls itself Georgia's First Inland Port. Steamboats loaded with cotton once crowded the Flint River here. |
| <img src="docs/places/americus.png" width="240" alt="Americus on the game map"> | **Americus**<br>32.1° N, 84.2° W<br>Hard | Charles Lindbergh bought his first airplane and made his first solo flight here in 1923, four years before crossing the Atlantic. Habitat for Humanity was founded here in 1976. |

### Landmarks

| On the map | Landmark | What makes it special |
| --- | --- | --- |
| <img src="docs/places/stonemountain.png" width="240" alt="Stone Mountain on the game map"> | **Stone Mountain**<br>33.8° N, 84.1° W | A giant bare dome of granite-like rock that rises about 825 feet above the land around it. Most of the rock is hidden underground, and a one-mile trail leads to the top. |
| <img src="docs/places/brasstown.png" width="240" alt="Brasstown Bald on the game map"> | **Brasstown Bald**<br>34.9° N, 83.8° W | The highest point in Georgia at 4,784 feet. On a clear day you can see four states from the tower at the top. |
| <img src="docs/places/blood.png" width="240" alt="Blood Mountain on the game map"> | **Blood Mountain**<br>34.7° N, 83.9° W | The highest peak on Georgia's stretch of the Appalachian Trail. Hikers can spend the night in a stone shelter built on the summit in the 1930s. |
| <img src="docs/places/rabunbald.png" width="240" alt="Rabun Bald on the game map"> | **Rabun Bald**<br>35.0° N, 83.3° W | Georgia's second-highest mountain at 4,696 feet, and much quieter than the first. An old fire lookout at the top gives you views in every direction. |
| <img src="docs/places/tybee.png" width="240" alt="Tybee Island on the game map"> | **Tybee Island**<br>32.0° N, 80.8° W | Savannah's beach. Climb the 178 steps of its lighthouse to look out over waters that hide a secret: a hydrogen bomb the Air Force dropped there in 1958 has never been found. |
| <img src="docs/places/jekyll.png" width="240" alt="Jekyll Island on the game map"> | **Jekyll Island**<br>31.1° N, 81.4° W | Once the private winter playground of Rockefellers, Morgans and Pulitzers. A secret meeting here in 1910 drew up plans that led to the Federal Reserve. |
| <img src="docs/places/cumberland.png" width="240" alt="Cumberland Island on the game map"> | **Cumberland Island**<br>30.9° N, 81.4° W | Georgia's largest barrier island, reached only by boat. Wild horses roam its beaches and wander past the ruins of a Carnegie family mansion. |
| <img src="docs/places/bigchicken.png" width="240" alt="Big Chicken on the game map"> | **Big Chicken**<br>34.0° N, 84.5° W | A 56-foot-tall chicken in Marietta with rolling eyes and a moving beak, built in 1963 and now a KFC. Drivers use it for directions, and so do pilots. |
| <img src="docs/places/sixflags.png" width="240" alt="Six Flags Over Georgia on the game map"> | **Six Flags Over Georgia**<br>33.8° N, 84.6° W | Open since 1967, it was the second Six Flags park ever built. Its wooden Great American Scream Machine has been rattling riders since 1973. |
| <img src="docs/places/callaway.png" width="240" alt="Callaway Gardens on the game map"> | **Callaway Gardens**<br>32.8° N, 84.9° W | Thousands of acres of woods, lakes and azaleas at Pine Mountain. Its glass butterfly house is one of the largest in North America. |
| <img src="docs/places/littlewhitehouse.png" width="240" alt="Little White House on the game map"> | **Little White House**<br>32.9° N, 84.7° W | Franklin D. Roosevelt's cottage in Warm Springs, where he came to swim in the warm water as treatment for polio. He died here in 1945 while sitting for a portrait, which was never finished. |
| <img src="docs/places/tallulah.png" width="240" alt="Tallulah Gorge on the game map"> | **Tallulah Gorge**<br>34.7° N, 83.4° W | Two miles long and almost 1,000 feet deep. In 1970 Karl Wallenda, aged 65, crossed it on a high wire and stopped to do two headstands on the way. |
| <img src="docs/places/etowah.png" width="240" alt="Etowah Mounds on the game map"> | **Etowah Mounds**<br>34.1° N, 84.8° W | A Native American town that thrived here for centuries before Europeans arrived. Its people built the largest mound, 63 feet high, by carrying the earth in baskets. |
| <img src="docs/places/uga.png" width="240" alt="University of Georgia on the game map"> | **University of Georgia**<br>33.9° N, 83.4° W | Chartered in 1785, making it the first state-chartered university in the country. Its bulldog mascots, all named Uga, are laid to rest inside the football stadium. |
| <img src="docs/places/okefenokee.png" width="240" alt="Okefenokee Swamp on the game map"> | **Okefenokee Swamp**<br>30.9° N, 82.3° W | One of the largest swamps in North America and home to thousands of alligators. The name is often translated as "land of the trembling earth", because its floating peat shakes underfoot. |
| <img src="docs/places/providence.png" width="240" alt="Providence Canyon on the game map"> | **Providence Canyon**<br>32.1° N, 84.9° W | Known as Georgia's Little Grand Canyon, but people helped make it. Poor farming methods in the 1800s let rain carve gullies up to 150 feet deep into the colorful soil. |
| <img src="docs/places/amicalola.png" width="240" alt="Amicalola Falls on the game map"> | **Amicalola Falls**<br>34.6° N, 84.2° W | A 729-foot cascade whose name comes from Cherokee words for "tumbling waters". The trail that starts here leads to the southern end of the Appalachian Trail. |
| <img src="docs/places/augustanational.png" width="240" alt="Augusta National on the game map"> | **Augusta National**<br>33.5° N, 82.0° W | Home of the Masters golf tournament since 1934. The land used to be a plant nursery, and every hole is named after a tree or shrub. |
| <img src="docs/places/helen.png" width="240" alt="Helen on the game map"> | **Helen**<br>34.7° N, 83.7° W | A fading mountain logging town that gave itself a makeover in the late 1960s and became a Bavarian village. It now throws an Oktoberfest that lasts for weeks. |
| <img src="docs/places/plains.png" width="240" alt="Plains on the game map"> | **Plains**<br>32.0° N, 84.4° W | The tiny hometown of President Jimmy Carter, who was a peanut farmer. A 13-foot smiling peanut still greets visitors. |
| <img src="docs/places/rockcity.png" width="240" alt="Rock City on the game map"> | **Rock City**<br>35.0° N, 85.3° W | A maze of giant rocks and gardens on Lookout Mountain. It became famous when Clark Byers painted "See Rock City" on some 900 barns across 19 states. |
| <img src="docs/places/dahlonega.png" width="240" alt="Dahlonega on the game map"> | **Dahlonega**<br>34.5° N, 84.0° W | Gold turned up in these hills in 1828 and set off one of the first gold rushes in the country. The 1836 courthouse on the square is now a gold museum, and its bricks have flecks of gold in them. |
| <img src="docs/places/sapelo.png" width="240" alt="Sapelo Island on the game map"> | **Sapelo Island**<br>31.4° N, 81.3° W | A wild barrier island you reach by ferry, with a candy-striped lighthouse that dates from 1820. Descendants of enslaved West Africans keep Gullah Geechee traditions alive here in the community of Hog Hammock. |
| <img src="docs/places/titan.png" width="240" alt="Titan Missile on the game map"> | **Titan Missile**<br>32.0° N, 83.8° W | Yes, that is a real Cold War missile standing beside Interstate 75 in Cordele. The local Rotary Club helped bring the unarmed rocket to town in 1969, and at almost 100 feet tall it has been startling drivers ever since. |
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
| `src/screen.js` | The pixel screen: 320x200 on a computer, or the device's own shape on a phone or tablet |
| `packs/` | Finished maps the game loads, listed in `packs/index.json` |
| `tools/packs/*.mjs` | One definition file per map: area, places, difficulty sets, labels |
| `tools/build-map.mjs`, `tools/lib/draw.mjs` | Turn real geographic data into the pixel-art map |
| `tools/lib/icons.mjs` | Landmark icons, drawn as text grids |
| `tools/build-guide.mjs`, `tools/packs/georgia-guide.mjs` | Make the pictures in `docs/` and the picture guide above from the game itself |
| `data/` | Downloaded source data (not needed to play) |

The live site is served by GitHub Pages straight from `main`, so anything merged there goes live within a minute or two.

After changing anything in `src/` or `packs/`, run `npm run build` to refresh the single-file version. Run `npm test` to check the rules and map data, and to play every mode from start to finish, by keyboard and by touch.

## Changing destinations on an existing map

Edit `towns` and `sets` in `tools/packs/georgia.mjs`, then run `npm run map && npm run build`. A set can hold any kind of place, as long as it has a name and a longitude/latitude.

Every map has the same number of landmarks as cities, currently 24 of each in Georgia. The map build stops with an error if they differ, and `npm test` checks it too.

To add a landmark, draw its icon in `tools/lib/icons.mjs` and list it under `landmarks` in the map's definition file with a name and position.

Every place also needs a name and a short story in `tools/packs/georgia-guide.mjs`, which fills both the logbook and the picture guide. The map build stops if one is missing. Run `npm run guide` afterwards to refresh the picture guide.

## Adding another US state

1. Copy `tools/packs/georgia.mjs` to, say, `tennessee.mjs`. Set `id`, `name`, the Census `fips` code, `bounds`, `projection`, `start`, cities, the same number of landmarks, and labels. Write a story for each place in `tennessee-guide.mjs` beside it.
2. Run `node tools/fetch-data.mjs tennessee`, then `node tools/build-map.mjs tennessee`.
3. Add `"tennessee"` to `packs/index.json` and run `npm run build`. The title screen then lets players switch maps with left/right.

Maps outside the lower 48 states need different source data, because the land cover, road and river sources are US government ones. The game itself only needs the two files in `packs/`, so any tool that writes the same format will work.

## Data sources

US Census Bureau TIGER/Line and cartographic boundaries (2023), USGS National Hydrography Dataset, MRLC National Land Cover Database (2021), and Terrain Tiles on AWS.

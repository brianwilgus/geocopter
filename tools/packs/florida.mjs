// Everything specific to the Florida map.
// Beaches, neon and glamour, with everyone home in time for the early-bird special.
export default {
  id: 'florida',
  name: 'FLORIDA',
  regionNoun: 'STATE',
  fips: '12',
  metersPerPixel: 300,
  margin: { x: 130, y: 110 },
  projection: { lat1: 25.5, lat2: 30, lat0: 27.8, lon0: -83.8 },
  bounds: { west: -88.6, south: 23.9, east: -79.2, north: 31.8 },
  start: [-81.72, 28.25],

  // size 1-5 controls the skyline drawn at the town centre and how close you must fly.
  towns: {
    miami: ['MIAMI', -80.1936, 25.7743, 5],
    orlando: ['ORLANDO', -81.3792, 28.5383, 4],
    tampa: ['TAMPA', -82.4572, 27.9506, 4],
    jacksonville: ['JACKSONVILLE', -81.6557, 30.3270, 5],
    tallahassee: ['TALLAHASSEE', -84.2807, 30.4383, 3],
    pensacola: ['PENSACOLA', -87.2150, 30.4150, 3],
    keywest: ['KEY WEST', -81.7950, 24.5570, 2],
    daytona: ['DAYTONA BEACH', -81.0228, 29.2108, 3],
    fortmyers: ['FORT MYERS', -81.8700, 26.6406, 3],
    gainesville: ['GAINESVILLE', -82.3248, 29.6516, 3],
    fortlauderdale: ['FORT LAUDERDALE', -80.1434, 26.1224, 4],
    westpalm: ['WEST PALM BEACH', -80.0560, 26.7130, 3],
    stpetersburg: ['ST. PETERSBURG', -82.6400, 27.7710, 4],
    sarasota: ['SARASOTA', -82.5307, 27.3364, 3],
    panamacity: ['PANAMA CITY', -85.6602, 30.1588, 2],
    staugustine: ['ST. AUGUSTINE', -81.3145, 29.8922, 2],
    naples: ['NAPLES', -81.7948, 26.1420, 2],
    ocala: ['OCALA', -82.1401, 29.1872, 2],
    lakeland: ['LAKELAND', -81.9498, 28.0395, 2],
    verobeach: ['VERO BEACH', -80.3973, 27.6386, 1],
    lakecity: ['LAKE CITY', -82.6393, 30.1897, 1],
    sebring: ['SEBRING', -81.4409, 27.4956, 1],
    apalachicola: ['APALACHICOLA', -84.9860, 29.7270, 1],
    marianna: ['MARIANNA', -85.2269, 30.7744, 1],
  },

  // Skylines that are part of the scenery but never a destination.
  scenery: [
    [-80.1918, 25.7600, 4], [-80.1230, 25.9400, 3], [-80.1200, 26.0100, 2], [-80.0870, 26.3560, 2],
    [-82.8000, 27.9660, 2], [-87.1400, 30.3330, 2], [-86.4950, 30.3900, 2], [-85.8000, 30.1800, 2],
  ],
  // Every map has as many landmarks as towns (the build checks). Entries without an id are only scenery.
  landmarks: [
    { kind: 'airport', at: [-80.2870, 25.7950] },
    { kind: 'airport', at: [-81.3080, 28.4300] },
    // natural places
    { id: 'everglades', name: 'EVERGLADES', kind: 'gator', at: [-80.8000, 25.3800] },
    { id: 'crystalriver', name: 'CRYSTAL RIVER', kind: 'manatee', at: [-82.5926, 28.9025] },
    { id: 'wakulla', name: 'WAKULLA SPRINGS', kind: 'creature', at: [-84.3026, 30.2350] },
    { id: 'fallingwaters', name: 'FALLING WATERS', kind: 'falls', at: [-85.5288, 30.7309] },
    { id: 'brittonhill', name: 'BRITTON HILL', kind: 'hill', at: [-86.2819, 30.9885] },
    { id: 'sanibel', name: 'SANIBEL ISLAND', kind: 'shell', at: [-82.0800, 26.4430] },
    { id: 'cedarkey', name: 'CEDAR KEY', kind: 'pelican', at: [-83.0351, 29.1386] },
    { id: 'treasure', name: 'TREASURE COAST', kind: 'chest', at: [-80.4339, 27.8339] },
    { id: 'abyss', name: 'CHRIST OF THE ABYSS', kind: 'reef', at: [-80.2970, 25.1239] },
    // things people made
    { id: 'kennedy', name: 'KENNEDY SPACE CENTER', kind: 'rocket', at: [-80.6508, 28.5860] },
    { id: 'sevenmile', name: 'SEVEN MILE BRIDGE', kind: 'longbridge', at: [-81.1600, 24.7000] },
    { id: 'skyway', name: 'SUNSHINE SKYWAY', kind: 'cablebridge', at: [-82.6567, 27.6203] },
    { id: 'fortjefferson', name: 'FORT JEFFERSON', kind: 'fort', at: [-82.8730, 24.6281] },
    { id: 'ponceinlet', name: 'PONCE INLET LIGHT', kind: 'redlight', at: [-80.9281, 29.0807] },
    { id: 'disney', name: 'DISNEY WORLD', kind: 'castle', at: [-81.5812, 28.4195] },
    { id: 'boktower', name: 'BOK TOWER', kind: 'belltower', at: [-81.5755, 27.9372] },
    { id: 'fortclinch', name: 'FORT CLINCH', kind: 'cannon', at: [-81.4545, 30.7049] },
    { id: 'southbeach', name: 'SOUTH BEACH', kind: 'deco', at: [-80.1300, 25.7826] },
    // really quirky things
    { id: 'weekiwachee', name: 'WEEKI WACHEE', kind: 'mermaid', at: [-82.5732, 28.5170] },
    { id: 'coralcastle', name: 'CORAL CASTLE', kind: 'moonstone', at: [-80.4443, 25.5004] },
    { id: 'skunkape', name: 'SKUNK APE HQ', kind: 'skunkape', at: [-81.2760, 25.8920] },
    { id: 'cassadaga', name: 'CASSADAGA', kind: 'crystalball', at: [-81.2357, 28.9667] },
    { id: 'spaceshiphouse', name: 'SPACESHIP HOUSE', kind: 'futuro', at: [-87.1000, 30.3370] },
    { id: 'solomon', name: "SOLOMON'S CASTLE", kind: 'tincastle', at: [-81.9773, 27.3732] },
  ],

  // Named water to label. Rivers match the start of the USGS name.
  rivers: ['Saint Johns River', 'Suwannee River', 'Apalachicola River', 'Peace River', 'Withlacoochee River', 'Kissimmee River',
    'Caloosahatchee River', 'Choctawhatchee River', 'Escambia River', 'Ochlockonee River', 'Santa Fe River', 'Ocklawaha River',
    'Hillsborough River', 'Myakka River', 'Manatee River', 'Perdido River', 'Saint Marys River', 'Chipola River', 'Aucilla River', 'Yellow River', 'Blackwater River'],
  waterLabels: [
    ['LAKE OKEECHOBEE', -80.830, 26.960], ['LAKE GEORGE', -81.600, 29.290], ['TAMPA BAY', -82.560, 27.700], ['CHARLOTTE HARBOR', -82.110, 26.780],
    ['FLORIDA BAY', -80.780, 25.020], ['APALACHEE BAY', -84.150, 29.960], ['LAKE SEMINOLE', -84.830, 30.760],
    ['THE GULF', -83.700, 28.400], ['THE GULF', -83.100, 26.600], ['THE GULF', -86.300, 29.900], ['THE GULF', -85.000, 29.100],
    ['ATLANTIC OCEAN', -80.300, 29.500], ['ATLANTIC OCEAN', -79.850, 27.400], ['ATLANTIC OCEAN', -80.950, 30.500], ['STRAITS OF FLORIDA', -80.600, 24.500],
  ],

  pivotFields: (lon, lat) => lat > 29,

  sets: [
    { id: 'easy', name: 'EASY', blurb: '10 MAJOR CITIES', time: { base: 9, factor: 3.0 }, passenger: { spare: 7, extra: 1.6, fade: 0.93 },
      cities: ['miami', 'orlando', 'tampa', 'jacksonville', 'tallahassee', 'pensacola', 'keywest', 'daytona', 'fortmyers', 'gainesville'] },
    { id: 'medium', name: 'MEDIUM', blurb: '16 CITIES', time: { base: 8, factor: 2.4 }, passenger: { spare: 6, extra: 1.2, fade: 0.91 }, extends: 'easy',
      cities: ['fortlauderdale', 'westpalm', 'stpetersburg', 'sarasota', 'panamacity', 'staugustine'] },
    { id: 'hard', name: 'HARD', blurb: '24 CITIES AND TOWNS', time: { base: 7, factor: 2.0 }, passenger: { spare: 5, extra: 0.9, fade: 0.89, landmarks: true }, extends: 'medium',
      cities: ['naples', 'ocala', 'lakeland', 'verobeach', 'lakecity', 'sebring', 'apalachicola', 'marianna'] },
  ],
};

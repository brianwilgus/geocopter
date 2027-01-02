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

  // The first lines of the state's picture guide.
  about: 'Neon, palm trees and more coast than any pilot can fly in one sitting. Come for the mermaids, mind the alligators, and be down by five for the early-bird special.',

  // The postcard in the state picker. Each letter of the name is a window onto one place.
  card: {
    scene: 'beach', sky: ['#2c2a78', '#8038a0', '#f0508c', '#ff8c70', '#ffd87c'], ink: '#0c5a74',
    letters: ['southbeach', 'kennedy', 'sevenmile', 'disney', 'weekiwachee', 'skyway', 'everglades'], stamp: 'weekiwachee',
  },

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
    [-82.8000, 27.9660, 2], [-87.1400, 30.3330, 2], [-85.8000, 30.1800, 2],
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
    { id: 'destin', name: 'DESTIN BEACH', kind: 'umbrella', at: [-86.4700, 30.3860] },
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
    { id: 'solomon', name: "SOLOMON'S CASTLE", kind: 'tincastle', at: [-81.9773, 27.3732] },
  ],

  // Sea life maps from the Florida Fish and Wildlife Conservation Commission.
  shapes: [
    { name: 'reef', url: 'https://gis.myfwc.com/hosting/rest/services/Projects_FWC/UnifiedReefMapProject_v2_2/MapServer/7', fields: 'FIRST_ClassLv1',
      where: "FIRST_ClassLv1 NOT LIKE 'Unconsolidated%' AND FIRST_ClassLv1 NOT LIKE 'Dredged%' AND FIRST_ClassLv1 NOT LIKE 'Artificial%'" },
    { name: 'mangrove', url: 'https://gis.myfwc.com/hosting/rest/services/Open_Data/Mangroves/MapServer/19', fields: 'DESCRIPT', where: '1=1' },
  ],

  // Named water to label. Rivers match the start of the USGS name.
  rivers: ['Saint Johns River', 'Suwannee River', 'Apalachicola River', 'Peace River', 'Withlacoochee River', 'Kissimmee River',
    'Caloosahatchee River', 'Choctawhatchee River', 'Escambia River', 'Ochlockonee River', 'Santa Fe River', 'Ocklawaha River',
    'Hillsborough River', 'Myakka River', 'Manatee River', 'Perdido River', 'Saint Marys River', 'Chipola River', 'Aucilla River', 'Yellow River', 'Blackwater River'],
  waterLabels: [
    ['LAKE OKEECHOBEE', -80.830, 26.960], ['LAKE GEORGE', -81.600, 29.290], ['TAMPA BAY', -82.560, 27.700], ['CHARLOTTE HARBOR', -82.110, 26.780],
    ['FLORIDA BAY', -80.780, 25.020], ['APALACHEE BAY', -84.150, 29.960], ['LAKE SEMINOLE', -84.830, 30.760],
    ['FLORIDA MIDDLE GROUNDS', -84.210, 28.330], ['DE SOTO CANYON', -87.000, 29.130],
    ['THE GULF', -83.450, 28.500], ['THE GULF', -83.100, 26.600], ['THE GULF', -86.300, 29.900], ['THE GULF', -85.000, 29.100],
    ['ATLANTIC OCEAN', -80.300, 29.500], ['ATLANTIC OCEAN', -79.850, 27.400], ['ATLANTIC OCEAN', -80.950, 30.500], ['STRAITS OF FLORIDA', -80.600, 24.500],
  ],

  pivotFields: (lon, lat) => lat > 29,

  // The coastal look. Ramps replace colours by name; stands gives new names to ramps this state never uses.
  look: {
    ramps: {
      decid: ['16382a', '1e4e30', '2c6a38', '3f8a42', '5aa84c', '7cc45c', 'a8dc74'],
      marsh: ['5c7a38', '7c9840', 'a2b450', 'ccd078'],
      roofR: ['c4566a', 'f48c8c'], roofB: ['3f9c98', '8ce0cc'], roofS: ['7c78bc', 'b8b0e8'], roofW: ['ccb890', 'fff0d0'],
      brick: ['b0567c', 'e488a4', 'fcc4c8'], sand: ['d8be88', 'f4e2b0', 'fffae4'],
    },
    stands: { reef: ['wheat', ['8c5474', 'd8745c', 'f0b868']], mangrove: ['cotton', ['18443a', '2a6844', '4c9050']] },
    extra: { shoal: ['bcf4dc', '88e4d4', '54d0cc', '30b4c4', '2296b8', '1c78a6', '1a5c90'] },
    neon: ['ff4fa8', '38f0e0', 'ffc058', 'fff0c0'],
    fresh: [[-81.2, -80.5, 26.6, 27.3], [-82.1, -81.42, 28.0, 30.36]], // Lake Okeechobee and the St. Johns
    salty: [[-80.2, -80.1, 25.76, 25.99]], // the bay behind Miami Beach, cut off by its causeways
    // What the sea life maps call things, and what we draw for each
    covers: {
      'Aggregate Reef': 'coral', 'Individual or Aggregated Patch Reef': 'coral', Ridge: 'coral', 'Reef Rubble': 'rock', Pavement: 'rock', 'Scattered Coral/Rock in Unconsolidated Sediment': 'rock',
      'Seagrass (Continuous)': 'grass', 'Seagrass (Discontinuous)': 'patchy', Mangrove: 'mangrove', 'Mangrove Swamp': 'mangrove',
    },
    glades: [-81.45, -80.22, 25.1, 26.95], charted: [[-83.3, -80.9, 24.2, 25.1], [-80.9, -79.9, 24.2, 27.3]], // where the reef map shows the real seagrass
    groves: [26.6, 28.8],
    // Milestones far from land. The buoys are real NOAA weather buoys, and the whales are where NOAA says they live.
    sights: [
      ['buoy', -83.475, 25.171, 'BUOY 42026'], ['buoy', -85.616, 25.925, 'BUOY 42003'], ['buoy', -83.654, 25.704, 'BUOY 42097'], ['buoy', -83.086, 26.010, 'BUOY 42023'], ['buoy', -83.741, 27.505, 'BUOY 42022'], ['buoy', -84.275, 27.352, 'BUOY 42099'], ['buoy', -84.505, 28.500, 'BUOY 42036'],
      ['buoy', -86.024, 28.768, 'BUOY 42039'], ['buoy', -85.305, 29.045, 'BUOY 42027'], ['buoy', -86.227, 29.745, 'BUOY 42028'], ['buoy', -87.547, 30.061, 'BUOY 42012'], ['buoy', -80.185, 28.508, 'BUOY 41009'], ['buoy', -81.968, 24.407, 'BUOY 42095'],
      ['whale', -86.35, 29.05], ['whale', -87.05, 29.42], ['rightwhales', -81.24, 30.28], ['rightwhales', -81.08, 29.72], ['barge', -80.40, 28.33],
      ['middlegrounds', -84.208, 28.458],
    ],
    harbors: [['ship', -80.168, 25.772], ['ship', -80.117, 26.088], ['ship', -80.625, 28.408], ['ship', -82.440, 27.915], ['ship', -81.48, 30.392],
      ['marina', -80.17, 25.73], ['marina', -81.805, 24.578], ['marina', -86.50, 30.392], ['marina', -82.55, 27.33], ['marina', -82.80, 27.98], ['marina', -87.21, 30.405], ['marina', -85.74, 30.15], ['marina', -81.80, 26.13], ['marina', -80.05, 26.76], ['marina', -82.02, 26.48], ['marina', -82.63, 27.77]],
  },

  sets: [
    { id: 'easy', name: 'EASY', blurb: '10 MAJOR CITIES', time: { base: 9, factor: 3.0 }, passenger: { spare: 7, extra: 1.6, fade: 0.93 },
      cities: ['miami', 'orlando', 'tampa', 'jacksonville', 'tallahassee', 'pensacola', 'keywest', 'daytona', 'fortmyers', 'gainesville'] },
    { id: 'medium', name: 'MEDIUM', blurb: '16 CITIES', time: { base: 8, factor: 2.4 }, passenger: { spare: 6, extra: 1.2, fade: 0.91 }, extends: 'easy',
      cities: ['fortlauderdale', 'westpalm', 'stpetersburg', 'sarasota', 'panamacity', 'staugustine'] },
    { id: 'hard', name: 'HARD', blurb: '24 CITIES AND TOWNS', time: { base: 7, factor: 2.0 }, passenger: { spare: 5, extra: 0.9, fade: 0.89, landmarks: true }, extends: 'medium',
      cities: ['naples', 'ocala', 'lakeland', 'verobeach', 'lakecity', 'sebring', 'apalachicola', 'marianna'] },
  ],
};

// Everything specific to the Georgia map. Copy this file to start another region.
export default {
  id: 'georgia',
  name: 'GEORGIA',
  regionNoun: 'STATE', // "YOU ARE LEAVING THE STATE"
  fips: '13',          // Census state code, also selects the play-area outline
  metersPerPixel: 300,
  margin: { x: 130, y: 110 },
  projection: { lat1: 31, lat2: 34.5, lat0: 32.7, lon0: -83.35 },
  bounds: { west: -87, south: 29.8, east: -80, north: 35.6 },
  start: [-83.45, 32.95],

  // The first lines of the state's picture guide.
  about: 'Peaches, pines and blue mountains, with a wide sleepy swamp at one end and a giant mechanical chicken at the other. Georgia is where Geo Copter first took off.',

  // The postcard in the state picker. Each letter of the name is a window onto one place; the scene is drawn in src/postcards.js.
  card: {
    scene: 'hills', sky: ['#3c3a78', '#8a4a8c', '#e0687a', '#ff9a5c', '#ffd08a'], ink: '#7c2434',
    letters: ['stonemountain', 'bigchicken', 'tallulah', 'brasstown', 'okefenokee', 'tybee', 'atlanta'], stamp: 'bigchicken',
  },

  // size 1-5 controls the skyline drawn at the town centre and how close you must fly.
  towns: {
    atlanta: ['ATLANTA', -84.3900, 33.7550, 5],
    savannah: ['SAVANNAH', -81.0930, 32.0780, 4],
    augusta: ['AUGUSTA', -81.9660, 33.4735, 4],
    columbus: ['COLUMBUS', -84.9900, 32.4650, 4],
    macon: ['MACON', -83.6290, 32.8370, 4],
    athens: ['ATHENS', -83.3760, 33.9590, 3],
    albany: ['ALBANY', -84.1530, 31.5780, 3],
    valdosta: ['VALDOSTA', -83.2790, 30.8320, 3],
    rome: ['ROME', -85.1690, 34.2560, 2],
    brunswick: ['BRUNSWICK', -81.4930, 31.1490, 2],
    gainesville: ['GAINESVILLE', -83.8240, 34.2980, 2],
    warnerrobins: ['WARNER ROBINS', -83.6240, 32.6130, 3],
    statesboro: ['STATESBORO', -81.7830, 32.4490, 2],
    dalton: ['DALTON', -84.9700, 34.7700, 2],
    lagrange: ['LAGRANGE', -85.0320, 33.0390, 2],
    waycross: ['WAYCROSS', -82.3550, 31.2130, 1],
    dublin: ['DUBLIN', -82.9040, 32.5400, 1],
    tifton: ['TIFTON', -83.5090, 31.4500, 1],
    milledgeville: ['MILLEDGEVILLE', -83.2320, 33.0800, 1],
    thomasville: ['THOMASVILLE', -83.9790, 30.8370, 1],
    vidalia: ['VIDALIA', -82.4130, 32.2170, 1],
    toccoa: ['TOCCOA', -83.3320, 34.5770, 1],
    bainbridge: ['BAINBRIDGE', -84.5750, 30.9040, 1],
    americus: ['AMERICUS', -84.2330, 32.0720, 1],
  },

  // Skylines that are part of the scenery but never a destination.
  scenery: [
    [-84.3850, 33.7840, 4], [-84.3700, 33.8460, 4], [-84.3560, 33.9200, 3],
    [-84.5490, 33.9530, 2], [-84.2960, 33.7750, 2],
  ],
  // Every map has as many landmarks as towns (the build checks). Entries without an id are only scenery.
  landmarks: [
    { kind: 'airport', at: [-84.4280, 33.6370] },
    { id: 'stonemountain', name: 'STONE MOUNTAIN', kind: 'stonemountain', at: [-84.1455, 33.8060] },
    { id: 'brasstown', name: 'BRASSTOWN BALD', kind: 'brasstown', at: [-83.8107, 34.8744] },
    { id: 'blood', name: 'BLOOD MOUNTAIN', kind: 'peak', at: [-83.9370, 34.7400] },
    { id: 'rabunbald', name: 'RABUN BALD', kind: 'peak', at: [-83.3000, 34.9658] },
    { id: 'tybee', name: 'TYBEE ISLAND', kind: 'lighthouse', at: [-80.8456, 32.0222] },
    { id: 'jekyll', name: 'JEKYLL ISLAND', kind: 'jekyll', at: [-81.4215, 31.0600] },
    { id: 'cumberland', name: 'CUMBERLAND ISLAND', kind: 'horse', at: [-81.4400, 30.8500] },
    { id: 'bigchicken', name: 'BIG CHICKEN', kind: 'bigchicken', at: [-84.5202, 33.9513] },
    { id: 'sixflags', name: 'SIX FLAGS', kind: 'sixflags', at: [-84.5515, 33.7706] },
    { id: 'callaway', name: 'CALLAWAY GARDENS', kind: 'butterfly', at: [-84.8620, 32.8400] },
    { id: 'littlewhitehouse', name: 'LITTLE WHITE HOUSE', kind: 'whitehouse', at: [-84.6852, 32.8807] },
    { id: 'tallulah', name: 'TALLULAH GORGE', kind: 'gorge', at: [-83.3910, 34.7390] },
    { id: 'etowah', name: 'ETOWAH MOUNDS', kind: 'mound', at: [-84.8080, 34.1250] },
    { id: 'uga', name: 'UNIV. OF GEORGIA', kind: 'arch', at: [-83.3700, 33.9330] },
    { id: 'okefenokee', name: 'OKEFENOKEE SWAMP', kind: 'gator', at: [-82.3200, 30.8650] },
    { id: 'providence', name: 'PROVIDENCE CANYON', kind: 'canyon', at: [-84.9130, 32.0687] },
    { id: 'amicalola', name: 'AMICALOLA FALLS', kind: 'falls', at: [-84.2440, 34.5670] },
    { id: 'augustanational', name: 'AUGUSTA NATIONAL', kind: 'golf', at: [-82.0220, 33.5030] },
    { id: 'helen', name: 'HELEN', kind: 'alpine', at: [-83.7276, 34.7015] },
    { id: 'plains', name: 'PLAINS', kind: 'peanut', at: [-84.3927, 32.0341] },
    { id: 'rockcity', name: 'ROCK CITY', kind: 'barn', at: [-85.3500, 34.9739] },
    { id: 'dahlonega', name: 'DAHLONEGA', kind: 'courthouse', at: [-83.9850, 34.5325] },
    { id: 'sapelo', name: 'SAPELO ISLAND', kind: 'stripes', at: [-81.2850, 31.3914] },
    { id: 'titan', name: 'TITAN MISSILE', kind: 'missile', at: [-83.7527, 31.9607] },
  ],

  // Named water to label. Rivers match the start of the USGS name.
  rivers: ['Chattahoochee River', 'Flint River', 'Ocmulgee River', 'Oconee River', 'Altamaha River',
    'Savannah River', 'Ogeechee River', 'Satilla River', 'Suwannee River', 'Alapaha River', 'Coosa River',
    'Etowah River', 'Saint Marys River', 'Broad River', 'Withlacoochee River', 'Canoochee River',
    'Ohoopee River', 'Oostanaula River', 'Tallapoosa River', 'Little River', 'Ochlockonee River'],
  waterLabels: [
    ['LAKE LANIER', -83.985, 34.235], ['LAKE HARTWELL', -82.900, 34.470], ['CLARKS HILL LAKE', -82.330, 33.700],
    ['LAKE OCONEE', -83.220, 33.440], ['LAKE SINCLAIR', -83.260, 33.190], ['WEST POINT LAKE', -85.130, 33.000],
    ['WALTER F GEORGE LAKE', -85.080, 31.830], ['LAKE SEMINOLE', -84.830, 30.760], ['LAKE ALLATOONA', -84.650, 34.150],
    ['LAKE BLACKSHEAR', -83.930, 31.900], ['OKEFENOKEE SWAMP', -82.300, 30.750],
    ['ATLANTIC OCEAN', -80.900, 31.550], ['ATLANTIC OCEAN', -81.050, 30.950],
  ],

  // Center-pivot irrigation is a signature of southwest Georgia farmland.
  pivotFields: (lon, lat) => lat < 32.1 && lon < -83.4,

  sets: [
    { id: 'easy', name: 'EASY', blurb: '10 MAJOR CITIES', time: { base: 9, factor: 3.0 }, passenger: { spare: 7, extra: 1.6, fade: 0.93 },
      cities: ['atlanta', 'savannah', 'augusta', 'columbus', 'macon', 'athens', 'albany', 'valdosta', 'rome', 'brunswick'] },
    { id: 'medium', name: 'MEDIUM', blurb: '16 CITIES', time: { base: 8, factor: 2.4 }, passenger: { spare: 6, extra: 1.2, fade: 0.91 }, extends: 'easy',
      cities: ['gainesville', 'warnerrobins', 'statesboro', 'dalton', 'lagrange', 'waycross'] },
    { id: 'hard', name: 'HARD', blurb: '24 CITIES AND TOWNS', time: { base: 7, factor: 2.0 }, passenger: { spare: 5, extra: 0.9, fade: 0.89, landmarks: true }, extends: 'medium',
      cities: ['dublin', 'tifton', 'milledgeville', 'thomasville', 'vidalia', 'toccoa', 'bainbridge', 'americus'] },
  ],
};

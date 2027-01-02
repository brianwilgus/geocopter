// Downloads the public datasets a map pack needs into data/raw/<pack>/.
// Usage: node tools/fetch-data.mjs <pack>       (files already present are kept)
import { mkdir, writeFile, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const id = process.argv[2] ?? 'georgia';
const pack = (await import(`./packs/${id}.mjs`)).default;
const root = join('data', 'raw', id);
const { west, south, east, north } = pack.bounds;
const exists = (p) => access(p).then(() => true, () => false);

async function get(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const body = Buffer.from(await r.arrayBuffer());
      // Map servers report failures as XML with status 200, so check images really are images.
      if (/image|\.png$/.test(url) && body.readUInt32BE(0) !== 0x89504e47) throw new Error(`not a PNG: ${body.toString('utf8', 0, 300)}`);
      return body;
    } catch (e) {
      if (i >= tries) throw new Error(`${url.slice(0, 140)}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
}
async function save(name, make) {
  const path = join(root, name);
  if (await exists(path)) return;
  const buf = await make();
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, buf);
  console.log(`${name}  ${(buf.length / 1048576).toFixed(2)} MB`);
}
/** Run jobs with a small concurrency limit so the public servers aren't hammered. */
async function pool(jobs, n) {
  const it = jobs[Symbol.iterator]();
  await Promise.all(Array.from({ length: n }, async () => { for (const j of it) await j(); }));
}

const census = 'https://www2.census.gov/geo/tiger';
const fips = pack.fips;
const zips = [
  `${census}/GENZ2023/shp/cb_2023_us_state_500k.zip`,
  `${census}/GENZ2023/shp/cb_2023_${fips}_place_500k.zip`,
  `${census}/TIGER2023/PRISECROADS/tl_2023_${fips}_prisecroads.zip`,
  `${census}/TIGER2023/PRIMARYROADS/tl_2023_us_primaryroads.zip`,
];
const jobs = zips.map((u) => async () => {
  const name = u.split('/').pop(), dir = join(root, name.replace('.zip', ''));
  await save(name, () => get(u));
  if (!(await exists(dir))) execFileSync('unzip', ['-q', '-o', join(root, name), '-d', dir]);
});
jobs.push(() => save('places.txt', () => get(
  `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2023_Gazetteer/2023_gaz_place_${fips}.txt`)));

// Land cover: 1-degree tiles, about 95 m per pixel.
for (let lon = Math.floor(west); lon < east; lon++)
  for (let lat = Math.floor(south); lat < north; lat++)
    jobs.push(() => save(`nlcd/${lon}_${lat}.png`, () => get(
      'https://www.mrlc.gov/geoserver/mrlc_display/NLCD_2021_Land_Cover_L48/wms?service=WMS&version=1.1.1' +
      `&request=GetMap&layers=NLCD_2021_Land_Cover_L48&styles=&srs=EPSG:4326&bbox=${lon},${lat},${lon + 1},${lat + 1}` +
      '&width=1000&height=1100&format=image/png')));

// Elevation: terrarium tiles at zoom 9, about 260 m per pixel.
const Z = 9, tx = (l) => Math.floor(((l + 180) / 360) * 2 ** Z);
const ty = (l) => Math.floor(((1 - Math.asinh(Math.tan((l * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z);
for (let x = tx(west); x <= tx(east); x++)
  for (let y = ty(north); y <= ty(south); y++)
    jobs.push(() => save(`elev/${Z}_${x}_${y}.png`, () => get(
      `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`)));

// Rivers: named USGS flowlines of stream order 4 and up.
const nhd = 'https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/4/query?' + new URLSearchParams({
  geometry: `${west},${south},${east},${north}`, geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326',
  spatialRel: 'esriSpatialRelIntersects', where: 'GNIS_NAME IS NOT NULL AND StreamOrde >= 4',
});
const { count } = JSON.parse(await get(`${nhd}&returnCountOnly=true&f=json`));
console.log(`river segments: ${count}`);
for (let o = 0; o < count; o += 2000)
  jobs.push(() => save(`rivers/${String(o).padStart(6, '0')}.json`, async () => {
    const b = await get(`${nhd}&outFields=GNIS_NAME,StreamOrde,FTYPE&orderByFields=OBJECTID&resultOffset=${o}` +
      '&resultRecordCount=2000&maxAllowableOffset=0.0008&geometryPrecision=4&f=geojson');
    if (!JSON.parse(b).features) throw new Error(`bad river page ${o}: ${b.toString().slice(0, 200)}`);
    return b;
  }));

// Extra maps only some states have, such as reefs and mangroves, as pages of simplified shapes.
for (const { name, url, where, fields } of pack.shapes ?? []) {
  const q = `${url}/query?` + new URLSearchParams({ where, outSR: '4326' }), { count: n } = JSON.parse(await get(`${q}&returnCountOnly=true&f=json`));
  console.log(`${name}: ${n} shapes`);
  for (let o = 0; o < n; o += 1000)
    jobs.push(() => save(`${name}/${String(o).padStart(6, '0')}.json`, async () => {
      const b = await get(`${q}&outFields=${fields}&orderByFields=OBJECTID&resultOffset=${o}&resultRecordCount=1000&maxAllowableOffset=0.0006&geometryPrecision=4&f=geojson`);
      if (!JSON.parse(b).features) throw new Error(`bad ${name} page ${o}: ${b.toString().slice(0, 200)}`);
      return b;
    }));
}

await pool(jobs, 10);
console.log('done');

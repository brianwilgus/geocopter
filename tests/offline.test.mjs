// The offline files: one for each state, up to date, and able to play with no internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { boot, flyUntil, step, tap } from '../tools/lib/headless.mjs';
import { offlineFile, offlinePage } from '../tools/bundle.mjs';

const live = JSON.parse(readFileSync('packs/index.json'));
test('dist holds one file per state and nothing else', () => assert.deepEqual(readdirSync('dist').sort(), live.map(offlineFile).sort()));
for (const id of live) {
  const page = readFileSync(`dist/${offlineFile(id)}`, 'utf8');
  test(`${id}: the offline file is up to date`, () => assert.ok(page === offlinePage(id), 'run "npm run build"'));
  test(`${id}: the offline file plays by itself, with only its own map`, async () => {
    const [, data, code] = /<script>([^]*?)<\/script>\n<script type="module">([^]*?)<\/script>/.exec(page), dir = mkdtempSync(join(tmpdir(), 'geocopter-')), file = join(dir, `${id}.mjs`), asked = [];
    writeFileSync(file, `${data}\n${code}`);
    try {
      const g = await boot({ game: pathToFileURL(file).href, fetch: async (path) => { asked.push(path); throw new Error('no internet'); } });
      assert.equal(g.state, 'title'); assert.equal(g.world.pack.id, id); assert.deepEqual(Object.keys(globalThis.MAP_PACKS), [id]);
      const rows = new Set(); for (let n = 0; n < 9; n++) { rows.add(g.menu); tap('ArrowDown'); } assert.ok(!rows.has('STATE') && rows.has('LOGBOOK'), 'no state to choose');
      while (g.menu !== 'FIND CITIES') tap('ArrowDown'); tap('Enter'); assert.ok(flyUntil(() => g.session.found === 1, 120)); step(5); assert.deepEqual(asked, [], 'nothing was downloaded');
    } finally { rmSync(dir, { recursive: true }); delete globalThis.MAP_PACKS; }
  });
}

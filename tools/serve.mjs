// Tiny local web server for development: node tools/serve.mjs [port] [--drafts]
// With --drafts, unfinished maps from data/work come first in the map list. Only this server knows about them.
import { createServer } from 'node:http';
import { existsSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
const root = join(import.meta.dirname, '..'), port = Number(process.argv[2] ?? process.env.PORT ?? 8123);
const work = join(root, 'data', 'work'), ready = new Set(JSON.parse(await readFile(join(root, 'packs', 'index.json'))));
const drafts = process.argv.includes('--drafts') ? readdirSync(work).filter((id) => !ready.has(id) && existsSync(join(work, id, `${id}.bin`))) : [];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream' };
createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)), draft = drafts.find((id) => ['.json', '.bin', '-card.json'].some((end) => path === normalize(`/packs/${id}${end}`)));
    if (drafts.length && path === normalize('/packs/index.json')) { res.writeHead(200, { 'content-type': types['.json'], 'cache-control': 'no-store' }).end(JSON.stringify([...drafts, ...ready])); return; }
    const file = draft ? join(work, draft, path.split(sep).at(-1)) : join(root, path.endsWith(sep) ? `${path}index.html` : path);
    if (!file.startsWith(root + sep) || !types[extname(file)]) throw new Error('not served');
    const body = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)], 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Geo Copter: http://localhost:${port}${drafts.length ? ` with drafts: ${drafts.join(', ')}` : ''}`));

// Captura del minijuego de Godot suelto (sin el juego): node tests/e2e/godot-shot.mjs public/minijuegos salida.png '&auto=1' 20000 390x780
import { launch } from './harness.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2], out = process.argv[3], q = process.argv[4] || '', wait = +(process.argv[5] || 6000);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.pck': 'application/octet-stream', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const f = path.join(dir, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }).listen(0);
const port = srv.address().port;
const b = await launch();
const [vw, vh] = (process.argv[6] || '1280x800').split('x').map(Number);
const p = await b.newPage({ viewport: { width: vw, height: vh } });
p.on('console', (m) => { if (/NC_MINI|error/i.test(m.text())) console.log('console:', m.text().slice(0, 200)); });
p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
await p.goto(`http://127.0.0.1:${port}/index.html?game=carrera&seed=abc-2026-12-23&lang=es&mount=donkey${q}`);
await p.waitForTimeout(wait);
await p.screenshot({ path: out });
await b.close(); srv.close();

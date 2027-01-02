const fs = require('fs');
const out = ['// Generado con Sculta (sculta-3d, ver tools/sculta/) a partir de los .sculta: no editar a mano.', '// Ejes ya pasados a Y arriba. Formato: { p: posiciones planas, i: índices de triángulos }', ''];
for (const [name, file] of process.argv.slice(2).map((a) => a.split('='))) {
  const p = [], idx = [];
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = l.trim().split(/\s+/);
    if (t[0] === 'v') { const [x, y, z] = t.slice(1, 4).map(Number); p.push(+x.toFixed(3), +z.toFixed(3), +(-y).toFixed(3)); }
    else if (t[0] === 'f') { const f = t.slice(1).map((s) => parseInt(s, 10) - 1); for (let k = 1; k < f.length - 1; k++) idx.push(f[0], f[k], f[k + 1]); }
  }
  out.push(`export const ${name} = { p: [${p.join(',')}], i: [${idx.join(',')}] };`);
}
process.stdout.write(out.join('\n') + '\n');

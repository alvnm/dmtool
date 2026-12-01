import fs from 'node:fs';

export function mergeLevel(path, nuevas) {
  let data = {};
  if (fs.existsSync(path)) data = JSON.parse(fs.readFileSync(path, 'utf8'));
  for (const [id, texto] of Object.entries(nuevas)) {
    if (data[id] !== undefined) throw new Error(`ya existe ${id}`);
    data[id] = texto;
  }
  fs.writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  console.log(`${path}: ${Object.keys(data).length} entradas`);
}

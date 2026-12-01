// 1) Genera .scratch/trans/todo.txt: volcado numerado de los textos únicos
//    pendientes, ordenados por longitud.
// 2) Con `--merge` toma los lotes .scratch/trans/es/batch-*.json ({clave: "es"})
//    y escribe scripts/_trans/monster-descs.es.json conservando las entradas
//    existentes y rellenando `en` desde el texto compilado.
import fs from 'node:fs';
import path from 'node:path';
import { hasEnglishLeft } from '../../scripts/es-formulas.mjs';

const monsters = JSON.parse(fs.readFileSync('.scratch/trans/out/monsters.app.json', 'utf8'));
const isEs = (t) => !t || !t.trim() || !hasEnglishLeft(t);

const rows = [];
for (const m of monsters) {
  for (const kind of ['traits', 'actions']) {
    (m[kind] || []).forEach((e, i) => {
      if (isEs(e.desc)) return;
      rows.push({ key: `${m.id}|${kind}|${i}|desc`, name: e.name, en: e.desc });
    });
  }
}

if (process.argv.includes('--merge')) {
  const dir = '.scratch/trans/es';
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => /^batch-\d+\.json$/.test(f)).sort()
    : [];
  const es = {};
  for (const f of files) Object.assign(es, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

  const target = 'scripts/_trans/monster-descs.es.json';
  const out = JSON.parse(fs.readFileSync(target, 'utf8'));
  const byKey = new Map(rows.map((r) => [r.key, r]));
  let added = 0, replaced = 0, unknown = 0;
  for (const [k, v] of Object.entries(es)) {
    const row = byKey.get(k);
    if (!row) { unknown++; continue; }
    if (out[k]?.es === v) continue;
    if (out[k]) replaced++; else added++;
    out[k] = { en: row.en, es: v };
  }
  fs.writeFileSync(target, JSON.stringify(out, null, 1) + '\n');
  console.log(`lotes: ${files.length} | traducciones: ${Object.keys(es).length} | añadidas: ${added} | actualizadas: ${replaced} | claves desconocidas: ${unknown}`);
  console.log(`entradas totales en ${target}: ${Object.keys(out).length}`);
  process.exit(0);
}

// volcado
const uniq = new Map();
for (const r of rows) {
  const list = uniq.get(r.en) || [];
  list.push(r);
  uniq.set(r.en, list);
}
const items = [...uniq.entries()].map(([en, list]) => ({ en, list }))
  .sort((a, b) => a.en.length - b.en.length);

const parts = [];
items.forEach((it, n) => {
  const metas = it.list.map((r) => `${r.key} [${r.name}]`).join(' + ');
  parts.push(`===== ${n + 1}/${items.length} | ${it.en.length} car | ${metas}\n${it.en}`);
});
fs.writeFileSync('.scratch/trans/todo.txt', parts.join('\n\n') + '\n');

// reparto en lotes de ~7000 caracteres de origen
let batch = [];
let size = 0;
let n = 1;
const plan = [];
items.forEach((it, i) => {
  batch.push(i + 1);
  size += it.en.length;
  if (size >= 7000) { plan.push({ batch: n, from: batch[0], to: batch[batch.length - 1], n: batch.length, chars: size }); n++; batch = []; size = 0; }
});
if (batch.length) plan.push({ batch: n, from: batch[0], to: batch[batch.length - 1], n: batch.length, chars: size });
console.log('textos únicos:', items.length, '| lotes:', plan.length);
for (const p of plan) console.log(`  lote ${p.batch}: ${p.from}-${p.to} (${p.n} textos, ${p.chars} car)`);

#!/usr/bin/env node
/**
 * build-items.mjs
 * ---------------------------------------------------------------------------
 * Genera el catálogo de objetos oficiales para el inventario a partir del
 * SRD 5.1 en español publicado en srd.nosolorol.com (Open Game License 1.0a).
 *
 * Fuentes:
 *   - equipamiento/armas.html
 *   - equipamiento/armadura.html
 *   - equipamiento/equipo_de_aventuras.html
 *   - equipamiento/herramientas.html
 *   - magia/objetos/<slug>.html  (índice de "Objetos Mágicos por Nombre")
 *
 * Salidas (data/compendium/):
 *   items.app.json -> array de OfficialItem con el esquema del proyecto
 *   items.md       -> informe de generación (fuente, licencia, avisos)
 *
 * Uso:  node scripts/build-items.mjs
 * Requiere red para descargar el SRD (el JSON generado queda versionado).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'data', 'compendium');
const BASE = 'https://srd.nosolorol.com/DD5';

const REPORT = { warnings: [], skipped: [], conflicts: [] };

// ------------------------------------------------------------------ utilidades
const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

const clean = (s) =>
  decode(s)
    .replace(/<br\s*\/?>/gi, ' ')
    // Marcadores para conservar los saltos de párrafo y de fila de tabla sin
    // que los saltos de línea del HTML (blandos) se cuelen en el texto.
    .replace(/<\/p>/gi, '\u0000')
    .replace(/<\/tr>/gi, '\u0001')
    .replace(/<\/td>/gi, '\u0002')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\u0002\s*/g, ' | ')
    .replace(/\s*\u0001\s*/g, '\n')
    .replace(/\s*\u0000\s*/g, '\n\n')
    .trim();

const cell = (s) =>
  decode(s)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const slugify = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function parseGp(text) {
  const m = cell(text).match(/^(\d+(?:[.,]\d+)?)\s*(pc|pp|po|pe|pl)$/i);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  const unit = m[2].toLowerCase();
  const factor = unit === 'pc' ? 0.01 : unit === 'pp' ? 0.1 : unit === 'pe' ? 0.5 : unit === 'pl' ? 10 : 1;
  return Math.round(n * factor * 100) / 100;
}

function parseLb(text) {
  const t = cell(text);
  if (!t || /^[-—–]$/.test(t)) return 0;
  const frac = t.match(/^(\d+)\s*\/\s*(\d+)\s*lb/i);
  if (frac) return Math.round((Number(frac[1]) / Number(frac[2])) * 100) / 100;
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*lb/i);
  return m ? parseFloat(m[1].replace(',', '.')) : 0;
}

const normKey = (name) =>
  name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');

async function fetchText(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'dmtool-build/1.0 (item catalog)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (i === tries - 1) throw err;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
}

// -------------------------------------------------------------------- tablas
function tableRows(html) {
  const rows = [];
  for (const table of html.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    for (const tr of table[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
      const cells = [...tr[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => cell(c[1]));
      if (cells.length) rows.push(cells);
    }
  }
  return rows;
}

function isHeaderRow(cells) {
  return cells.length === 1 && /^(Nombre|Objeto|Armadura|Precio|Herramientas|Instrumento|Juegos|Vehículos)/i.test(cells[0]);
}

function equipmentItem(name, type, category, gp, weight, description) {
  return {
    name,
    type,
    category,
    rarity: 'Común',
    weight,
    value_gp: gp,
    description,
  };
}

function parseWeapons(html) {
  const items = [];
  let category = 'Armas';
  for (const cells of tableRows(html)) {
    if (cells.length === 1) {
      const c = cells[0];
      if (!isHeaderRow(cells)) category = c;
      continue;
    }
    if (!/^Nombre$/i.test(cells[0]) && cells.length >= 5) {
      const gp = parseGp(cells[1]);
      if (gp == null) continue;
      const [name, , damage, weightRaw, props] = cells;
      const weight = parseLb(weightRaw);
      const bits = [];
      if (damage && !/^[-—–]$/.test(damage)) bits.push(`Daño ${damage.toLowerCase()}`);
      if (props && !/^[-—–]$/.test(props)) bits.push(`Propiedades: ${props.toLowerCase()}`);
      items.push(equipmentItem(name, 'Arma', category, gp, weight, bits.join('. ') + (bits.length ? '.' : '')));
    }
  }
  return items;
}

function parseArmor(html) {
  const items = [];
  let category = 'Armadura';
  for (const cells of tableRows(html)) {
    if (cells.length === 1) {
      if (!isHeaderRow(cells)) category = cells[0];
      continue;
    }
    if (!/^Armadura$/i.test(cells[0]) && cells.length >= 6) {
      const gp = parseGp(cells[1]);
      if (gp == null) continue;
      const [name, , ac, strength, stealth, weightRaw] = cells;
      const bits = [`CA ${ac}`];
      if (strength && !/^[-—–]$/.test(strength)) bits.push(`Fue ${strength.replace(/^Fue\s*/i, '')}`);
      if (/desventaja/i.test(stealth)) bits.push('Desventaja en Sigilo');
      items.push(equipmentItem(name, 'Armadura', category, gp, parseLb(weightRaw), bits.join('. ') + '.'));
    }
  }
  return items;
}

function parseGear(html, categoryFallback) {
  const items = [];
  let category = categoryFallback;
  // Muchos objetos llevan su descripción en un párrafo "<b>Nombre.</b> texto".
  const descriptions = new Map();
  for (const m of html.matchAll(/<p[^>]*>\s*<b>([^<]{1,80})\.\s*<\/b>([\s\S]*?)<\/p>/gi)) {
    const text = clean(m[2]);
    if (text) descriptions.set(normKey(decode(m[1])), text);
  }

  for (const cells of tableRows(html)) {
    if (cells.length === 1) {
      if (!isHeaderRow(cells)) category = cells[0];
      continue;
    }
    if (!/^(Objeto|Herramientas)$/i.test(cells[0]) && cells.length >= 3) {
      const gp = parseGp(cells[1]);
      if (gp == null) continue;
      const [name, , weightRaw] = cells;
      const type = /^poción/i.test(name) ? 'Poción' : /^pergamino/i.test(name) ? 'Pergamino' : 'General';
      items.push(equipmentItem(name, type, category, gp, parseLb(weightRaw), descriptions.get(normKey(name)) ?? ''));
    }
  }
  return items;
}

// ----------------------------------------------------------- objetos mágicos
const TYPE_MAP = [
  [/^poción/i, 'Poción'],
  [/^pergamino/i, 'Pergamino'],
  [/^anillo/i, 'Anillo'],
  [/^arma/i, 'Arma'],
  [/^munición/i, 'Arma'],
  [/^(armadura|escudo)/i, 'Armadura'],
  [/^objeto maravilloso/i, 'General'],
  [/^(bastón|cetro|varita)/i, 'General'],
];

function parseRarity(meta, name) {
  // La rareza va detrás del tipo ("Anillo, raro") y puede llevar texto extra
  // entre paréntesis; se busca como palabra completa, de la más específica a
  // la más genérica ("muy raro" antes que "raro").
  const m = meta.match(/\b(poco común(?:es)?|muy rar[ao]s?|legendari[ao]s?|artefacto|común(?:es)?|rar[ao]s?)\b/i);
  if (!m) {
    REPORT.warnings.push(`${name}: rareza no reconocida en "${meta}"`);
    return 'Común';
  }
  const word = m[1].toLowerCase();
  if (word.startsWith('común') || word.startsWith('comun')) return 'Común';
  if (word.startsWith('poco')) return 'Poco Común';
  if (word.startsWith('rara') || word.startsWith('raro')) return 'Raro';
  if (word.startsWith('muy')) return 'Muy Raro';
  if (word.startsWith('legendaria')) return 'Legendario';
  return 'Artefacto';
}

function parseMagicPage(html, fallbackName) {
  const start = html.search(/<div class="col">/i);
  if (start < 0) throw new Error('contenido no encontrado');
  const block = html.slice(start, html.indexOf('</div>', start) + 6);

  const h2 = block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  const name = clean(h2 ? h2[1] : fallbackName);
  const paragraphs = [...block.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => clean(m[1])).filter(Boolean);
  if (!paragraphs.length) throw new Error('sin párrafos');
  const meta = paragraphs[0];
  if (!/^(anillo|arma|municion|municiones|armadura|escudo|poción|pergamino|bastón|cetro|varita|objeto maravilloso)/i.test(meta)) {
    throw new Error(`metadatos no reconocidos: "${meta.slice(0, 60)}"`);
  }

  // Texto de la descripción: se quitan el título y el párrafo de metadatos
  // (el primero); las tablas se aplanan con "celda | celda" por fila.
  const rich = clean(
    block
      .replace(/<h2[^>]*>[\s\S]*?<\/h2>/i, '')
      .replace(/<p[^>]*>[\s\S]*?<\/p>/i, '')
      .replace(/<\/tr>/gi, '\n')
      .replace(/<\/td>/gi, ' | ')
  ).replace(/\s*\|\s*$/gm, '').trim();

  const type = TYPE_MAP.find(([re]) => re.test(meta))?.[1] ?? 'General';
  const rarity = parseRarity(meta, name);
  const attuned = /sintonizaci[oó]n/i.test(meta);
  const description = [attuned ? 'Requiere sintonización.' : '', rich]
    .filter(Boolean)
    .join('\n\n');

  return { name, type, category: meta.split(',')[0].trim(), rarity, weight: 0, value_gp: 0, description };
}

// ------------------------------------------------------------------ ejecución
async function main() {
  const equipmentPages = [
    ['armas.html', parseWeapons],
    ['armadura.html', parseArmor],
    ['equipo_de_aventuras.html', (h) => parseGear(h, 'Equipo de aventuras')],
    ['herramientas.html', (h) => parseGear(h, 'Herramientas')],
  ];

  const items = [];
  for (const [file, parse] of equipmentPages) {
    const html = await fetchText(`${BASE}/equipamiento/${file}`);
    const before = items.length;
    items.push(...parse(html));
    console.log(`✔ ${file}: ${items.length - before} objetos`);
  }

  const index = await fetchText(`${BASE}/index.html`);
  const urls = new Map();
  for (const m of index.matchAll(/<option value="\.\/magia\/objetos\/([^"]+)">([^<]+)<\/option>/g)) {
    urls.set(m[1], decode(m[2]).trim());
  }
  console.log(`… descargando ${urls.size} objetos mágicos`);

  const magic = [];
  const queue = [...urls.entries()];
  const workers = Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const [slug, fallbackName] = queue.shift();
      try {
        const html = await fetchText(`${BASE}/magia/objetos/${slug}`);
        magic.push(parseMagicPage(html, fallbackName));
      } catch (err) {
        REPORT.skipped.push(`${fallbackName} (${slug}): ${err.message}`);
      }
    }
  });
  await Promise.all(workers);
  items.push(...magic);
  console.log(`✔ ${magic.length} objetos mágicos`);

  // Deduplicar por nombre normalizado y asignar ids únicos.
  const seen = new Map();
  const unique = [];
  for (const item of items) {
    const key = normKey(item.name);
    if (!key) continue;
    if (seen.has(key)) {
      REPORT.conflicts.push(`duplicado ignorado: ${item.name}`);
      continue;
    }
    seen.set(key, item);
    unique.push(item);
  }

  const usedIds = new Set();
  for (const item of unique) {
    let id = slugify(item.name) || 'objeto';
    let n = 2;
    while (usedIds.has(id)) id = `${slugify(item.name) || 'objeto'}-${n++}`;
    usedIds.add(id);
    item.id = id;
  }

  const TYPE_ORDER = ['Arma', 'Armadura', 'Poción', 'Pergamino', 'Anillo', 'Tesoro', 'General'];
  unique.sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name, 'es'));

  const out = unique.map(({ id, name, type, rarity, weight, value_gp, description, category }) => ({
    id,
    name,
    type,
    rarity,
    weight,
    value_gp,
    description,
    category,
  }));

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'items.app.json'), JSON.stringify(out, null, 2) + '\n');

  const generatedAt = new Date().toISOString();
  const md = [
    '# Catálogo de objetos oficiales — informe de generación',
    '',
    `- Generado: ${generatedAt}`,
    `- Objetos: **${out.length}** (${unique.filter((i) => i.rarity === 'Común').length} comunes, ${unique.filter((i) => i.rarity !== 'Común').length} mágicos)`,
    '- Fuente: SRD 5.1 en español — https://srd.nosolorol.com/DD5/',
    '- Licencia: Open Game License v1.0a. Traducción: Ana Navalón (Nosolorol Ediciones).',
    '',
    '## Distribución por tipo',
    '',
    '| Tipo | Objetos |',
    '|---|---|',
    ...TYPE_ORDER.map((t) => `| ${t} | ${out.filter((i) => i.type === t).length} |`),
    '',
    '## Avisos',
    '',
    REPORT.warnings.length ? REPORT.warnings.map((w) => `- ${w}`).join('\n') : '- ninguno',
    '',
    '## Omitidos',
    '',
    REPORT.skipped.length ? REPORT.skipped.map((w) => `- ${w}`).join('\n') : '- ninguno',
    '',
    '## Duplicados',
    '',
    REPORT.conflicts.length ? REPORT.conflicts.map((w) => `- ${w}`).join('\n') : '- ninguno',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'items.md'), md);

  console.log(`✔ ${out.length} objetos -> data/compendium/`);
  console.log(`  omitidos=${REPORT.skipped.length}  avisos=${REPORT.warnings.length}  duplicados=${REPORT.conflicts.length}`);
}

main().catch((err) => {
  console.error(`✘ ${err.message}`);
  process.exit(1);
});

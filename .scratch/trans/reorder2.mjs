import fs from 'node:fs';

const path = 'scripts/es-formulas.mjs';
let src = fs.readFileSync(path, 'utf8');

const SEC = '  // ============ 1. frases fijas ========================================\n';
const FROM = '  [/\\b(Melee or Ranged|Ranged|Melee) (Weapon|Spell) Attack:/g,';
const TO = '  // --- daño ---';

const iFrom = src.indexOf(FROM);
const iTo = src.indexOf(TO);
if (iFrom < 0 || iTo < 0 || iTo < iFrom) throw new Error(`marcadores: ${iFrom} ${iTo}`);

const chunk = src.slice(iFrom, iTo);
src = src.slice(0, iFrom) + src.slice(iTo);
if (!src.includes(SEC)) throw new Error('sección 1 no encontrada');
src = src.replace(SEC, SEC + chunk);

fs.writeFileSync(path, src);
console.log('bloque de ataque movido al inicio de la sección 1');

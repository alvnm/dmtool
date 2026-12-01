import fs from 'node:fs';

const path = 'scripts/es-formulas.mjs';
let src = fs.readFileSync(path, 'utf8');

const SEC = '  // ============ 1. frases fijas ========================================\n';
const FROM = '  // --- armas de aliento ---';
const TO = '  // --- pronombre "it" en posiciones fijas ---';
const FOOT = "  [/\\b(\\d+)-foot\\b/g, '$1 pies'],\n";
const SEC2 = '  // ============ 2. posesivos y determinantes ===========================\n';

const iFrom = src.indexOf(FROM);
const iTo = src.indexOf(TO);
if (iFrom < 0 || iTo < 0 || iTo < iFrom) throw new Error('marcadores no encontrados: ' + iFrom + ' ' + iTo);

const chunk = src.slice(iFrom, iTo);
src = src.slice(0, iFrom) + src.slice(iTo);

// el chunk pasa al principio de la sección 1
if (!src.includes(SEC)) throw new Error('sección 1 no encontrada');
src = src.replace(SEC, SEC + chunk);

// "N-foot" genérico solo después de las reglas de aliento
if (!src.includes(FOOT)) throw new Error('regla -foot no encontrada');
src = src.replace(FOOT, '');
if (!src.includes(SEC2)) throw new Error('sección 2 no encontrada');
src = src.replace(SEC2, FOOT + SEC2);

fs.writeFileSync(path, src);
console.log('reordenado OK');

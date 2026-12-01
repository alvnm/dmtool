// Repara los caracteres de retroceso (0x08) que sustituyeron a "\b" en las
// regex de es-formulas.mjs (4 reglas dejaron de casar: you, yours, themselves, used).
import fs from 'node:fs';
const p = 'scripts/es-formulas.mjs';
const src = fs.readFileSync(p, 'utf8');
const n = (src.match(/\x08/g) || []).length;
const fixed = src.replace(/\x08/g, '\\b');
fs.writeFileSync(p, fixed);
console.log('control chars reparados:', n, '| quedan:', (fixed.match(/\x08/g) || []).length);

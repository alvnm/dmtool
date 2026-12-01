// Uso: node .scratch/trans/compare.mjs <antes> <después>
import fs from 'node:fs';
const [a, b] = process.argv.slice(2);
const A = JSON.parse(fs.readFileSync(`.scratch/trans/state-${a}.json`, 'utf8'));
const B = JSON.parse(fs.readFileSync(`.scratch/trans/state-${b}.json`, 'utf8'));
const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
let gain = 0, reg = 0, gone = 0;
const regs = [], gains = [];
for (const k of keys) {
  const x = A[k], y = B[k];
  if (x === undefined || y === undefined) { gone++; continue; }
  if (x === 'en' && y === 'es') { gain++; if (gains.length < 30) gains.push(k); }
  if (x === 'es' && y === 'en') { reg++; regs.push(k); }
}
console.log(`ganadas (en->es): ${gain} | regresiones (es->en): ${reg} | claves distintas: ${gone}`);
if (reg) console.log('REGRESIONES:\n' + regs.join('\n'));
if (gains.length) console.log('muestra de ganadas:\n' + gains.slice(0, 15).join('\n'));

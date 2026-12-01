import fs from 'node:fs';

const cambios = [
  ['scripts/_trans/spell-descs.es-07-nivel-6.json', 'magic-jar',
    [['contra tu propia CD de lanzamiento', 'contra tu propia CD de conjuro']]],
  ['scripts/_trans/spell-descs.es-07-nivel-6.json', 'eyebite',
    [['usar la acción de Correr', 'usar la acción Correr']]],
  ['scripts/_trans/spell-descs.es-07-nivel-6.json', 'wind-walk',
    [['son la acción de Correr', 'son la acción Correr']]],
  ['scripts/_trans/spell-descs.es-09-nivel-8.json', 'earthquake',
    [['necesitará una prueba de Fuerza (Atletismo) CD 20', 'necesitará una comprobación de Fuerza (Atletismo) CD 20']]],
  ['scripts/_trans/spell-descs.es-09-nivel-8.json', 'maze',
    [['hace una prueba de Inteligencia CD 20', 'hace una comprobación de Inteligencia CD 20']]],
  ['scripts/_trans/spell-descs.es-09-nivel-8.json', 'tsunami',
    [['debe superar una prueba de Fuerza (Atletismo)', 'debe superar una comprobación de Fuerza (Atletismo)'],
     ['Si falla la prueba, no puede moverse', 'Si falla la comprobación, no puede moverse']]],
  ['scripts/_trans/spell-descs.es-10-nivel-9.json', 'shapechange',
    [['el bonificador indicado en sus estadísticas', 'el bonus indicado en sus estadísticas'],
     ['usa el bonificador de la criatura en lugar del tuyo', 'usa el bonus de la criatura en lugar del tuyo']]],
];

let total = 0;
for (const [path, id, pares] of cambios) {
  const j = JSON.parse(fs.readFileSync(path, 'utf8'));
  for (const [de, a] of pares) {
    if (!j[id].includes(de)) throw new Error(`no encontrado en ${id}: ${de}`);
    j[id] = j[id].replace(de, a);
    total++;
  }
  fs.writeFileSync(path, JSON.stringify(j, null, 2) + '\n');
}
console.log('reemplazos aplicados:', total);

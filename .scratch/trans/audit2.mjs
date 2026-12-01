import fs from 'node:fs';
const files = fs.readdirSync('scripts/_trans').filter(f => /^spell-descs\.es.*\.json$/.test(f)).sort();
const g = { viejo: '', nuevo: '' };
for (const f of files) {
  const j = JSON.parse(fs.readFileSync('scripts/_trans/' + f, 'utf8'));
  g[/-(0[1-6])-/.test(f) ? 'viejo' : 'nuevo'] += Object.values(j).join('\n') + '\n';
}
const terms = [
  'terreno difícil', 'terreno dificultoso', 'terreno difícil o',
  'asalto', 'ronda',
  'bonus', 'bonificador',
  'CD de conjuro', 'CD de salvación', 'CD de lanzamiento',
  'comprobación', 'prueba',
  'apresad', 'sujeción', 'restringid',
  'ensordecid', 'sordo', 'sorda', 'sordera',
  'constructo', 'construcción', 'construcciones', 'autómata',
  'espacio de hechizo', 'espacio de conjuro', 'ranura',
  'media cobertura', 'cobertura de tres cuartos', 'cobertura total',
  'ventaja', 'desventaja',
  'salvación de', 'tirada de salvación',
  'acción de Correr', 'acción de correr',
  'nivel de desafío',
];
for (const t of terms) {
  const c = (s) => (s.match(new RegExp(t, 'gi')) || []).length;
  console.log(`${t.padEnd(28)} 0-5:${String(c(g.viejo)).padStart(3)}  6-9:${String(c(g.nuevo)).padStart(3)}`);
}

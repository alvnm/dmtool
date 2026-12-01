import fs from 'node:fs';
const files = fs.readdirSync('scripts/_trans').filter(f => /^spell-descs\.es.*\.json$/.test(f)).sort();
const viejo = {}, nuevo = {};
for (const f of files) {
  const j = JSON.parse(fs.readFileSync('scripts/_trans/' + f, 'utf8'));
  const dst = /-(0[1-6])-/.test(f) ? viejo : nuevo;
  for (const t of Object.values(j)) (dst.txt ??= []).push(t);
}
const txt = (o) => (o.txt || []).join('\n');
const pares = [
  ['comprobación', 'prueba'],
  ['CD de conjuro', 'CD de salvación'],
  ['bonificador', 'bonus'],
  ['constructo', 'construcción'],
  ['autómata', 'constructo'],
  ['no-muerto', 'no muerto'],
  ['apresad', 'restringid'],
  ['derribad', 'pronad'],
  ['atemoriz', 'asustad'],
  ['ensordecid', 'sord'],
  ['nivel de desafío', 'valor de desafío'],
  ['espacio de hechizo', 'ranura'],
  ['acción adicional', 'acción de bonificación'],
  ['hechizo', 'conjuro'],
  ['\bpo\b', '\bgp\b'],
  ['\bDJ\b', '\bDM\b'],
  ['os ', 'vuestr'],
  ['podéis', 'puedes'],
  ['estáis', 'estás'],
  ['sois', 'eres'],
];
const v = txt(viejo), n = txt(nuevo);
for (const [a, b] of pares) {
  const ca = (v.match(new RegExp(a, 'gi')) || []).length;
  const cb = (v.match(new RegExp(b, 'gi')) || []).length;
  const na = (n.match(new RegExp(a, 'gi')) || []).length;
  const nb = (n.match(new RegExp(b, 'gi')) || []).length;
  console.log(`${a.padEnd(26)} 0-5:${String(ca).padStart(3)}  ${b.padEnd(24)} 0-5:${String(cb).padStart(3)} | 6-9 → ${a}:${na}  ${b}:${nb}`);
}

/**
 * es-formulas.mjs
 * ---------------------------------------------------------------------------
 * Traducción al español de las *fórmulas* del SRD: descripciones de acciones y
 * rasgos de monstruos (y fragmentos mecánicos de hechizos) que siguen plantillas
 * fijas: líneas de ataque, armas de aliento, tiradas de salvación, ventajas…
 *
 * Diseño en dos capas:
 *   1. Reglas ordenadas —frases fijas primero, después artículo+sustantivo,
 *      posesivos, números y léxico suelto— aplicadas en varias pasadas hasta
 *      que el texto deja de cambiar.
 *   2. COMPUERTA — si al terminar queda una sola palabra inglesa, se devuelve el
 *      texto ORIGINAL. Nunca se publica medio-inglés: o la descripción sale
 *      entera en español o se queda en inglés (las prosas largas quedan fuera
 *      de alcance a propósito).
 *
 * Uso:  esFormula(texto) -> texto en español, o el original si no es fórmula.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ------------------------------------------------------------------ léxico
const ABILITY_ES = {
  strength: 'Fuerza', dexterity: 'Destreza', constitution: 'Constitución',
  intelligence: 'Inteligencia', wisdom: 'Sabiduría', charisma: 'Carisma',
};

const SKILL_ES = {
  acrobatics: 'Acrobacias', arcana: 'Arcanos', athletics: 'Atletismo',
  deception: 'Engaño', history: 'Historia', insight: 'Intuición',
  intimidation: 'Intimidación', investigation: 'Investigación', medicine: 'Medicina',
  nature: 'Naturaleza', perception: 'Percepción', performance: 'Interpretación',
  persuasion: 'Persuasión', religion: 'Religión', 'sleight of hand': 'Juego de Manos',
  stealth: 'Sigilo', survival: 'Supervivencia',
};

const DAMAGE_ES = {
  acid: 'de ácido', bludgeoning: 'contundente', cold: 'de frío', fire: 'de fuego',
  force: 'de fuerza', lightning: 'de relámpago', necrotic: 'necrótico',
  piercing: 'perforante', poison: 'de veneno', psychic: 'psíquico',
  radiant: 'radiante', slashing: 'cortante', thunder: 'de trueno',
};

const ELEMENT_ES = {
  fire: 'fuego', acid: 'ácido', lightning: 'relámpago', cold: 'frío',
  poison: 'veneno', poisonous: 'veneno', thunder: 'trueno', necrotic: 'necrótico',
  radiant: 'energía radiante', sleep: 'gases de sueño', icy: 'una ráfaga helada',
  steam: 'vapor', smoke: 'humo', air: 'aire', water: 'agua', repulsion: 'energía de repulsión',
};

/** Sustantivos: inglés -> español singular (sin artículo). */
const CONDITION_ES = {
  blinded: 'ciego', charmed: 'encantado', deafened: 'sordo', exhausted: 'agotado',
  frightened: 'asustado', grappled: 'agarrado', incapacitated: 'incapacitado',
  invisible: 'invisible', paralyzed: 'paralizado', petrified: 'petrificado',
  poisoned: 'envenenado', prone: 'tumbado', restrained: 'restringido',
  stunned: 'aturdido', unconscious: 'inconsciente',
};

/** Otros adjetivos que acompañan a sustantivos en las fórmulas. */
const ADJ_EXTRA = {
  willing: 'voluntario', hostile: 'hostil', living: 'vivo', dead: 'muerto',
  friendly: 'amistoso', diseased: 'enfermo', wounded: 'herido', anchored: 'sujeto',
};
const NOUN_ES = {
  // --- criaturas del bestiario ---
  aboleth: 'aboleth', acolyte: 'acólito', allosaurus: 'allosauro', ape: 'simio',
  archmage: 'archimago', assassin: 'asesino', azer: 'azer', baboon: 'babuino',
  basilisk: 'basilisco', bear: 'oso', beetle: 'escarabajo', behir: 'behir',
  berserker: 'berserker', blight: 'malplantado', boar: 'jabalí', bugbear: 'bugbear',
  bulette: 'bulette', bullewug: 'bullywug', bullywug: 'bullywug', cat: 'gato',
  centaur: 'centauro', centipede: 'ciempiés', chimera: 'quimera', chuul: 'chuul',
  cloaker: 'cloaker', cockatrice: 'cocuatrizo', crab: 'cangrejo',
  crocodile: 'cocodrilo', cultist: 'cultista', cyclops: 'cíclope', dretch: 'dretch',
  devil: 'diablo', djinni: 'djinni', dog: 'perro', dolphin: 'delfín',
  doppelganger: 'doppelgänger', dragon: 'dragón', dracolich: 'dracoliche',
  drider: 'drácnido', drow: 'elfo oscuro', druid: 'druida', dryad: 'dríada',
  duergar: 'duergar', dwarf: 'enano', eagle: 'águila', efreeti: 'efrit',
  eel: 'anguila', elemental: 'elemental', elephant: 'elefante', elf: 'elfo',
  ettercap: 'étercap', ettin: 'ettin', fanatic: 'fanático', fiend: 'diablura',
  flameskull: 'calavera ígnea', fist: 'puño', frog: 'rana', gargoyle: 'gárgola',
  ghast: 'ghast', ghost: 'fantasma', ghoul: 'necrófago', giant: 'gigante',
  gnome: 'gnomo', goblin: 'goblin', golem: 'gólem', gorgon: 'gorgona',
  grick: 'grick', griffon: 'grifo', grimlock: 'grimlock', harpy: 'harpía',
  hawk: 'halcón', hound: 'sabueso', hippogriff: 'hipogrifo', hobgoblin: 'hobgoblin',
  homunculus: 'homúnculo', hyena: 'hiena', hydra: 'hidra', imp: 'diablillo',
  jackal: 'chacal', kenku: 'kenku', kobold: 'kóbold', kraken: 'kraken',
  kuo: 'kuo-toa', lamia: 'lamia', lich: 'liche', lion: 'león', lizard: 'lagarto',
  lizardfolk: 'hombre lagarto', magmin: 'magmin', mammoth: 'mamut',
  manticore: 'mantícora', mastiff: 'mastín', medusa: 'medusa', merfolk: 'tritón',
  merrow: 'merrow', mephit: 'mefita', mimic: 'mímico', minotaur: 'minotauro',
  mummy: 'momia', naga: 'naga', neck: 'cuello', octopus: 'pulpo', oni: 'oni',
  ooze: 'limo', orc: 'orco', otyugh: 'otyugh', owl: 'búho', owlbear: 'osobuho',
  panther: 'pantera', priest: 'sacerdote', pseudodragon: 'pseudodragón',
  pteranodon: 'pteranodón', quasit: 'quásit', quipper: 'quipper', rat: 'rata',
  raven: 'cuervo', remorhaz: 'remorhaz', rhinoceros: 'rinoceronte', roc: 'roc',
  roper: 'cuerdoso', sailor: 'marinero', salamander: 'salamandra', satyr: 'sátiro',
  scout: 'explorador', shark: 'tiburón', skeleton: 'esqueleto', snake: 'serpiente',
  specter: 'espectro', spider: 'araña', sprite: 'sprite', stirge: 'estirge',
  stalker: 'acechador', swarm: 'enjambre', tarrasque: 'tarrasque', tiger: 'tigre',
  toad: 'sapo', treant: 'treant', triceratops: 'triceratops', troll: 'trol',
  troglodyte: 'troglodita', unicorn: 'unicornio', vampire: 'vampiro',
  vulture: 'buitre', wall: 'muro', whale: 'ballena', werewolf: 'hombre lobo',
  wight: 'tumulario', wolf: 'lobo', worg: 'worg', wraith: 'aparición',
  wyvern: 'guiverno', yeti: 'yeti', zombie: 'zombi', sphinx: 'esfinge',
  beast: 'bestia', humanoid: 'humanoide', undead: 'no-muerto', construct: 'constructo',
  celestial: 'celestial', fey: 'fey', monstrosity: 'monstruosidad',
  aberration: 'aberración', turtle: 'tortuga', snake: 'serpiente',
  solar: 'solar', darkness: 'oscuridad', radius: 'radio', slot: 'ranura',
  slots: 'ranuras', plane: 'plano', shield: 'escudo', trait: 'rasgo',
  object: 'objeto', objects: 'objetos', ceiling: 'techo', ceilings: 'techos',
  // --- sustantivos de reglas, combate e interfaz ---
  action: 'acción', actions: 'acciones', advantage: 'ventaja', air: 'aire',
  ally: 'aliado', amount: 'cantidad', animal: 'animal', appearance: 'apariencia',
  area: 'área', arm: 'brazo', armor: 'armadura', attack: 'ataque',
  attacks: 'ataques', bonus: 'bonificación', breath: 'aliento', camp: 'campamento',
  ceiling: 'techo', chance: 'probabilidad', change: 'cambio', claw: 'garra',
  creator: 'creador', creature: 'criatura', damage: 'daño', day: 'día',
  death: 'muerte', distance: 'distancia', door: 'puerta', effect: 'efecto',
  effects: 'efectos', enemy: 'enemigo', energy: 'energía', eye: 'ojo',
  eyes: 'ojos', face: 'rostro', familiar: 'familiar', feet: 'pies', fire: 'fuego',
  form: 'forma', friend: 'amigo', fury: 'furia', gaze: 'mirada', ground: 'suelo',
  hand: 'mano', hands: 'manos', head: 'cabeza', heart: 'corazón', hit: 'golpe',
  hour: 'hora', image: 'imagen', impact: 'impacto', instrument: 'instrumento',
  jaws: 'faucis', level: 'nivel', life: 'vida', light: 'luz', limit: 'límite',
  line: 'línea', listener: 'oyente', magic: 'magia', master: 'amo',
  matter: 'asunto', minute: 'minuto', mind: 'mente', mist: 'niebla',
  moon: 'luna', motion: 'movimiento', mouth: 'boca', movement: 'movimiento',
  name: 'nombre', night: 'noche', object: 'objeto', opening: 'abertura',
  opportunity: 'oportunidad', order: 'orden', owner: 'dueño', part: 'parte',
  path: 'camino', penalty: 'penalización', people: 'gente',
  percentage: 'porcentaje', peril: 'peligro', place: 'lugar', plan: 'plano',
  plant: 'planta', pool: 'poza', portal: 'portal', presence: 'presencia',
  prey: 'presa', reaction: 'reacción', reason: 'razón', rest: 'descanso',
  result: 'resultado', ring: 'anillo', room: 'habitación', round: 'asalto',
  saving: 'tirada', scale: 'escuela', school: 'escuela', senses: 'sentidos',
  shape: 'forma', side: 'lado', sight: 'vista', silence: 'silencio',
  size: 'tamaño', skill: 'habilidad', slam: 'golpe', sleep: 'sueño',
  smell: 'olfato', space: 'espacio', spell: 'conjuro', spells: 'conjuros',
  speed: 'velocidad', spirit: 'espíritu', staff: 'bastón', star: 'estrella',
  step: 'paso', stone: 'piedra', storm: 'tormenta', surface: 'superficie',
  swamp: 'pantano', swim: 'natación', symbol: 'símbolo', tail: 'cola',
  target: 'objetivo', terrain: 'terreno', thing: 'cosa', thought: 'pensamiento',
  thunder: 'trueno', time: 'tiempo', title: 'título', touch: 'toque',
  track: 'rastro', trait: 'rasgo', tree: 'árbol', turn: 'turno',
  turns: 'turnos', unit: 'unidad', use: 'uso', value: 'valor', victim: 'víctima',
  voice: 'voz', war: 'guerra', water: 'agua', weapon: 'arma',
  weapons: 'armas', week: 'semana', weight: 'peso', width: 'ancho',
  wind: 'viento', wing: 'ala', wings: 'alas', wish: 'deseo', word: 'palabra',
  world: 'mundo', wound: 'herida', year: 'año', summoner: 'invocador',
  wearer: 'portador', companion: 'compañero', captain: 'capitán',
  warrior: 'guerrero', initiate: 'iniciado', reaver: 'saqueador',
  follower: 'seguidor', ally: 'aliado', mind: 'mente', tongue: 'lengua',
  beast: 'bestia', coil: 'espiral', tail: 'cola', reach: 'alcance',
  // --- armas citadas en prosa (multiataques: "makes two shortsword attacks") ---
  shortsword: 'espada corta', longsword: 'espada larga', greatsword: 'espadón',
  scimitar: 'cimitarra', battleaxe: 'hacha de batalla', handaxe: 'hacha de mano',
  greataxe: 'gran hacha', warhammer: 'martillo de guerra', morningstar: 'maza con púas',
  mace: 'maza', club: 'garrote', greatclub: 'gran garrote', dagger: 'daga',
  spear: 'lanza', javelin: 'jabalina', whip: 'látigo', pike: 'pica',
  trident: 'tridente', rapier: 'estoque', glaive: 'gláveo', halberd: 'alabarda',
  quarterstaff: 'bastón', sling: 'honda', net: 'red', crossbow: 'ballesta',
  longbow: 'arco largo', shortbow: 'arco corto', unarmed: 'golpes sin armas',
  tentacle: 'tentáculo', tentacles: 'tentáculos', weapon: 'arma', weapons: 'armas',
  // --- sustantivos de las fórmulas de hechizos y rasgos ---
  range: 'alcance', direction: 'dirección', location: 'lugar', existence: 'existencia',
  control: 'control', energy: 'energía', body: 'cuerpo', cube: 'cubo', sphere: 'esfera',
  line: 'línea', stone: 'piedra', cloud: 'nube', wind: 'viento', corpse: 'cadáver',
  curse: 'maldición', disease: 'enfermedad', language: 'idioma', condition: 'condición',
  flame: 'llama', flames: 'llamas', wall: 'muro', armor: 'armadura', item: 'objeto',
  sound: 'sonido', cover: 'cobertura', modifier: 'modificador', companion: 'compañero',
  class: 'clase', feature: 'rasgo', features: 'rasgos', inch: 'pulgada',
  addition: 'adición', example: 'ejemplo', command: 'orden', commands: 'órdenes',
  challenge: 'desafío', rating: 'valoración', restoration: 'restauración',
  lair: 'guarida', capabilities: 'capacidades', corners: 'esquinas', demon: 'demonio',
  reduction: 'reducción', person: 'persona', means: 'medio', target: 'objetivo',
  targets: 'objetos', bolt: 'descarga', item: 'objeto', square: 'casilla',
  squares: 'casillas', bonus: 'bonificación', round: 'asalto', time: 'tiempo',
  surface: 'superficie', number: 'número', place: 'lugar', sense: 'sentido',
  senses: 'sentidos', type: 'tipo', chance: 'probabilidad', score: 'tirada',
  scores: 'tiradas', physical: 'físico', current: 'actual', reaction: 'reacción',
  reactions: 'reacciones', limb: 'miembro', limbs: 'miembros',
  choice: 'elección', desires: 'deseos', desire: 'deseo', mercy: 'piedad',
};

// Excepciones de artículo que la heurística no acierta (o apócope ante vocal)
const ARTICLE_EXC = {
  el: new Set(['arma', 'alma', 'agua', 'área', 'aura', 'hacha', 'hambre', 'ala',
    'horda']),
  la: new Set(['enjambre', 'hada', 'hora', 'imagen', 'lama', 'luz', 'mano', 'nube',
    'ola', 'puerta', 'regla', 'sombra', 'tormenta', 'voz', 'aguja', 'bola', 'caída',
    'carne', 'casa', 'cueva', 'estrella', 'espada', 'velocidad', 'mirada']),
};

const articleOf = (es, capitalized = false) => {
  const w = es.toLowerCase();
  let art;
  if (ARTICLE_EXC.el.has(w)) art = 'el';
  else if (ARTICLE_EXC.la.has(w)) art = 'la';
  else if (/(ción|sión|dad|tad|tud|tis|mbre|ncie|tud)$/.test(w)) art = 'la';
  else if (/a$/.test(w)) art = 'la';
  else art = 'el';
  if (art === 'la' && /^[áéíóú]/.test(w)) art = 'el';
  return capitalized ? art[0].toUpperCase() + art.slice(1) : art;
};

const pluralOf = (es) => {
  if (/z$/.test(es)) return es.slice(0, -1) + 'ces';
  if (/s$|x$/.test(es)) return es + 'es';
  if (/ión$/.test(es)) return es.slice(0, -2) + 'ones';
  if (/[aeiouáéíóú]$/.test(es)) return es + 's';
  return es + 'es';
};

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * "The dragon" / "the creatures" -> "el dragón" / "las criaturas".
 * Devuelve null si el sustantivo no está en el diccionario.
 */
function nounPhrase(en, capitalized) {
  const lower = String(en).toLowerCase();
  const plural = /s$/.test(lower) && !/(ss|us|is)$/.test(lower);
  const singular = plural ? lower.slice(0, -1) : lower;
  const es = NOUN_ES[singular] ?? NOUN_ES[lower];
  if (!es) return null;
  const word = plural ? pluralOf(es) : es;
  return articleOf(word, capitalized) + ' ' + word;
}

/** Singular sin artículo (armas, posesivos). */
function nounOnly(en) {
  const lower = String(en).toLowerCase();
  const es = NOUN_ES[lower] ?? NOUN_ES[lower.replace(/s$/, '')];
  if (!es) return null;
  return es;
}

// "su X" / "sus X" usados por las fórmulas de ataque y los posesivos
const PART_ES = {
  bite: 'su mordedura', claw: 'su garra', claws: 'sus garras', tail: 'su cola',
  tentacle: 'su tentáculo', tentacles: 'sus tentáculos', horn: 'su cuerno',
  horns: 'sus cuernos', hooves: 'sus cascos', stinger: 'su aguijón',
  sting: 'su aguijón', wings: 'sus alas', wing: 'su ala', beak: 'su pico',
  fists: 'sus puños', fist: 'su puño', talons: 'sus garfas',
  longbow: 'su arco largo', glaive: 'su gláveo', spear: 'su lanza',
  trident: 'su tridente', longsword: 'su espada larga',
  longswords: 'sus espadas largas', greatsword: 'su espadón',
  warhammer: 'su martillo de guerra', dagger: 'su daga', daggers: 'sus dagas',
  pike: 'su pica', whip: 'su látigo', mace: 'su maza', club: 'su garrote',
  scimitar: 'su cimitarra', shortsword: 'su espada corta',
  morningstar: 'su maza con púas', battleaxe: 'su hacha de batalla',
  battleaxes: 'sus hachas de batalla', net: 'su red', chains: 'sus cadenas',
  chain: 'su cadena', tusk: 'su colmillo', tusks: 'sus colmillos',
  mandibles: 'sus mandíbulas', pincer: 'su tenaza', pincers: 'sus tenazas',
  slam: 'su golpe', hand: 'su mano', head: 'su cabeza', heads: 'sus cabezas',
  speed: 'su velocidad', body: 'su cuerpo', eyes: 'sus ojos', gaze: 'su mirada',
  turn: 'su turno', turns: 'sus turnos', action: 'su acción',
  actions: 'sus acciones', spell: 'su conjuro', spells: 'sus conjuros',
  form: 'su forma', size: 'su tamaño', space: 'su espacio',
  summoner: 'su invocador', master: 'su amo', control: 'su control',
  thoughts: 'sus pensamientos', breath: 'su aliento',
  alignment: 'su alineación', hit: 'su golpe', reach: 'su alcance',
  compulsion: 'su compulsión', poisons: 'sus venenos', poison: 'su veneno',
  blood: 'su sangre', soul: 'su alma', heart: 'su corazón', name: 'su nombre',
  master: 'su amo', rider: 'su jinete', chief: 'su jefe', fire: 'su fuego',
  light: 'su luz', roots: 'sus raíces', head: 'su cabeza', amulet: 'su amuleto',
  curse: 'su maldición', location: 'su lugar', prey: 'su presa',
  quarry: 'su presa', rest: 'su descanso', remaining: 'su resto',
  concentration: 'su concentración', telepathy: 'su telepatía',
  reflection: 'su reflejo', service: 'su servicio', emotions: 'sus emociones',
  statistics: 'sus estadísticas', damage: 'su daño', roll: 'su tirada',
  penalty: 'su penalización', limit: 'su límite', kind: 'su especie',
  area: 'su área', space: 'su espacio', reaction: 'su reacción',
  ability: 'su característica', attacks: 'sus ataques', space: 'su espacio',
};

const NUM_ES = { one: 'uno', two: 'dos', three: 'tres', four: 'cuatro', five: 'cinco' };

// ------------------------------------------------------------------ utilidades
/** Reemplazo de palabra que respeta la capitalización original. */
const W = (es) => (m) => {
  if (!es) return m;
  const first = m[0];
  const isCap = first !== first.toLowerCase() && first === first.toUpperCase();
  return isCap ? cap(es) : es;
};

/** Sustantivo en la número que toque (plural si la palabra inglesa es plural). */
const noun = (en) => {
  const lower = String(en).toLowerCase();
  const plural = /s$/.test(lower) && !/(ss|us|is)$/.test(lower);
  const singular = plural ? lower.slice(0, -1) : lower;
  const es = NOUN_ES[singular] ?? NOUN_ES[lower];
  if (!es) return null;
  return plural ? pluralOf(es) : es;
};

/** Verbo en infinitivo, para "to X" y "can X". */
const VERB_INF = {
  be: 'ser', make: 'hacer', take: 'recibir', use: 'usar', move: 'mover', see: 'ver',
  know: 'saber', have: 'tener', get: 'obtener', give: 'dar', spend: 'gastar',
  repeat: 'repetir', choose: 'elegir', reduce: 'reducir', increase: 'aumentar',
  reach: 'alcanzar', enter: 'entrar', leave: 'salir', start: 'empezar', end: 'terminar',
  remain: 'permanecer', appear: 'aparecer', die: 'morir', live: 'vivir', attack: 'atacar',
  cast: 'lanzar', fail: 'fallar', succeed: 'superar', become: 'convertirse',
  deal: 'infliger', read: 'leer', hold: 'sostener', keep: 'mantener', break: 'romper',
  fly: 'volar', swim: 'nadar', climb: 'trepar', hide: 'esconder', escape: 'escapar',
  speak: 'hablar', bite: 'morder', save: 'salvar', form: 'formar',
  communicate: 'comunicar', transform: 'transformar',
  regrow: 'regenerar', regain: 'recuperar', drop: 'dejar caer', act: 'actuar',
  see2: 'ver', hear: 'oíler', smell: 'oler', touch: 'tocar', hold2: 'sostener',
  target: 'apuntar a', targets: 'apuntar a', do: 'hacer', say: 'decir',
  try: 'intentar', try2: 'intentar', move2: 'mover', walk: 'caminar', run: 'correr',
  swim2: 'nadar', breathe: 'respirar', check: 'comprobar', open: 'abrir',
  close: 'cerrar', free: 'liberar', bind: 'atar', free2: 'liberar', pull: 'tirar',
  push: 'empujar', lift: 'levantar', throw: 'lanzar', hurl: 'arrojar',
  carry: 'transportar', wear: 'llevar', wield: 'empuñar', draw: 'desenvainar',
  hide2: 'esconder', become2: 'convertirse', free3: 'liberar', cut: 'cortar',
  hit: 'golpear', damage: 'infligir daño', heal: 'curar', protect: 'proteger',
  control: 'controlar', create: 'crear', destroy: 'destruir', summon: 'invocar',
  release: 'liberar', travel: 'viajar', return: 'regresar', stop: 'detener',
  prevent: 'impedir', allow: 'permitir', force: 'forzar', require: 'requerir',
  include: 'incluir', contain: 'contener', hold3: 'sostener',
  use: 'usar', detect: 'detectar', sense: 'percibir', feel: 'sentir',
  change: 'cambiar', stop: 'detener', allow: 'permitir', force: 'forzar',
  require: 'requerir', hit: 'golpear', damage: 'infligir daño', kill: 'matar',
  run: 'correr', regain: 'recuperar', decide: 'decidir', specify: 'especificar',
  perform: 'realizar', occupy: 'ocupar', dismiss: 'descartar', follow: 'seguir',
  need: 'necesitar', learn: 'aprender', remove: 'quitar', alter: 'alterar',
  jump: 'saltar', shake: 'sacudir', extend: 'extender', conjure: 'conjurar',
  fit: 'caber', tell: 'decir', spring: 'brotar', rise: 'elevarse',
  block: 'bloquear', hear: 'oír', see: 'ver', know: 'saber', decide2: 'decidir',
};

// ------------------------------------------------------------------ reglas
const RULES = [
  // ============ 1. frases fijas ========================================
  [/\b(Melee or Ranged|Ranged|Melee) (Weapon|Spell) Attack:/g, (m, dist, kind) => {
    const map = {
      'Melee Weapon': 'Ataque con arma cuerpo a cuerpo',
      'Ranged Weapon': 'Ataque con arma a distancia',
      'Melee Spell': 'Ataque con hechizo cuerpo a cuerpo',
      'Ranged Spell': 'Ataque con hechizo a distancia',
      'Melee or Ranged Weapon': 'Ataque con arma cuerpo a cuerpo o a distancia',
      'Melee or Ranged Spell': 'Ataque con hechizo cuerpo a cuerpo o a distancia',
    };
    return map[`${dist} ${kind}`] ?? m;
  }],
  [/\bWeapon Attack:/g, 'Ataque con arma:'],
  [/\+\s?(\d+) to hit/g, '+$1 para acertar'],
  [/\breach (\d+) ft\.?/g, 'alcance $1 ft.'],
  [/(?<!alcance )\brange (\d+)\/(\d+) ft\.?/g, 'alcance $1/$2 ft.'],
  [/(?<!alcance )\b(\d+)\/(\d+) ft\./g, 'alcance $1/$2 ft.'],
  [/\bone target\b/g, 'un objetivo'],
  [/\bone creature\b/g, 'una criatura'],
  [/\bone prone creature\b/g, 'una criatura tumbada'],
  [/\bone willing creature\b/g, 'una criatura voluntaria'],
  [/\bHit:/g, 'Impacto:'],
  // "range 80 ft./320 ft." (variante con "ft." en cada lado) y restos sueltos
  [/\brange (\d+) ft\.?\s*\/\s*(\d+) ft\.?/g, 'alcance $1/$2 ft.'],
  [/\b(?:range|reach)\b/gi, 'alcance'],

  // --- armas de aliento ---
  [/\buses one of the following breath weapons\./g, 'usa una de las siguientes armas de aliento.'],
  [/\b(Fire|Acid|Cold|Lightning|Poison|Thunder|Sleep|Repulsion|Slowing|Weakening|Petrifying|Blinding|Frost|Steam|Mud|Cinder|Lightning) Breath\b/g,
    (m, kind) => {
      const map = { Fire: 'Aliento de Fuego', Acid: 'Aliento de Ácido', Cold: 'Aliento de Frío',
        Lightning: 'Aliento de Relámpago', Poison: 'Aliento de Veneno', Thunder: 'Aliento de Trueno',
        Sleep: 'Aliento de Sueño', Repulsion: 'Aliento de Repulsión', Slowing: 'Aliento Lentificador',
        Weakening: 'Aliento Debilitador', Petrifying: 'Aliento Petrificante',
        Blinding: 'Aliento Cegador', Frost: 'Aliento de Escarcha', Steam: 'Aliento de Vapor',
        Mud: 'Aliento de Barro', Cinder: 'Aliento de Ascuas' };
      return map[kind] ?? m;
    }],
  [/\bexhales (\w+) in a (\d+)-foot line that is (\d+) feet wide\b/g,
    (m, el, largo, ancho) => (ELEMENT_ES[el.toLowerCase()]
      ? `escupe ${ELEMENT_ES[el.toLowerCase()]} en una línea de ${largo} pies de largo y ${ancho} de ancho` : m)],
  [/\bexhales (\w+) in a (\d+)-foot cone\b/g,
    (m, el, n) => (ELEMENT_ES[el.toLowerCase()] ? `escupe ${ELEMENT_ES[el.toLowerCase()]} en un cono de ${n} pies` : m)],
  [/\bexhales an icy blast in a (\d+)-foot cone\b/g, 'escupe una ráfaga helada en un cono de $1 pies'],
  [/\bexhales poisonous gas in a (\d+)-foot cone\b/g, 'escupe gas venenoso en un cono de $1 pies'],
  [/\bEach creature in that (line|area)\b/g,
    (m, w) => (w === 'line' ? 'Cada criatura de esa línea' : 'Cada criatura de esa zona')],
  [/\btaking (\d+(?:\s*\([^)]*\))?) (\w+) damage on a failed save\b/g,
    (m, n, t) => (DAMAGE_ES[t.toLowerCase()] ? `recibiendo ${n} de daño ${DAMAGE_ES[t.toLowerCase()]} si falla la tirada` : m)],
  [/\bor half as much damage on a successful one\b/g, 'o la mitad de ese daño si la supera'],

  // --- multiataque ---
  [/\b([Tt]he )?(\w[\w-]*) makes (one|two|three|four) attacks?:/g,
    (m, the, who, num) => {
      const s = nounPhrase(who, the === 'The ');
      return s ? `${s} hace ${NUM_ES[num]} ataques:` : m;
    }],
  [/\bIt then makes (one|two|three|four) attacks?:/g, (m, num) => `Luego hace ${NUM_ES[num]} ataques:`],
  [/\bmakes (one|two|three|four) (melee |ranged )?(\w+) attacks?\b/g,
    (m, num, kind, weapon) => {
      const simple = { slam: 'golpes', bite: 'mordeduras', claw: 'garras', claws: 'garras',
        fist: 'puñetazos', fists: 'puñetazos', stinger: 'aguijonazos', gore: 'cornadas',
        trample: 'pisotones', touch: 'toques', sting: 'aguijonazos', unarmed: 'puñetazos' };
      if (simple[weapon]) return `hace ${NUM_ES[num]} ${simple[weapon]}`;
      const w = nounOnly(weapon);
      return w ? `hace ${NUM_ES[num]} ataques con ${w}` : m;
    }],
  [/\bone with its (\w+)/g, (m, p) => (PART_ES[p] ? `uno con ${PART_ES[p]}` : m)],
  [/\band one with its (\w+)/g, (m, p) => (PART_ES[p] ? `y otro con ${PART_ES[p]}` : m)],
  [/\b(two|three) with its (\w+)/g, (m, n, p) => (PART_ES[p] ? `${NUM_ES[n]} con ${PART_ES[p]}` : m)],

  // --- cláusulas fijas muy repetidas ---
  [/\bcan breathe air and water\b/gi, 'puede respirar aire y agua'],
  [/\bcan breathe only underwater\b/gi, 'puede respirar solo bajo el agua'],
  [/\bcannot breathe underwater\b/gi, 'no puede respirar bajo el agua'],
  [/\bfails a saving throw, it can choose to succeed instead\b/gi,
    'falla una tirada de salvación, puede elegir superarla en su lugar'],
  [/\bis immune to any spell or effect that would alter its form\b/gi,
    'es inmune a cualquier conjuro o efecto que altere su forma'],
  [/\bweapon attacks are magical\b/gi, 'los ataques con arma son mágicos'],
  [/\bdoesn't impede\b/gi, 'no impide'],
  [/\bat the end of each of its turns\b/gi, 'al final de cada uno de sus turnos'],
  [/\bat the start of each of its turns\b/gi, 'al inicio de cada uno de sus turnos'],
  [/\bat the beginning of each of its turns\b/gi, 'al inicio de cada uno de sus turnos'],
  [/\buntil the start of its next turn\b/gi, 'hasta el inicio de su próximo turno'],
  [/\buntil the end of its next turn\b/gi, 'hasta el final de su próximo turno'],
  [/\bon each of its turns\b/gi, 'en cada uno de sus turnos'],
  [/\bas an action\b/gi, 'como acción'],
  [/\bas a bonus action\b/gi, 'como acción adicional'],
  [/\bfor 1 minute\b/gi, 'durante 1 minuto'],
  [/\bfor \d+ minutes\b/gi, 'durante varios minutos'],
  [/\bfor \d+ hours\b/gi, 'durante varias horas'],
  [/\bno later than\b/gi, 'a más tardar'],
  [/\bas long as\b/gi, 'siempre que'],
  [/\bas soon as\b/gi, 'tan pronto como'],
  [/\bat least\b/gi, 'al menos'],
  [/\bat most\b/gi, 'como máximo'],
  [/\bof the following\b/gi, 'de los siguientes'],
  [/\bthe following\b/gi, 'los siguientes'],
  [/\bthe other\b/gi, 'el otro'],
  [/\bthe others\b/gi, 'los otros'],
  [/\bthe same\b/gi, 'el mismo'],
  [/\bthe rest\b/gi, 'el resto'],
  [/\btrue form\b/gi, 'verdadera forma'],
  [/\bmelee attack\b/gi, 'ataque cuerpo a cuerpo'],
  [/\branged attack\b/gi, 'ataque a distancia'],
  [/\bmelee weapon\b/gi, 'arma cuerpo a cuerpo'],


  // --- líneas de ataque ---
  // --- daño ---
  [/(\d+(?:\s*\([^)]*\))?)\s+(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder) damage/gi,
    (m, n, t) => `${n} de daño ${DAMAGE_ES[t.toLowerCase()] ?? t}`],
  [/(\d+(?:\s*\([^)]*\))?)\s+damage/g, '$1 de daño'],
  [/\bplus (\d+(?:\s*\([^)]*\))?)/g, 'más $1'],
  [/\bpoints of damage\b/g, 'puntos de daño'],
  [/\bhit points\b/g, 'puntos de vida'],
  [/\bhit point\b/g, 'punto de vida'],

  // --- tiradas de salvación ---
  [/\bmust succeed on a DC (\d+) (\w+) saving throw\b/g,
    (m, dc, ab) => (ABILITY_ES[ab.toLowerCase()] ? `debe superar una tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]} con CD ${dc}` : m)],
  [/\bmust make a DC (\d+) (\w+) saving throw\b/g,
    (m, dc, ab) => (ABILITY_ES[ab.toLowerCase()] ? `debe superar una tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]} con CD ${dc}` : m)],
  [/\bcan make a DC (\d+) (\w+) saving throw\b/g,
    (m, dc, ab) => (ABILITY_ES[ab.toLowerCase()] ? `puede hacer una tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]} con CD ${dc}` : m)],
  [/\bmakes? a DC (\d+) (\w+) saving throw\b/g,
    (m, dc, ab) => (ABILITY_ES[ab.toLowerCase()] ? `hace una tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]} con CD ${dc}` : m)],
  [/\bDC (\d+) (\w+) saving throws?\b/g,
    (m, dc, ab) => (ABILITY_ES[ab.toLowerCase()] ? `tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]} con CD ${dc}` : m)],
  [/\b(\w+) saving throws\b/g,
    (m, ab) => (ABILITY_ES[ab.toLowerCase()] ? `tiradas de salvación de ${ABILITY_ES[ab.toLowerCase()]}` : m)],
  [/\b(\w+) saving throw\b/g,
    (m, ab) => (ABILITY_ES[ab.toLowerCase()] ? `tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]}` : m)],
  [/\bsaving throws\b/g, 'tiradas de salvación'],
  [/\bsaving throw\b/g, 'tirada de salvación'],
  [/\b(?:spell )?save DC (\d+)\b/gi, 'CD de conjuro $1'],
  [/\bsave CD (\d+)\b/gi, 'CD de conjuro $1'],
  [/\bDC (\d+)\b/g, 'CD $1'],
  [/\bfailed save[s]?\b/gi, 'tirada fallida'],
  [/\bsuccessful save[s]?\b/gi, 'tirada superada'],
  [/\bin a failed save\b/gi, 'en una tirada fallida'],
  [/\bmust save\b/gi, 'debe superar la tirada'],
  [/\bsaves?\b/gi, 'tirada de salvación'],
  [/\bon a failed save\b/g, 'si falla la tirada'],
  [/\bon a successful (?:save|one)\b/g, 'si la supera'],
  [/\bcan repeat the saving throw\b/g, 'puede repetir la tirada'],
  [/\brepeat the saving throw\b/g, 'repetir la tirada'],
  [/\btakes half (?:of the )?damage\b/g, 'recibe la mitad del daño'],
  [/\bhalf as much damage\b/g, 'la mitad de ese daño'],

  // --- ventaja, desventaja, comprobaciones ---
  [/\bhas advantage on\b/g, 'tiene ventaja en'],
  [/\bhas disadvantage on\b/g, 'tiene desventaja en'],
  [/\bhave advantage on\b/g, 'tienen ventaja en'],
  [/\bwith advantage\b/g, 'con ventaja'],
  [/\bwith disadvantage\b/g, 'con desventaja'],
  [/\b(\w+) \((\w+)\) checks\b/g, (m, ab, sk) => {
    const A = ABILITY_ES[ab.toLowerCase()], S = SKILL_ES[sk.toLowerCase()];
    return A && S ? `comprobaciones de ${A} (${S})` : m;
  }],
  [/\bability checks\b/g, 'comprobaciones de característica'],
  [/\battack rolls\b/g, 'tiradas de ataque'],
  [/\battack roll\b/g, 'tirada de ataque'],

  // --- pronombre "it" en posiciones fijas ---
  [/\bit can (\w+)\b/gi, (m, v) => (VERB_INF[v.toLowerCase()] ? `puede ${VERB_INF[v.toLowerCase()]}` : m)],
  [/\bit can\b/gi, 'puede'], [/\bit cannot\b/gi, 'no puede'], [/\bit must\b/gi, 'debe'],
  [/\bit is\b/gi, 'es'], [/\bit has\b/gi, 'tiene'], [/\bit dies\b/gi, 'muere'],
  [/\bit reverts\b/gi, 'vuelve'], [/\bit makes\b/gi, 'hace'], [/\bit takes\b/gi, 'recibe'],
  [/\bit will\b/gi, ''], [/\bit does\b/gi, ''], [/\bit has\b/gi, 'tiene'],
  [/\bit\b(?= (?:reverts|dies|is|can|must|has|makes|takes))/gi, ''],

  [/\b(\d+)-foot\b/g, '$1 pies'],
  // "a frightened creature" / "the poisoned target" — sustantivo con adjetivo
  [/\b([Tt]he|[Aa]n?|[Ee]ach|[Aa]nother) (frightened|charmed|poisoned|restrained|blinded|deafened|exhausted|grappled|incapacitated|paralyzed|petrified|stunned|unconscious|prone|invisible|willing|hostile|living|dead|friendly|diseased|wounded|anchored) (creature|creatures|target|targets|object|objects|plant|plants|ally|allies|enemy|enemies|beast|beasts|humanoid|humanoids|giant|giants|dragon|dragons|person|people|item|items|weapon|weapons|spell|spells|undead|fiend|fiends|creature|golem|golems|elemental|elementals)\b/g,
   (m, det, adj, nw) => {
     const adjEs = CONDITION_ES[adj] ?? ADJ_EXTRA[adj];
     const esN = noun(nw);
     if (!adjEs || !esN) return m;
     const plural = /s$/.test(nw.toLowerCase()) && !/(ss|us|is)$/.test(nw.toLowerCase());
     const nForm = plural ? pluralOf(esN) : esN;
     const fem = articleOf(esN) === 'la';
     const adjFinal = fem && adjEs.endsWith('o') ? adjEs.slice(0, -1) + 'a' : adjEs;
     const d = det.toLowerCase();
     const cap = det[0] === det[0].toUpperCase();
     let phrase;
     if (d === 'the') phrase = `${articleOf(esN, cap)} ${nForm}`;
     else if (d === 'a' || d === 'an') phrase = `${fem ? 'una' : 'un'} ${nForm}`;
     else if (d === 'each') phrase = `cada ${nForm}`;
     else phrase = `${fem ? 'otra' : 'otro'} ${nForm}`;
     return `${phrase} ${adjFinal}`;
   }],

  // ============ 2. posesivos y determinantes ===========================
  [/\b([Tt]he|[Aa]n?) (\w[\w-]*)'s (\w+)\b/g, (m, det, n1, n2) => {
    const A = nounPhrase(n1, det[0] === det[0].toUpperCase());
    const B = noun(n2);
    if (!A || !B) return m;
    const [aArt, ...rest] = A.split(' ');
    const de = aArt.toLowerCase() === 'el' ? 'del' : `de ${aArt.toLowerCase()}`;
    return `${articleOf(B)} ${B} ${de} ${rest.join(' ')}`;
  }],
  [/\bits (\w+)\b/g, (m, p) => (PART_ES[p] ? PART_ES[p] : (noun(p) ? `su ${noun(p)}` : m))],
  [/\bits own\b/gi, 'el suyo'],

  // sustantivo con cualquier determinante: the/a/an/each/any/another/some/all/no
  [/\b([Tt]he|[Aa]n?|[Ee]ach|[Aa]nother|[Aa]ny|[Ss]ome|[Aa]ll|[Nn]o|[Ee]very) (\w[\w-]*)\b/g,
    (m, det, w) => {
      const es = noun(w);
      if (!es) return m;
      const d = det.toLowerCase();
      const isPlural = /s$/.test(w.toLowerCase()) && !/(ss|us|is)$/.test(w.toLowerCase());
      const capitalized = det[0] === det[0].toUpperCase() && det[0] !== det[0].toLowerCase();
      let phrase;
      if (d === 'the') phrase = `${articleOf(es, capitalized)} ${es}`;
      else if (d === 'a' || d === 'an') phrase = `${articleOf(es) === 'la' ? 'una' : 'un'} ${es}`;
      else if (d === 'each' || d === 'every') phrase = `cada ${es}`;
      else if (d === 'another') phrase = `${articleOf(es) === 'la' ? 'otra' : 'otro'} ${es}`;
      else if (d === 'any') phrase = `${articleOf(es) === 'la' ? 'ninguna' : 'ningún'} ${es}`;
      else if (d === 'no') phrase = `${articleOf(es) === 'la' ? 'ninguna' : 'ningún'} ${es}`;
      else if (d === 'some') phrase = `${isPlural ? pluralOf(es) : es}`;
      else if (d === 'all') phrase = `todos los ${pluralOf(es)}`;
      return capitalized ? cap(phrase) : phrase;
    }],

  // ============ 3. números, infinitivos y sustantivos sueltos ==========
  [/\bone of\b/gi, 'uno de'],
  [/\bone\b/gi, 'uno'], [/\btwo\b/gi, 'dos'], [/\bthree\b/gi, 'tres'],
  [/\bfour\b/gi, 'cuatro'], [/\bfive\b/gi, 'cinco'],
  [/\bto (be)\b/gi, 'ser'], [/\bwill be\b/gi, 'será'], [/\bcan be\b/gi, 'puede ser'],
  [/\bmust be\b/gi, 'debe ser'], [/\bwould be\b/gi, 'sería'],
  [/\b(can|must|may|could) (\w+)\b/gi, (m, mod, v) => {
    const M = { can: 'puede', must: 'debe', may: 'puede', could: 'podría' }[mod.toLowerCase()];
    const inf = VERB_INF[v.toLowerCase()];
    return inf && M ? `${M} ${inf}` : m;
  }],
  [/\bto (\w+)\b/g, (m, v) => VERB_INF[v] ?? m],
  [/\bwill not\b/gi, 'no'], [/\bwill have\b/gi, 'tendrá'], [/\bwill\b/gi, ''],
  [/\bwould have\b/gi, 'tendría'], [/\bwould\b/gi, ''],

  // pronombre "it" tras preposición y verbos con complemento (antes del fallback)
  [/\bof it\b/gi, 'de él'], [/\bin it\b/gi, 'en él'], [/\bfrom it\b/gi, 'de él'],
  [/\bto it\b/gi, 'a él'], [/\bon it\b/gi, 'sobre él'], [/\bwith it\b/gi, 'con él'],
  [/\bitself\b/gi, 'sí mismo'],
  [/\btargets\b/gi, W('apunta a')], [/\btargeting\b/gi, W('apuntando a')],
  // --- bloque de respaldo: palabras frecuentes que no encajan en las frases
  //     fijas de arriba (si algo escapa, la compuerta devuelve el original) ---
  // bloque de lanzamiento de conjuros (muy repetido en rasgos)
  [/\bThis creature is a (\d+)(?:st|nd|rd|th)-level spellcaster\b/gi,
    (m, n) => `Esta criatura es un lanzador de conjuros de nivel ${n}`],
  [/\bIts spellcasting ability is (\w+) \(spell save DC (\d+), \+(\d+) to hit with spell attacks?\)\b/gi,
    (m, ab, dc, hit) => (ABILITY_ES[ab.toLowerCase()]
      ? `Su característica de lanzamiento es ${ABILITY_ES[ab.toLowerCase()]} (CD de conjuro ${dc}, +${hit} para acertar con ataques de conjuro)` : m)],
  [/\bIts spellcasting ability is (\w+)\b/gi,
    (m, ab) => (ABILITY_ES[ab.toLowerCase()] ? `Su característica de lanzamiento es ${ABILITY_ES[ab.toLowerCase()]}` : m)],
  [/\bspell save DC (\d+)\b/gi, 'CD de conjuro $1'],
  [/\band it has the following spells prepared\b/gi, 'y tiene los siguientes conjuros preparados'],
  [/\bit has the following spells prepared\b/gi, 'tiene los siguientes conjuros preparados'],
  [/\bhas the following spells prepared\b/gi, 'tiene los siguientes conjuros preparados'],
  [/\bspellcasting ability\b/gi, 'característica de lanzamiento'],
  [/\bspellcaster\b/gi, 'lanzador de conjuros'],
  [/\bspellcasting\b/gi, 'lanzamiento de conjuros'],
  [/\bspell attacks?\b/gi, 'ataques de conjuro'],
  [/\binnately\b/gi, 'innatamente'], [/\binnate\b/gi, 'innato'],
  [/\bability\b/gi, 'característica'], [/\babilities\b/gi, 'características'],
  [/\bcomponents\b/gi, 'componentes'], [/\bprepared\b/gi, 'preparados'],
  [/\brely on\b/gi, 'dependen de'], [/\brelying on\b/gi, 'dependiendo de'],
  [/\bhits\b/gi, 'impacta'], [/\bextra damage\b/gi, 'daño adicional'],
  [/\bextra\b/gi, 'adicional'], [/\bincapacitated\b/gi, 'incapacitado'],
  [/\btoward\b/gi, 'hacia'], [/\blevel\b/gi, 'nivel'], [/\blevels\b/gi, 'niveles'],
  [/\bsmell\b/gi, 'olfato'], [/\bsight\b/gi, 'vista'], [/\bhearing\b/gi, 'oído'],
  [/\bstraight down\b/gi, 'recto hacia abajo'], [/\bstraight\b/gi, 'recto'],
  [/\brequiring\b/gi, 'requiriendo'], [/\bneeding\b/gi, 'necesitando'],
  [/\bspellcaster\b/gi, 'lanzador de conjuros'],
  [/\ballies\b/gi, 'aliados'], [/\bsunlight\b/gi, 'luz solar'],
  [/\bbright light\b/gi, 'luz brillante'], [/\blight\b/gi, 'luz'],
  [/\bdetect\b/gi, 'detectar'], [/\bregains\b/gi, 'recupera'],
  [/\bindistinguishable\b/gi, 'indistinguible'], [/\bmotionless\b/gi, 'inmóvil'],
  [/\bpolymorph\b/gi, 'polimorfar'], [/\bsurfaces\b/gi, 'superficies'],
  [/\bincluding\b/gi, 'incluyendo'], [/\bas well as\b/gi, 'así como'],
  [/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) save\b/gi,
    (m, ab) => (ABILITY_ES[ab.toLowerCase()] ? `tirada de salvación de ${ABILITY_ES[ab.toLowerCase()]}` : m)],
  [/\bsave DC (\d+)\b/gi, 'CD de conjuro $1'], [/\bsaves\b/gi, 'tiradas'],
  [/\b(\d+) (\d+)(?:st|nd|rd|th)-level spell slots?\b/gi,
    (m, n, lvl) => `${n} ranuras de conjuro de nivel ${lvl}`],
  [/\bslots\b/gi, 'ranuras'], [/\bslot\b/gi, 'ranura'],
  [/\bvice versa\b/gi, 'y viceversa'], [/\benough\b/gi, 'suficiente'],
  [/\bdarkness\b/gi, 'oscuridad'], [/\bradius\b/gi, 'radio'],
  [/\brunning\b/gi, 'corriendo'], [/\bdestroyed\b/gi, 'destruido'],
  [/\bplane\b/gi, 'plano'], [/\bdifficult\b/gi, 'difícil'],
  [/\bceilings\b/gi, 'techos'], [/\bceiling\b/gi, 'techo'],
  [/\belemental\b/gi, 'elemental'], [/\bdispel\b/gi, 'disipar'],
  [/\bshield\b/gi, 'escudo'], [/\btrait\b/gi, 'rasgo'],
  [/\btouches\b/gi, 'toca'], [/\bcleric\b/gi, 'clérigo'],
  [/\bwizard\b/gi, 'mago'], [/\binvisibility\b/gi, 'invisibilidad'],
  [/\bobjects\b/gi, 'objetos'], [/\bobject\b/gi, 'objeto'],
  [/\btransformed\b/gi, 'transformado'], [/\bback\b/gi, 'atrás'],
  [/\bon a successful one\b/gi, 'si la supera'],
  [/\bon a success\b/gi, 'si la supera'],
  [/\bon a failure\b/gi, 'si falla'],
  [/\bending the effect on itself\b/gi, 'terminando el efecto sobre sí mismo'],
  [/\bending\b/gi, 'terminando'],
  [/\bis immune to\b/gi, 'es inmune a'], [/\bimmune to\b/gi, 'inmune a'],
  [/\bisn't affected by\b/gi, 'no se ve afectado por'],
  [/\bis affected by\b/gi, 'se ve afectado por'],
  [/\bisn't affected\b/gi, 'no se ve afectado'],
  [/\b(?:is|becomes?|remains?) (blinded|charmed|deafened|exhausted|frightened|grappled|incapacitated|invisible|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious)\b/gi,
    (m, c) => `está ${CONDITION_ES[c.toLowerCase()] ?? c}`],
  [/\b(?:be|become) (blinded|charmed|deafened|exhausted|frightened|grappled|incapacitated|invisible|paralyzed|petrified|poisoned|prone|restrained|stunned|unconscious)\b/gi,
    (m, c) => `quedar ${CONDITION_ES[c.toLowerCase()] ?? c}`],
  [/\bif used with two hands\b/gi, 'si se usa con dos manos'],
  [/\bif used with one hand\b/gi, 'si se usa con una mano'],
  [/\bis used with\b/gi, 'se usa con'], [/\bused with\b/gi, 'usado con'],
  [/\bwearing or carrying\b/gi, 'llevando o transportando'],
  [/\bwearing\b/gi, 'llevando'], [/\bcarrying\b/gi, 'transportando'],
  [/\bin melee\b/gi, 'en cuerpo a cuerpo'],
  [/\bexhales\b/gi, 'escupe'], [/\bcone\b/gi, 'cono'],
  [/\bcreatures\b/gi, 'criaturas'], [/\bcreature\b/gi, 'criatura'],
  [/\battacks\b/gi, 'ataques'], [/\battack\b/gi, 'ataque'],
  [/\bdamages\b/gi, 'daños'], [/\bdamage\b/gi, 'daño'],
  [/\bhours\b/gi, 'horas'], [/\bhour\b/gi, 'hora'],
  [/\bagainst\b/gi, 'contra'], [/\bsmaller\b/gi, 'más pequeño'],
  [/\blarger\b/gi, 'más grande'], [/\bgreater\b/gi, 'mayor'],
  [/\bchoice\b/gi, 'elección'], [/\bescape\b/gi, 'escapar'],
  [/\bhands\b/gi, 'manos'], [/\bhand\b/gi, 'mano'],
  [/\bmagically\b/gi, 'mágicamente'], [/\bsuccessfully\b/gi, 'con éxito'],
  [/\bsuccessful\b/gi, 'exitoso'], [/\bsuccess\b/gi, 'éxito'],
  [/\bequipment\b/gi, 'equipo'], [/\bupside down\b/gi, 'del revés'],
  [/\bdifficult terrain\b/gi, 'terreno difícil'], [/\bterrain\b/gi, 'terreno'],
  [/\bunderground\b/gi, 'bajo tierra'], [/\bunderwater\b/gi, 'bajo el agua'],
  [/\bunoccupied space\b/gi, 'espacio desocupado'],
  [/\bknocked prone\b/gi, 'derribado al suelo'], [/\bprone\b/gi, 'tumbado'],
  [/\b(?:escape|escaping) (?:from )?a grapple\b/gi, 'escapar de un agarre'],
  [/\bgrappled\b/gi, 'agarrado'], [/\bgrapple\b/gi, 'agarre'],
  [/\bback into its true form\b/gi, 'a su verdadera forma'],
  [/\bstatistics\b/gi, 'estadísticas'], [/\bexcept\b/gi, 'excepto'],
  [/\bare aware of\b/gi, 'son conscientes de'], [/\bis aware of\b/gi, 'es consciente de'],
  [/\baware\b/gi, 'consciente'],
  [/\blast(?:s|ed)?\b/gi, 'dura'], [/\breduces?\b/gi, 'reduce'],
  [/\btargets\b/gi, 'apunta a'], [/\btarget\b/gi, 'objetivo'],
  [/\bbites\b/gi, 'mordeduras'], [/\bbite\b/gi, 'mordedura'],
  [/\bpoison\b/gi, 'veneno'], [/\bmagical\b/gi, 'mágico'], [/\bmagic\b/gi, 'magia'],
  [/\bmovement\b/gi, 'movimiento'], [/\bon a save\b/gi, 'en la tirada'],
  [/\bsaves\b/gi, 'tiradas'], [/\blong rest\b/gi, 'descanso largo'],
  [/\bshort rest\b/gi, 'descanso corto'],
  [/\bactions\b/gi, 'acciones'],  [/\bwater\b/gi, 'agua'], [/\bfire\b/gi, 'fuego'],
  [/\baction\b/gi, 'acción'],
  [/\beffects\b/gi, 'efectos'], [/\beffect\b/gi, 'efecto'],
  [/\bspells\b/gi, 'conjuros'], [/\bspell\b/gi, 'conjuro'],
  [/\bturns\b/gi, 'turnos'], [/\bturn\b/gi, 'turno'],
  [/\bspaces\b/gi, 'espacios'], [/\bspace\b/gi, 'espacio'],
  [/\bforms\b/gi, 'formas'], [/\bform\b/gi, 'forma'],
  [/\bmelee\b/gi, 'cuerpo a cuerpo'],

  [/\bcan't\b/gi, W('no puede')], [/\bcannot\b/gi, W('no puede')],
  [/\bdoesn't\b/gi, W('no')], [/\bdon't\b/gi, W('no')],
  [/\bisn't\b/gi, W('no es')], [/\bwon't\b/gi, W('no')],
  [/\bcan\b/gi, W('puede')], [/\bcould\b/gi, W('podría')],
  [/\bmust\b/gi, W('debe')], [/\bmay\b/gi, W('puede')],
  [/\bhas\b/gi, W('tiene')], [/\bhave\b/gi, W('tienen')],
  [/\bhad\b/gi, W('tenía')], [/\bis\b/gi, W('es')], [/\bare\b/gi, W('son')],
  [/\bwas\b/gi, W('era')], [/\bwere\b/gi, W('eran')],
  [/\bmakes\b/gi, W('hace')], [/\bmake\b/gi, W('hace')], [/\bmade\b/gi, W('hecho')],
  [/\btakes\b/gi, W('recibe')], [/\btake\b/gi, W('recibe')],
  [/\bdeals\b/gi, W('inflige')], [/\bdealing\b/gi, W('infligiendo')],
  [/\bgains?\b/gi, W('obtiene')], [/\bbecomes?\b/gi, W('queda')],
  [/\bgets?\b/gi, W('obtiene')], [/\buses?\b/gi, W('usa')],
  [/\bsees?\b/gi, W('ve')], [/\bknows?\b/gi, W('sabe')],
  [/\bmoves?\b/gi, W('se mueve')], [/\benters?\b/gi, W('entra')],
  [/\bleaves?\b/gi, W('deja')], [/\bstarts?\b/gi, W('comienza')],
  [/\bends?\b/gi, W('termina')], [/\bremains?\b/gi, W('permanece')],
  [/\bappears?\b/gi, W('aparece')], [/\bdies?\b/gi, W('muere')],
  [/\blives?\b/gi, W('vive')],
  [/\bbegins?\b/gi, W('comienza')], [/\brepeats?\b/gi, W('repite')],
  [/\breduces?\b/gi, W('reduce')], [/\bincreases?\b/gi, W('aumenta')],
  [/\bchooses?\b/gi, W('elige')], [/\bchosen\b/gi, W('elegido')],
  [/\bspends?\b/gi, W('gasta')], [/\bfails?\b/gi, W('falla')],
  [/\bsucceeds?\b/gi, W('supera')], [/\breverts?\b/gi, W('vuelve')],
  [/\breverted\b/gi, W('vuelto')], [/\bcasts?\b/gi, W('lanza')],
  [/\bflying\b/gi, W('volando')], [/\bflies\b/gi, W('vuela')],
  [/\bbeing\b/gi, W('siendo')], [/\bbeen\b/gi, W('')],
  [/\bshe\b/gi, W('ella')], [/\bhe\b/gi, W('él')], [/\bthey\b/gi, W('ellos')],
  [/\bthem\b/gi, W('los')], [/\bher\b/gi, W('su')], [/\bhis\b/gi, W('su')],
  [/\btheir\b/gi, W('su')], [/\bhers\b/gi, W('suyo')],
  [/\bcheck\b/gi, W('comprobación')], [/\bchecks\b/gi, W('comprobaciones')],
  [/\brolls?\b/gi, W('tirada')], [/\badvantage\b/gi, W('ventaja')],
  [/\bdisadvantage\b/gi, W('desventaja')],
  [/\bfoot\b/gi, W('pies')], [/\bfeet\b/gi, W('pies')],
  [/\bthere\b/gi, W('allí')], [/\bhere\b/gi, W('aquí')],
  [/\bsuch\b/gi, W('tal')], [/\bnothing\b/gi, W('nada')],
  [/\bsomething\b/gi, W('algo')], [/\beverything\b/gi, W('todo')],
  [/\bbenefit\b/gi, W('beneficio')], [/\bbenefits\b/gi, W('beneficios')],
  [/\bpower\b/gi, W('poder')], [/\bpowers\b/gi, W('poderes')],
  [/\bpoint\b/gi, W('punto')], [/\bpoints\b/gi, W('puntos')],
  [/\bwhat\b/gi, W('qué')], [/\bwhen\b/gi, W('cuando')],
  [/\bwhile\b/gi, W('mientras')], [/\buntil\b/gi, W('hasta')],
  [/\bunless\b/gi, W('a menos que')], [/\bbecause\b/gi, W('porque')],
  [/\bwithout\b/gi, W('sin')], [/\bwithin\b/gi, W('dentro de')],
  [/\bafter\b/gi, W('después de')], [/\bbefore\b/gi, W('antes de')],
  [/\bbetween\b/gi, W('entre')], [/\bthrough\b/gi, W('a través de')],
  [/\bover\b/gi, W('sobre')], [/\bunder\b/gi, W('bajo')],
  [/\bthan\b/gi, W('que')], [/\bthen\b/gi, W('luego')],
  [/\bthat\b/gi, W('que')], [/\bwhich\b/gi, W('que')], [/\bwho\b/gi, W('que')],
  [/\bwhose\b/gi, W('de quien')], [/\bwhom\b/gi, W('a quien')],
  [/\bwhere\b/gi, W('donde')], [/\bhow\b/gi, W('cómo')],
  [/\bif\b/gi, W('si')], [/\bunless\b/gi, W('a menos que')],
  [/\band\b/gi, W('y')], [/\bor\b/gi, W('o')], [/\bbut\b/gi, W('pero')],
  [/\bwith\b/gi, W('con')], [/\bfrom\b/gi, W('de')], [/\bof\b/gi, W('de')],
  [/\binto\b/gi, W('en')], [/\bon\b/gi, W('en')], [/\bin\b/gi, W('en')],
  [/\bat\b/gi, W('en')], [/\bby\b/gi, W('por')], [/\bfor\b/gi, W('durante')],
  [/\bto\b/gi, W('a')],
  [/\beach\b/gi, W('cada')], [/\bevery\b/gi, W('cada')],
  [/\bany\b/gi, W('cualquier')], [/\ball\b/gi, W('todo')],
  [/\bboth\b/gi, W('ambos')], [/\bother\b/gi, W('otro')],
  [/\bothers\b/gi, W('otros')], [/\bsome\b/gi, W('alguno')],
  [/\bmore\b/gi, W('más')], [/\bmost\b/gi, W('la mayoría de')],
  [/\bonly\b/gi, W('solo')], [/\balso\b/gi, W('también')],
  [/\bnot\b/gi, W('no')], [/\bdoes\b/gi, W('')], [/\bdo\b/gi, W('')],
  [/\bdid\b/gi, W('')], [/\bthe\b/gi, W('el')],
  [/\bits\b/gi, W('su')], [/\bit\b/gi, W('lo')],
  [/\bthis\b/gi, W('este')], [/\bthese\b/gi, W('estos')],
  [/\bthose\b/gi, W('esos')], [/\bnew\b/gi, W('nuevo')],
  [/\bfirst\b/gi, W('primer')], [/\bnext\b/gi, W('siguiente')],
  [/\blast\b/gi, W('último')], [/\bfull\b/gi, W('total')],
  [/\bhalf\b/gi, W('mitad')], [/\bbe\b/gi, W('ser')],
  [/\bwill\b/gi, W('')], [/\bwould\b/gi, W('')],

  // ============ 4. vocabulario de respaldo ============================
  // Palabras que seguían bloqueando la compuerta en fichas del SRD. Se aplican
  // DESPUÉS de las frases fijas para no estropear éstas.
  // --- frases ---
  [/\bno longer\b/gi, 'ya no'],
  [/\bas part of\b/gi, 'como parte de'],
  [/\bin addition to\b/gi, 'además de'],
  [/\bsuch as\b/gi, 'como por ejemplo'],
  [/\bfor example\b/gi, 'por ejemplo'],
  [/\babout (\d+)\b/gi, 'aproximadamente $1'],
  [/\beach other\b/gi, 'el uno al otro'],
  [/\bat the end of\b/gi, 'al final de'],
  [/\bat the start of\b/gi, 'al inicio de'],
  [/\bat the beginning of\b/gi, 'al inicio de'],
  [/\bper (turn|round|day|minute|hour)\b/gi,
    (m, u) => ({ turn: 'por turno', round: 'por asalto', day: 'por día', minute: 'por minuto', hour: 'por hora' })[u.toLowerCase()] ?? m],
  [/\bprovided that\b/gi, 'siempre que'],
  [/\bat any time\b/gi, 'en cualquier momento'],
  [/\bnot more than\b/gi, 'no más de'],
  [/\bup to\b/gi, 'hasta'],
  [/\bas much as\b/gi, 'tanto como'],
  [/\bas follows\b/gi, 'como sigue'],
  [/\bthe same as\b/gi, 'igual que'],
  [/\bin front of\b/gi, 'delante de'],
  [/\bbecause of\b/gi, 'debido a'],
  [/\binstead of\b/gi, 'en lugar de'],
  [/\botherwise\b/gi, 'de lo contrario'],
  [/\bwhether or not\b/gi, 'tanto si como si no'],
  [/\beither\b/gi, 'ya sea'],
  [/\bneither\b/gi, 'ninguno de los dos'],
  [/\bagain\b/gi, 'de nuevo'],
  [/\balready\b/gi, 'ya'],
  [/\bautomatically\b/gi, 'automáticamente'],
  [/\binstantly\b/gi, 'al instante'],
  [/\bimmediately\b/gi, 'inmediatamente'],
  [/\bstill\b/gi, 'aún'],
  [/\beven though\b/gi, 'aunque'],
  [/\bthough\b/gi, 'aunque'],
  [/\bwhenever\b/gi, 'siempre que'],
  [/\bhowever\b/gi, 'sin embargo'],
  [/\baround\b/gi, 'alrededor'],
  [/\bacross\b/gi, 'a través de'],
  [/\balong\b/gi, 'a lo largo de'],
  [/\binside\b/gi, 'dentro de'],
  [/\boutside\b/gi, 'fuera de'],
  [/\baway\b/gi, 'fuera'],
  [/\bduring\b/gi, 'durante'],
  [/\bsomeone\b/gi, 'alguien'],
  [/\banything\b/gi, 'cualquier cosa'],
  [/\bonce\b/gi, 'una vez'],
  [/\btwice\b/gi, 'dos veces'],
  // --- adjetivos de estado (después de las frases "está X") ---
  [/\bunconscious\b/gi, 'inconsciente'],
  [/\bparalyzed\b/gi, 'paralizado'],
  [/\bpetrified\b/gi, 'petrificado'],
  [/\bstunned\b/gi, 'aturdido'],
  [/\bgrappled\b/gi, 'agarrado'],
  [/\bgrappling\b/gi, 'agarre'],
  [/\bgrapple\b/gi, 'agarre'],
  [/\bincapacitated\b/gi, 'incapacitado'],
  [/\brestrained\b/gi, 'restringido'],
  [/\bexhausted\b/gi, 'agotado'],
  [/\bdeafened\b/gi, 'sordo'],
  [/\bblinded\b/gi, 'ciego'],
  [/\bfrightened\b/gi, 'asustado'],
  [/\bcharmed\b/gi, 'encantado'],
  [/\bpoisoned\b/gi, 'envenenado'],
  [/\bdiseased\b/gi, 'enfermo'],
  [/\bwilling\b/gi, 'voluntario'],
  [/\bhostile\b/gi, 'hostil'],
  [/\bfriendly\b/gi, 'amistoso'],
  [/\bdead\b/gi, 'muerto'],
  [/\bwounded\b/gi, 'herido'],
  [/\bnonmagical\b/gi, 'no mágico'],
  [/\bnon-magical\b/gi, 'no mágico'],
  [/\bundead\b/gi, 'no-muerto'],
  [/\bhumanoid\b/gi, 'humanoide'],
  [/\bdarkvision\b/gi, 'visión en la oscuridad'],
  [/\bflammable\b/gi, 'inflamable'],
  [/\bharmful\b/gi, 'dañino'],
  [/\bgood\b/gi, 'bueno'],
  [/\bevil\b/gi, 'malvado'],
  // --- sustantivos sueltos ---
  [/\bcorpses\b/gi, 'cadáveres'],
  [/\bcorpse\b/gi, 'cadáver'],
  [/\bcurse\b/gi, 'maldición'],
  [/\bdisease\b/gi, 'enfermedad'],
  [/\bcondition\b/gi, 'condición'],
  [/\bconditions\b/gi, 'condiciones'],
  [/\blanguage\b/gi, 'idioma'],
  [/\blanguages\b/gi, 'idiomas'],
  [/\bitem\b/gi, 'objeto'],
  [/\bitems\b/gi, 'objetos'],
  [/\barmor\b/gi, 'armadura'],
  [/\bbolt\b/gi, 'descarga'],
  [/\bsound\b/gi, 'sonido'],
  [/\bcorner\b/gi, 'esquina'],
  [/\bcorners\b/gi, 'esquinas'],
  [/\bdemon\b/gi, 'demonio'],
  [/\bdemons\b/gi, 'demonios'],
  [/\blair\b/gi, 'guarida'],
  [/\bcapabilities\b/gi, 'capacidades'],
  [/\bcapability\b/gi, 'capacidad'],
  [/\bfeatures\b/gi, 'rasgos'],
  [/\bfeature\b/gi, 'rasgo'],
  [/\blegendary\b/gi, 'legendario'],
  [/\bchallenge rating\b/gi, 'valoración de desafío'],
  [/\bchallenge\b/gi, 'desafío'],
  [/\brating\b/gi, 'valoración'],
  [/\bscores\b/gi, 'tiradas'],
  [/\bscore\b/gi, 'tirada'],
  [/\bmodifier\b/gi, 'modificador'],
  [/\bcompanions\b/gi, 'compañeros'],
  [/\bcompanion\b/gi, 'compañero'],
  [/\brestoration\b/gi, 'restauración'],
  [/\brestored\b/gi, 'restaurado'],
  [/\bexample\b/gi, 'ejemplo'],
  [/\baddition\b/gi, 'adición'],
  [/\badditional\b/gi, 'adicional'],
  [/\bexistence\b/gi, 'existencia'],
  [/\blocation\b/gi, 'lugar'],
  [/\bdirection\b/gi, 'dirección'],
  [/\benergy\b/gi, 'energía'],
  [/\bbody\b/gi, 'cuerpo'],
  [/\bcube\b/gi, 'cubo'],
  [/\bsphere\b/gi, 'esfera'],
  [/\bline\b/gi, 'línea'],
  [/\blines\b/gi, 'líneas'],
  [/\bstone\b/gi, 'piedra'],
  [/\bcloud\b/gi, 'nube'],
  [/\bwind\b/gi, 'viento'],
  [/\bflame\b/gi, 'llama'],
  [/\bflames\b/gi, 'llamas'],
  [/\bwall\b/gi, 'muro'],
  [/\bwalls\b/gi, 'muros'],
  [/\bcover\b/gi, 'cobertura'],
  [/\bclass\b/gi, 'clase'],
  [/\btime\b/gi, 'tiempo'],
  [/\btimes\b/gi, 'veces'],
  [/\bround\b/gi, 'asalto'],
  [/\brounds\b/gi, 'asaltos'],
  [/\bdays\b/gi, 'días'],
  [/\bminutes\b/gi, 'minutos'],
  [/\binch\b/gi, 'pulgada'],
  [/\binches\b/gi, 'pulgadas'],
  [/\bnumber\b/gi, 'número'],
  [/\bplace\b/gi, 'lugar'],
  [/\bplaces\b/gi, 'lugares'],
  [/\bsurface\b/gi, 'superficie'],
  [/\bsurfaces\b/gi, 'superficies'],
  [/\bperson\b/gi, 'persona'],
  [/\bpeople\b/gi, 'gente'],
  [/\bmeans\b/gi, 'medio'],
  [/\bcurrent\b/gi, 'actual'],
  [/\billusion\b/gi, 'ilusión'],
  [/\billusions\b/gi, 'ilusiones'],
  [/\bresistance\b/gi, 'resistencia'],
  [/\bduration\b/gi, 'duración'],
  [/\bcentered\b/gi, 'centrado'],
  [/\bcasting\b/gi, 'lanzamiento'],
  [/\bbeast\b/gi, 'bestia'],
  [/\bbeasts\b/gi, 'bestias'],
  [/\btype\b/gi, 'tipo'],
  [/\btypes\b/gi, 'tipos'],
  [/\bshape\b/gi, 'forma'],
  [/\bshapes\b/gi, 'formas'],
  [/\bchanges\b/gi, 'cambios'],
  [/\bchange\b/gi, 'cambio'],
  // --- verbos y participios ---
  [/\bcreates?\b/gi, (m) => (m.endsWith('s') ? 'crea' : 'crear')],
  [/\bcreating\b/gi, 'creando'],
  [/\bcreated\b/gi, 'creado'],
  [/\bcauses?\b/gi, (m) => (m.endsWith('s') ? 'causa' : 'causar')],
  [/\bcausing\b/gi, 'causando'],
  [/\brequires?\b/gi, (m) => (m.endsWith('s') ? 'requiere' : 'requerir')],
  [/\btries\b/gi, 'intenta'],
  [/\battempts?\b/gi, 'intenta'],
  [/\bavoids?\b/gi, 'evita'],
  [/\bfinishes\b/gi, 'termina'],
  [/\bspreads\b/gi, 'se extiende'],
  [/\bexplodes\b/gi, 'explota'],
  [/\bdisappears?\b/gi, 'desaparece'],
  [/\bsheds\b/gi, 'emite'],
  [/\breturns\b/gi, 'regresa'],
  [/\bretains\b/gi, 'conserva'],
  [/\breplaced\b/gi, 'reemplazado'],
  [/\bunderstands?\b/gi, 'entiende'],
  [/\bacts\b/gi, 'actúa'],
  [/\bregain\b/gi, 'recupera'],
  [/\brecovers?\b/gi, 'recupera'],
  [/\bdismiss\b/gi, 'descartar'],
  [/\bdrops?\b/gi, (m) => (m.endsWith('s') ? 'suelta' : 'dejar caer')],
  [/\bfalls?\b/gi, 'cae'],
  [/\bfalling\b/gi, 'cayendo'],
  [/\bpushed\b/gi, 'empujado'],
  [/\bcarried\b/gi, 'transportado'],
  [/\bcarries\b/gi, 'transporta'],
  [/\bworn\b/gi, 'llevado'],
  [/\bspeaks?\b/gi, 'habla'],
  [/\bpasses\b/gi, 'pasa'],
  [/\bpass\b/gi, 'pasar'],
  [/\bpolymorphs\b/gi, 'polimorfa'],
  [/\bpolymorphed\b/gi, 'polimorfado'],
  [/\bsummoned\b/gi, 'invocado'],
  [/\bsummon\b/gi, 'invocar'],
  [/\bcontrolled\b/gi, 'controlado'],
  [/\bmoving\b/gi, 'moviéndose'],
  [/\baffected\b/gi, 'afectado'],
  [/\bunaffected\b/gi, 'no afectado'],
  [/\breduced\b/gi, 'reducido'],
  [/\breduction\b/gi, 'reducción'],
  [/\brestore\b/gi, 'restaurar'],
  [/\bcast\b/gi, 'lanzar'],
  // --- daño, probabilidad y tamaños ---
  [/\bacid\b/gi, 'ácido'],
  [/\bcold\b/gi, 'frío'],
  [/\blightning\b/gi, 'relámpago'],
  [/\bforce\b/gi, 'fuerza'],
  [/\bbludgeoning\b/gi, 'contundente'],
  [/\bpiercing\b/gi, 'perforante'],
  [/\bslashing\b/gi, 'cortante'],
  [/\bnecrotic\b/gi, 'necrótico'],
  [/\bradiant\b/gi, 'radiante'],
  [/\bpsychic\b/gi, 'psíquico'],
  [/\bchance\b/gi, 'probabilidad'],
  [/\bpercent\b/gi, 'por ciento'],
  [/\bhigher\b/gi, 'mayor'],
  [/\blower\b/gi, 'menor'],
  [/\bmaximum\b/gi, 'máximo'],
  [/\bminimum\b/gi, 'mínimo'],
  [/\bfewer\b/gi, 'menos'],
  [/\bless\b/gi, 'menos'],
  [/\bdifferent\b/gi, 'diferente'],
  [/\bequal\b/gi, 'igual'],
  [/\bspecific\b/gi, 'específico'],
  [/\bsingle\b/gi, 'único'],
  [/\bphysical\b/gi, 'físico'],
  [/\bsolid\b/gi, 'sólido'],
  [/\blarge\b/gi, 'grande'],
  [/\bwide\b/gi, 'ancho'],
  [/\bthick\b/gi, 'espeso'],
  [/\bhigh\b/gi, 'alto'],
  [/\blong\b/gi, 'largo'],
  [/\bshort\b/gi, 'corto'],
  [/\bsmall\b/gi, 'pequeño'],
  [/\blow\b/gi, 'bajo'],
  [/\bdown\b/gi, 'abajo'],
  [/\bper\b/gi, 'por'],
  // ============ 5. segunda tanda de vocabulario ======================
  // contracciones y modales ya convertidos
  [/\bde el\b/gi, 'del'], [/\ba el\b/gi, 'al'],
  [/\bpuede ve\b/gi, 'puede ver'], [/\bpuede hace\b/gi, 'puede hacer'],
  [/\bpuede tiene\b/gi, 'puede tener'], [/\bpuede dice\b/gi, 'puede decir'],
  [/\bpuede ve\b/gi, 'puede ver'], [/\bpuede usa\b/gi, 'puede usar'],
  [/\bdebe ve\b/gi, 'debe ver'], [/\bdebe hace\b/gi, 'debe hacer'],
  [/\bpuede ve\b/gi, 'puede ver'],
  [/\bpuede (\w+)\b/gi, (m, v) => (VERB_INF[v.toLowerCase()] ? `puede ${VERB_INF[v.toLowerCase()]}` : m)],
  [/\bdeben (\w+)\b/gi, (m, v) => (VERB_INF[v.toLowerCase()] ? `deben ${VERB_INF[v.toLowerCase()]}` : m)],
  [/\bdebe (\w+)\b/gi, (m, v) => (VERB_INF[v.toLowerCase()] ? `debe ${VERB_INF[v.toLowerCase()]}` : m)],
  [/\byour\b/gi, 'tu'], [/\byours\b/gi, 'tuyo'], [/\byou\b/gi, 'tú'],
  [/\byourself\b/gi, 'ti mismo'], [/\bthemselves\b/gi, 'a sí mismos'],
  [/\bmight\b/gi, 'podría'], [/\busing\b/gi, 'usando'], [/\bused\b/gi, 'usado'],
  [/\binstead\b/gi, 'en su lugar'], [/\beven\b/gi, 'incluso'],
  [/\branged\b/gi, 'a distancia'], [/\banother\b/gi, 'otro'],
  [/\bspeed\b/gi, 'velocidad'], [/\blike\b/gi, 'como'],
  [/\bcommands?\b/gi, (m) => (m.endsWith('s') ? 'órdenes' : 'orden')],
  [/\bcommand\b/gi, 'orden'],
  [/\bsenses\b/gi, 'sentidos'], [/\bsense\b/gi, 'sentido'],
  [/\bacts?\b/gi, (m) => (m.endsWith('s') ? 'actúa' : 'actuar')],
  [/\bprovided\b/gi, 'proporcionado'], [/\bnearest\b/gi, 'más cercano'],
  [/\bsize\b/gi, 'tamaño'], [/\bdetermine\b/gi, 'determinar'],
  [/\bdetermines\b/gi, 'determina'],
  [/\bbonus\b/gi, 'bonificación'], [/\breactions\b/gi, 'reacciones'],
  [/\busually\b/gi, 'normalmente'], [/\btargeted\b/gi, 'apuntado'],
  [/\boften\b/gi, 'a menudo'], [/\bwhether\b/gi, 'si'],
  [/\bawake\b/gi, 'despierto'], [/\bgame\b/gi, 'juego'],
  [/\bverbal\b/gi, 'verbal'], [/\bbehind\b/gi, 'detrás'],
  [/\bmaking\b/gi, 'haciendo'], [/\bignores?\b/gi, 'ignora'],
  [/\bpossible\b/gi, 'posible'], [/\bimpossible\b/gi, 'imposible'],
  [/\bhear\b/gi, 'oír'], [/\bhears\b/gi, 'oye'], [/\bheard\b/gi, 'oído'],
  [/\breturn\b/gi, 'regresar'], [/\bspecify\b/gi, 'especificar'],
  [/\btaken\b/gi, 'tomado'], [/\bwood\b/gi, 'madera'],
  [/\bhold\b/gi, 'mantener'], [/\bholding\b/gi, 'sosteniendo'],
  [/\bconcentration\b/gi, 'concentración'],
  [/\bconcentrating\b/gi, 'concentrándose'],
  [/\bconcentrate\b/gi, 'concentrarse'],
  [/\bblocks?\b/gi, (m) => (m.endsWith('s') ? 'bloquea' : 'bloquear')],
  [/\bbroken\b/gi, 'roto'], [/\bcontact\b/gi, 'contacto'],
  [/\bdiameter\b/gi, 'diámetro'], [/\bfamiliar\b/gi, 'familiar'],
  [/\btemporary\b/gi, 'temporal'], [/\bdescribed\b/gi, 'descrito'],
  [/\boccup(y|ies)\b/gi, (m) => (m.endsWith('s') ? 'ocupa' : 'ocupar')],
  [/\boccupied\b/gi, 'ocupado'],
  [/\bsprings\b/gi, 'brota'], [/\bissue\b/gi, 'problema'],
  [/\bminutes\b/gi, 'minutos'], [/\bminute\b/gi, 'minuto'],
  [/\bremoved\b/gi, 'eliminado'], [/\bremove\b/gi, 'quitar'],
  [/\bremoves\b/gi, 'quita'],
  [/\btelepathically\b/gi, 'telepáticamente'],
  [/\bperform\b/gi, 'realizar'], [/\bperforms\b/gi, 'realiza'],
  [/\babsorbed\b/gi, 'absorbido'], [/\babsorbs\b/gi, 'absorbe'],
  [/\bhalved\b/gi, 'reducido a la mitad'],
  [/\bobscured\b/gi, 'oscurecido'], [/\bopen\b/gi, 'abierto'],
  [/\bbelow\b/gi, 'debajo'], [/\babove\b/gi, 'encima'],
  [/\bable\b/gi, 'capaz'], [/\bunable\b/gi, 'incapaz'],
  [/\bstrike\b/gi, 'golpe'], [/\bstrikes\b/gi, 'golpes'],
  [/\bconstructs\b/gi, 'constructos'], [/\bdealt\b/gi, 'infligido'],
  [/\bdeals\b/gi, 'inflige'], [/\bdeal\b/gi, 'infligir'],
  [/\bnature\b/gi, 'naturaleza'], [/\bpart\b/gi, 'parte'],
  [/\bthin\b/gi, 'delgado'], [/\bwebbing\b/gi, 'telaraña'],
  [/\bburst\b/gi, 'estallido'], [/\bregaining\b/gi, 'recuperando'],
  [/\bfree\b/gi, 'libre'], [/\bfreed\b/gi, 'liberado'],
  [/\bdesignate\b/gi, 'designar'], [/\bkind\b/gi, 'tipo'],
  [/\bdecide\b/gi, 'decidir'], [/\bborne\b/gi, 'soportado'],
  [/\bground\b/gi, 'suelo'], [/\bimage\b/gi, 'imagen'],
  [/\bsubjected\b/gi, 'sometido'], [/\bstrong\b/gi, 'fuerte'],
  [/\bdismisses\b/gi, 'descarta'], [/\bignites\b/gi, 'enciende'],
  [/\bmiles\b/gi, 'millas'], [/\bmile\b/gi, 'milla'],
  [/\bjump\b/gi, 'saltar'], [/\bconstrict\b/gi, 'constreñir'],
  [/\bswallowed\b/gi, 'tragado'], [/\bexiting\b/gi, 'saliendo'],
  [/\bthunder\b/gi, 'trueno'], [/\billusory\b/gi, 'ilusorio'],
  [/\bshake\b/gi, 'sacudir'], [/\bextends\b/gi, 'se extiende'],
  [/\bsheet\b/gi, 'sábana'], [/\bspot\b/gi, 'lugar'],
  [/\baffect\b/gi, 'afectar'], [/\bstable\b/gi, 'estable'],
  [/\bdirect\b/gi, 'directo'], [/\bmultiple\b/gi, 'múltiple'],
  [/\bcursed\b/gi, 'maldito'], [/\bdimension\b/gi, 'dimensión'],
  [/\bbarrier\b/gi, 'barrera'], [/\bneed\b/gi, 'necesita'],
  [/\blearn\b/gi, 'aprende'], [/\bproficiencies\b/gi, 'competencias'],
  [/\brandom\b/gi, 'aleatorio'], [/\bstop\b/gi, 'detener'],
  [/\bself\b/gi, 'sí'], [/\bscrying\b/gi, 'adivinación'],
  [/\bincluded\b/gi, 'incluido'], [/\bpermanent\b/gi, 'permanente'],
  [/\bimmunity\b/gi, 'inmunidad'], [/\bcontinues\b/gi, 'continúa'],
  [/\bleaving\b/gi, 'dejando'], [/\bdispelled\b/gi, 'disipado'],
  [/\bcylinder\b/gi, 'cilindro'], [/\bconjure\b/gi, 'conjurar'],
  [/\ballow\b/gi, 'permitir'], [/\ballows\b/gi, 'permite'],
  [/\bparticular\b/gi, 'particular'], [/\bseen\b/gi, 'visto'],
  [/\bgore\b/gi, 'cornada'], [/\bheavily\b/gi, 'densamente'],
  [/\bgroup\b/gi, 'grupo'], [/\bbeyond\b/gi, 'más allá de'],
  [/\bside\b/gi, 'lado'], [/\bactive\b/gi, 'activo'],
  [/\bearly\b/gi, 'temprano'], [/\bfloor\b/gi, 'suelo'],
  [/\bweapons\b/gi, 'armas'], [/\bdefends\b/gi, 'defiende'],
  [/\bcombat\b/gi, 'combate'], [/\bsurprised\b/gi, 'sorprendido'],
  [/\bordinary\b/gi, 'ordinario'], [/\bteleports\b/gi, 'teletransporta'],
  [/\bsummoning\b/gi, 'invocación'], [/\baura\b/gi, 'aura'],
  [/\bblindsight\b/gi, 'vista ciega'], [/\bammunition\b/gi, 'munición'],
  [/\bstate\b/gi, 'estado'], [/\bfood\b/gi, 'comida'],
  [/\bearth\b/gi, 'tierra'], [/\balter\b/gi, 'alterar'],
  [/\bsubsequent\b/gi, 'posterior'], [/\bvanishes\b/gi, 'desvanece'],
  [/\bdistance\b/gi, 'distancia'], [/\bremaining\b/gi, 'restante'],
  [/\bsoul\b/gi, 'alma'], [/\blimited\b/gi, 'limitado'],
  [/\brises\b/gi, 'se eleva'], [/\bmentally\b/gi, 'mentalmente'],
  [/\bfollow\b/gi, 'seguir'], [/\bwords\b/gi, 'palabras'],
  [/\bpiece\b/gi, 'pieza'], [/\bbased\b/gi, 'basado'],
  [/\bset\b/gi, 'fijado'], [/\bhit\b/gi, 'impacto'],
  [/\bweapon\b/gi, 'arma'], [/\btouch\b/gi, 'toque'],

  // ============ 6. tercera tanda de vocabulario =====================
  // --- frases fijas (antes que las palabras sueltas) ---
  [/\bis about to\b/gi, 'a punto de'],
  [/\bwhile doing so\b/gi, 'mientras hace esto'],
  [/\bWhile doing so\b/g, 'Mientras hace esto'],
  [/\b(\d+)[- ]foot square\b/gi, (m, n) => `área de ${n} pies`],
  [/\b(\d+)-foot-square\b/gi, (m, n) => `${n} pies de lado`],
  [/\bhome plane\b/gi, 'plano de origen'],
  [/\bcourse of (?:action|activity)\b/gi, 'curso de acción'],
  [/\bsleep gas\b/gi, 'gas de sueño'],
  [/\bopportunity attacks?\b/gi, 'ataques de oportunidad'],
  [/\bcarrion crawler\b/gi, 'gusano carroñero'],
  [/\bgibbering mouther\b/gi, 'boca parlotera'],
  [/\bhelmed horror\b/gi, 'horror embozado'],
  [/\bshambling mound\b/gi, 'montículo andante'],
  [/\bknock(?:ed)? (?:prone|unconscious|back)\b/gi, 'derribado'],
  [/\bin its wake\b/gi, 'a su paso'],
  [/\bwhile the \w+ sleeps\b/gi, (m) => m.replace('sleeps', 'duerme')],

  // --- licántropos y nombres propios de criatura ---
  [/\bwerebear\b/gi, 'hombre oso'], [/\bwererat\b/gi, 'hombre rata'],
  [/\bwereboar\b/gi, 'hombre jabalí'], [/\bweretiger\b/gi, 'hombre tigre'],
  [/\bjackalwere\b/gi, 'hombre chacal'], [/\blycanthropy\b/gi, 'licantropía'],
  [/\bnothic\b/gi, 'nóthico'], [/\berinyes\b/gi, 'erinia'],
  [/\bgladiator\b/gi, 'gladiador'], [/\bknight\b/gi, 'caballero'],
  [/\bthug\b/gi, 'matón'], [/\bveteran\b/gi, 'veterano'],
  [/\brevenant\b/gi, 'revenante'], [/\bpiercer\b/gi, 'perforador'],
  [/\bcrawler\b/gi, 'gusano'], [/\bcarrion\b/gi, 'carroña'],
  [/\bmouther\b/gi, 'boca'], [/\bberserker\b/gi, 'berséker'],
  [/\bpudding\b/gi, 'puding'], [/\bmephits\b/gi, 'mefitas'],
  [/\bmephit\b/gi, 'mefita'], [/\bmummies\b/gi, 'momias'],
  [/\bmummy\b/gi, 'momia'], [/\bhelmed\b/gi, 'embozado'],

  // --- partes del cuerpo y equipo ---
  [/\bheads\b/gi, 'cabezas'], [/\bhead\b/gi, 'cabeza'],
  [/\btails\b/gi, 'colas'], [/\btail\b/gi, 'cola'],
  [/\bclaws\b/gi, 'garras'], [/\bclaw\b/gi, 'garra'],
  [/\bfists\b/gi, 'puños'], [/\bfist\b/gi, 'puño'],
  [/\bswords\b/gi, 'espadas'], [/\bsword\b/gi, 'espada'],
  [/\bdoors\b/gi, 'puertas'], [/\bdoor\b/gi, 'puerta'],
  [/\bfingers?\b/gi, (m) => (m.endsWith('s') ? 'dedos' : 'dedo')],
  [/\bhair\b/gi, 'cabello'], [/\bspears?\b/gi, (m) => (m.endsWith('s') ? 'lanzas' : 'lanza')],
  [/\btusks\b/gi, 'colmillos'], [/\btusk\b/gi, 'colmillo'],
  [/\bpincers\b/gi, 'tenazas'], [/\bpincer\b/gi, 'tenaza'],
  [/\bhooves\b/gi, 'cascos'],

  // --- naturaleza y materiales ---
  [/\bshrub\b/gi, 'arbusto'], [/\bshrubs\b/gi, 'arbustos'],
  [/\btrees\b/gi, 'árboles'], [/\btree\b/gi, 'árbol'],
  [/\bbadger\b/gi, 'tejón'], [/\bgoat\b/gi, 'cabra'],
  [/\bhorses?\b/gi, (m) => (m.endsWith('s') ? 'caballos' : 'caballo')],
  [/\bmounds?\b/gi, (m) => (m.endsWith('s') ? 'montículos' : 'montículo')],
  [/\bfungi\b/gi, 'hongos'], [/\bfungus\b/gi, 'hongo'],
  [/\bscorpions?\b/gi, (m) => (m.endsWith('s') ? 'escorpiones' : 'escorpión')],
  [/\bsnakes\b/gi, 'serpientes'], [/\bsnake\b/gi, 'serpiente'],
  [/\brocks\b/gi, 'rocas'], [/\brock\b/gi, 'roca'], [/\brocky\b/gi, 'rocoso'],
  [/\bdust\b/gi, 'polvo'], [/\bdusty\b/gi, 'polvoriento'],
  [/\bsnow\b/gi, 'nieve'], [/\bsnowy\b/gi, 'nevado'],
  [/\bhail\b/gi, 'granizo'], [/\blava\b/gi, 'lava'],
  [/\bworms\b/gi, 'gusanos'], [/\bworm\b/gi, 'gusano'],
  [/\bplants?\b/gi, (m) => (m.endsWith('s') ? 'plantas' : 'planta')],
  [/\binsects?\b/gi, (m) => (m.endsWith('s') ? 'insectos' : 'insecto')],

  // --- estructuras, objetos y conceptos ---
  [/\bstructures?\b/gi, (m) => (m.endsWith('s') ? 'estructuras' : 'estructura')],
  [/\bwounds?\b/gi, (m) => (m.endsWith('s') ? 'heridas' : 'herida')],
  [/\boptions?\b/gi, (m) => (m.endsWith('s') ? 'opciones' : 'opción')],
  [/\bsections?\b/gi, (m) => (m.endsWith('s') ? 'secciones' : 'sección')],
  [/\bsecrets?\b/gi, (m) => (m.endsWith('s') ? 'secretos' : 'secreto')],
  [/\bnames?\b/gi, (m) => (m.endsWith('s') ? 'nombres' : 'nombre')],
  [/\bcolors?\b/gi, (m) => (m.endsWith('s') ? 'colores' : 'color')],
  [/\bmessages?\b/gi, (m) => (m.endsWith('s') ? 'mensajes' : 'mensaje')],
  [/\bthings\b/gi, 'cosas'], [/\bthing\b/gi, 'cosa'],
  [/\bminds?\b/gi, (m) => (m.endsWith('s') ? 'mentes' : 'mente')],
  [/\bheight\b/gi, 'altura'], [/\btall\b/gi, 'alto'],
  [/\bcircles?\b/gi, (m) => (m.endsWith('s') ? 'círculos' : 'círculo')],
  [/\blinks?\b/gi, (m) => (m.endsWith('s') ? 'vínculos' : 'vínculo')],
  [/\bmanner\b/gi, 'modo'], [/\broute\b/gi, 'ruta'],
  [/\binformation\b/gi, 'información'], [/\bmoment\b/gi, 'momento'],
  [/\blife\b/gi, 'vida'], [/\bhome\b/gi, 'hogar'],
  [/\binitiative\b/gi, 'iniciativa'], [/\bpenalt(?:y|ies)\b/gi, (m) => (m.endsWith('ies') ? 'penalizaciones' : 'penalización')],
  [/\bpounds?\b/gi, (m) => (m.endsWith('s') ? 'libras' : 'libra')],
  [/\bweapons?\b/gi, (m) => (m.endsWith('s') ? 'armas' : 'arma')],

  // --- números ---
  [/\bten\b/gi, 'diez'], [/\bnine\b/gi, 'nueve'], [/\beight\b/gi, 'ocho'],
  [/\bseven\b/gi, 'siete'], [/\bsix\b/gi, 'seis'],

  // --- adjetivos y adverbios ---
  [/\bhybrids?\b/gi, (m) => (m.endsWith('s') ? 'híbridos' : 'híbrido')],
  [/\bexact\b/gi, 'exacto'], [/\bholy\b/gi, 'sagrado'],
  [/\bdivine\b/gi, 'divino'], [/\bdark\b/gi, 'oscuro'],
  [/\bgaseous\b/gi, 'gaseoso'], [/\bminor\b/gi, 'menor'],
  [/\bcommon\b/gi, 'común'], [/\bhidden\b/gi, 'oculto'],
  [/\bharmless\b/gi, 'inofensivo'], [/\brequired\b/gi, 'requerido'],
  [/\bnormal(?:ly)?\b/gi, (m) => (m.endsWith('ly') ? 'normalmente' : 'normal')],
  [/\bdirectly\b/gi, 'directamente'], [/\btogether\b/gi, 'juntos'],
  [/\bnever\b/gi, 'nunca'], [/\babout\b/gi, 'sobre'],
  [/\btrue\b/gi, 'verdadero'], [/\bamong\b/gi, 'entre'],
  [/\bcumulative\b/gi, 'acumulativo'], [/\bopaque\b/gi, 'opaco'],
  [/\btelepathic\b/gi, 'telepático'], [/\bshimmering\b/gi, 'destellante'],
  [/\bblindness\b/gi, 'ceguera'], [/\bdeafness\b/gi, 'sordera'],
  [/\bweather\b/gi, 'clima'], [/\binitiat(?:e|es|ed)\b/gi, 'iniciar'],
  [/\bsquare\b/gi, 'cuadrado'], [/\bsquares\b/gi, 'cuadrados'],
  [/\bopportunity\b/gi, 'oportunidad'],
  [/\bwhatever\b/gi, 'lo que sea'],

  // --- verbos ---
  [/\bdoes\b/gi, 'hace'], [/\bdone\b/gi, 'hecho'],
  [/\bbeen\b/gi, 'sido'], [/\bbeing\b/gi, 'siendo'],
  [/\badds?\b/gi, (m) => (m.endsWith('s') ? 'añade' : 'añadir')], [/\badd\b/gi, 'añadir'],
  [/\bdestroys?\b/gi, (m) => (m.endsWith('s') ? 'destruye' : 'destruir')],
  [/\bknocks\b/gi, 'golpea'], [/\bknock\b/gi, 'golpear'],
  [/\bknocked\b/gi, 'golpeado'],
  [/\bloses\b/gi, 'pierde'], [/\blose\b/gi, 'perder'],
  [/\blacks\b/gi, 'carece de'], [/\blacks?\b/gi, 'carece de'],
  [/\bcatches\b/gi, 'atrapa'], [/\bcatch\b/gi, 'atrapar'],
  [/\bdouses\b/gi, 'apaga'], [/\bdouse\b/gi, 'apagar'],
  [/\bhurls\b/gi, 'arroja'], [/\bhurl\b/gi, 'arrojar'],
  [/\bspits\b/gi, 'escupe'], [/\bspit\b/gi, 'escupir'],
  [/\bdives\b/gi, 'se lanza en picado'], [/\bdive\b/gi, 'se lanza en picado'],
  [/\bsurprises\b/gi, 'sorprende'], [/\bsurprise\b/gi, 'sorpresa'],
  [/\bworks\b/gi, 'funciona'], [/\bwork\b/gi, 'trabajar'],
  [/\bfreezes\b/gi, 'congela'], [/\bfreeze\b/gi, 'congelar'],
  [/\bfrozen\b/gi, 'congelado'],
  [/\bpulls\b/gi, 'tira'], [/\bpull\b/gi, 'tirar'],
  [/\bregurgitates\b/gi, 'regurgita'], [/\bregurgitate\b/gi, 'regurgitar'],
  [/\bprovokes\b/gi, 'provoca'], [/\bprovoke\b/gi, 'provocar'],
  [/\bprovoked\b/gi, 'provocado'],
  [/\bpinpoints\b/gi, 'localiza'], [/\bpinpoint\b/gi, 'localizar'],
  [/\bwears\b/gi, 'lleva'], [/\bwear\b/gi, 'llevar'],
  [/\bteleporting\b/gi, 'teletransportándose'],
  [/\bteleported\b/gi, 'teletransportado'],
  [/\bteleportation\b/gi, 'teletransportación'],
  [/\bteleport\b/gi, 'teletransportar'],
  [/\bfills\b/gi, 'llena'], [/\bfill\b/gi, 'llenar'],
  [/\bincludes\b/gi, 'incluye'], [/\binclude\b/gi, 'incluir'],
  [/\bgiven\b/gi, 'otorgado'], [/\bgives\b/gi, 'da'], [/\bgive\b/gi, 'dar'],
  [/\bfinds\b/gi, 'encuentra'], [/\bfind\b/gi, 'encontrar'],
  [/\bcomes\b/gi, 'viene'], [/\bcome\b/gi, 'venir'],
  [/\bcloses\b/gi, 'cierra'], [/\bclose\b/gi, 'cerrar'],
  [/\bserves\b/gi, 'sirve'], [/\bserve\b/gi, 'servir'],
  [/\bdelivers\b/gi, 'entrega'], [/\bdeliver\b/gi, 'entregar'],
  [/\bmaintains\b/gi, 'mantiene'], [/\bmaintain\b/gi, 'mantener'],
  [/\bdescribes\b/gi, 'describe'], [/\bdescribe\b/gi, 'describir'],
  [/\boccurs\b/gi, 'ocurre'], [/\boccur\b/gi, 'ocurrir'],
  [/\baffects\b/gi, 'afecta'],
  [/\bcalls\b/gi, 'llama'], [/\bcall\b/gi, 'llamar'],
  [/\btransforms\b/gi, 'transforma'], [/\btransform\b/gi, 'transformar'],
  [/\blocate\b/gi, 'localizar'], [/\bperceives\b/gi, 'percibe'],
  [/\bperceive\b/gi, 'percibir'], [/\bobeys\b/gi, 'obedece'],
  [/\bobey\b/gi, 'obedecer'], [/\bchosen\b/gi, 'elegido'],
  [/\bchoose\b/gi, 'elegir'], [/\bemits\b/gi, 'emite'], [/\bemit\b/gi, 'emitir'],
  [/\berupts\b/gi, 'estalla'], [/\berupt\b/gi, 'estallar'],
  [/\bflashes\b/gi, 'destella'], [/\bflash\b/gi, 'destello'],
  [/\bradiates\b/gi, 'emite'], [/\bradiate\b/gi, 'irradiar'],
  [/\bdisperses\b/gi, 'se dispersa'], [/\bdisperse\b/gi, 'dispersarse'],
  [/\breappears\b/gi, 'reaparece'], [/\breappear\b/gi, 'reaparecer'],
  [/\brolls\b/gi, 'tira'], [/\broll\b/gi, 'tirar'],
  [/\brolled\b/gi, 'obtenido'], [/\brolling\b/gi, 'tirando'],
  [/\buses\b/gi, 'usa'], [/\buse\b/gi, 'usar'],
  [/\bsees\b/gi, 've'], [/\bsee\b/gi, 'ver'],
  [/\bknows\b/gi, 'sabe'], [/\bknow\b/gi, 'saber'],
  [/\benters\b/gi, 'entra'], [/\benter\b/gi, 'entrar'],
  [/\bleaves\b/gi, 'deja'], [/\bleave\b/gi, 'dejar'],
  [/\bstarts\b/gi, 'comienza'], [/\bstart\b/gi, 'empezar'],
  [/\bremains\b/gi, 'permanece'], [/\bremain\b/gi, 'permanecer'],
  [/\bappears\b/gi, 'aparece'], [/\bget\b/gi, 'obtener'],
  [/\bgains\b/gi, 'obtiene'], [/\bbecomes\b/gi, 'se convierte'],
  [/\bsays\b/gi, 'dice'], [/\bsay\b/gi, 'decir'],
  [/\basks\b/gi, 'pregunta'], [/\bask\b/gi, 'preguntar'],
  [/\bacts\b/gi, 'actúa'], [/\baid\b/gi, 'ayudar'],
  [/\baim\b/gi, 'apuntar'], [/\bbenefits\b/gi, 'beneficios'],
  [/\bbenefit\b/gi, 'beneficio'], [/\beffects\b/gi, 'efectos'],
  [/\beffect\b/gi, 'efecto'], [/\bwords\b/gi, 'palabras'],
  [/\bword\b/gi, 'palabra'], [/\belements\b/gi, 'elementos'],
  [/\belement\b/gi, 'elemento'], [/\bnothing\b/gi, 'nada'],
  [/\bsomething\b/gi, 'algo'], [/\beverything\b/gi, 'todo'],
  [/\bpoints\b/gi, 'puntos'], [/\bpoint\b/gi, 'punto'],
  [/\bpowers\b/gi, 'poderes'], [/\bpower\b/gi, 'poder'],
  [/\brounds\b/gi, 'asaltos'], [/\bround\b/gi, 'asalto'],

  // ============ 7. cuarta tanda de vocabulario =====================
  // --- frases fijas ---
  [/\bantimagic field\b/gi, 'campo antimagia'],
  [/\bsleep breath\b/gi, 'aliento de sueño'],
  [/\bfrom a (\w+) or (smaller|larger)\b/gi, (m, a, b) => `de un ${a} o ${b === 'smaller' ? 'más pequeño' : 'más grande'}`],
  [/\bde a\b/g, 'de un'],
  [/\bnonhostile\b/gi, 'no hostil'],
  [/\bnon-magical\b/gi, 'no mágico'], [/\bnonmagical\b/gi, 'no mágico'],

  // --- sustantivos ---
  [/\brestrictions\b/gi, 'restricciones'], [/\brestriction\b/gi, 'restricción'],
  [/\breaction\b/gi, 'reacción'],
  [/\bfunctions\b/gi, 'funciones'], [/\bfunction\b/gi, 'función'],
  [/\bshadows\b/gi, 'sombras'], [/\bshadow\b/gi, 'sombra'],
  [/\bcritical\b/gi, 'crítico'],
  [/\brepulsion\b/gi, 'repulsión'],
  [/\bmodes\b/gi, 'modos'], [/\bmode\b/gi, 'modo'],
  [/\bblasts\b/gi, 'ráfagas'], [/\bblast\b/gi, 'ráfaga'],
  [/\bfiends\b/gi, 'diabluras'], [/\bfiend\b/gi, 'diablura'],
  [/\bfields\b/gi, 'campos'], [/\bfield\b/gi, 'campo'],
  [/\blords\b/gi, 'señores'], [/\blord\b/gi, 'señor'],
  [/\bantimagic\b/gi, 'antimagia'],
  [/\bsteam\b/gi, 'vapor'],
  [/\btentacles\b/gi, 'tentáculos'], [/\btentacle\b/gi, 'tentáculo'],
  [/\bhooks\b/gi, 'ganchos'], [/\bhook\b/gi, 'gancho'],
  [/\bcharms\b/gi, 'encanta'], [/\bcharm\b/gi, 'encanto'],
  [/\bsorcerers\b/gi, 'hechiceros'], [/\bsorcerer\b/gi, 'hechicero'],
  [/\bguardians\b/gi, 'guardianes'], [/\bguardian\b/gi, 'guardián'],
  [/\bneeds\b/gi, 'necesita'], [/\bneed\b/gi, 'necesitar'],
  [/\bbeaks\b/gi, 'picos'], [/\bbeak\b/gi, 'pico'],
  [/\bturtles\b/gi, 'tortugas'], [/\bturtle\b/gi, 'tortuga'],
  [/\bstench\b/gi, 'hedor'],
  [/\bspikes\b/gi, 'púas'], [/\bspike\b/gi, 'púa'],
  [/\bnightmares\b/gi, 'pesadillas'], [/\bnightmare\b/gi, 'pesadilla'],
  [/\bhook\b/gi, 'gancho'], [/\bstomps\b/gi, 'pisotea'],
  [/\bstomp\b/gi, 'pisotear'],

  // --- adjetivos y adverbios ---
  [/\bnarrow\b/gi, 'estrecho'], [/\bsqueezing\b/gi, 'apretarse'],
  [/\bparalyzing\b/gi, 'paralizante'],
  [/\bcaused\b/gi, 'causado'], [/\bcause\b/gi, 'causar'],
  [/\bliving\b/gi, 'vivo'], [/\balive\b/gi, 'vivo'],
  [/\bdouble\b/gi, 'duplicar'],
  [/\bpulled\b/gi, 'tirado'], [/\bheld\b/gi, 'sostenido'],
  [/\bthrown\b/gi, 'lanzado'], [/\bdrawn\b/gi, 'trazado'],
  [/\bcorrodes\b/gi, 'corroe'], [/\bcorrode\b/gi, 'corroer'],
  [/\benlarged\b/gi, 'agrandado'],
  [/\bpartially\b/gi, 'parcialmente'],
  [/\bjagged\b/gi, 'dentado'],
  [/\bringed\b/gi, 'rodeado'], [/\bimbued\b/gi, 'imbuido'],
  [/\btimid\b/gi, 'tímido'],

  // --- verbos ---
  [/\bwakes\b/gi, 'despierta'], [/\bwake\b/gi, 'despertar'],
  [/\bsleeps\b/gi, 'duerme'], [/\basleep\b/gi, 'dormido'],
  [/\bsleep\b/gi, 'sueño'],
  [/\breplace\b/gi, 'reemplazar'], [/\breplaced\b/gi, 'reemplazado'],
  [/\bregenerate\b/gi, 'regenerar'], [/\bregenerates\b/gi, 'regenera'],
  [/\bdecreases\b/gi, 'disminuye'], [/\bdecrease\b/gi, 'disminuir'],
  [/\belapse\b/gi, 'pasar'], [/\belapses\b/gi, 'pasan'],
  [/\bescaping\b/gi, 'escapando'], [/\bescape\b/gi, 'escapar'],
  [/\bshatters\b/gi, 'estalla en trozos'], [/\bshatter\b/gi, 'estallar'],
  [/\bprotrude\b/gi, 'sobresalir'], [/\bprotrudes\b/gi, 'sobresale'],

  // ============ 8. quinta tanda de vocabulario =====================
  // --- frases fijas ---
  [/\bsuit of armor\b/gi, 'armadura'],
  [/\blightning bolts\b/gi, 'rayos'],
  [/\byou shared a common language\b/gi, 'compartieran un idioma común'],
  [/\bthey shared a language\b/gi, 'compartieran un idioma'],
  [/\bshared a language\b/gi, 'compartían un idioma'],
  [/\bstrength contest\b/gi, 'prueba de Fuerza'],
  [/\bnonmagical restraints\b/gi, 'ataduras no mágicas'],

  // --- sustantivos ---
  [/\bbreath\b/gi, 'aliento'],
  [/\bexplosions?\b/gi, (m) => (m.endsWith('s') ? 'explosiones' : 'explosión')],
  [/\bbeards?\b/gi, (m) => (m.endsWith('s') ? 'barbas' : 'barba')],
  [/\bmaul\b/gi, 'mandoble'],
  [/\bboulders?\b/gi, (m) => (m.endsWith('s') ? 'peñascos' : 'peñasco')],
  [/\bstings?\b/gi, (m) => (m.endsWith('s') ? 'aguijones' : 'aguijón')],
  [/\bweasel\b/gi, 'comadreja'],
  [/\bshards?\b/gi, (m) => (m.endsWith('s') ? 'esquirlas' : 'esquirla')],
  [/\bquarry\b/gi, 'presa'],
  [/\brestraints\b/gi, 'ataduras'],
  [/\bstaff\b/gi, 'bastón'],
  [/\btridents?\b/gi, (m) => (m.endsWith('s') ? 'tridentes' : 'tridente')],
  [/\bcrocodile\b/gi, 'cocodrilo'],
  [/\bdruid\b/gi, 'druida'],
  [/\bheat\b/gi, 'calor'],
  [/\bharpoons?\b/gi, (m) => (m.endsWith('s') ? 'arpones' : 'arpón')],
  [/\bmonsters?\b/gi, (m) => (m.endsWith('s') ? 'monstruos' : 'monstruo')],
  [/\bappendix\b/gi, 'apéndice'],
  [/\bwarning\b/gi, 'advertencia'],
  [/\bgallons?\b/gi, (m) => (m.endsWith('s') ? 'galones' : 'galón')],
  [/\bhorn\b/gi, 'cuerno'], [/\bhorns\b/gi, 'cuernos'],
  [/\bbear\b/gi, 'oso'], [/\bbears\b/gi, 'osos'],
  [/\blongbow\b/gi, 'arco largo'],
  [/\btyrannosaurus\b/gi, 'tiranosaurio'],
  [/\brisps?\b/gi, (m) => (m.endsWith('s') ? 'ondas' : 'onda')],
  [/\bripples\b/gi, 'ondas'], [/\bripple\b/gi, 'onda'],
  [/\bjelly\b/gi, 'gelatina'],

  // --- adjetivos ---
  [/\bswampy\b/gi, 'pantanoso'], [/\bpetrifying\b/gi, 'petrificante'],
  [/\bblinding\b/gi, 'cegador'], [/\blesser\b/gi, 'menor'],
  [/\bvulnerable\b/gi, 'vulnerable'], [/\bvulnerability\b/gi, 'vulnerabilidad'],
  [/\bentire\b/gi, 'entero'], [/\bkilled\b/gi, 'matado'],
  [/\bunarmed\b/gi, 'sin armas'], [/\bsomatic\b/gi, 'somático'],
  [/\bconstricting\b/gi, 'constriñendo'],
  [/\ballied\b/gi, 'aliado'], [/\brotting\b/gi, 'podrido'],
  [/\bcured\b/gi, 'curado'], [/\bfunctioning\b/gi, 'funcionando'],
  [/\bdoughlike\b/gi, 'con aspecto de masa'],
  [/\bsprinkled\b/gi, 'espolvoreado'], [/\bsplashed\b/gi, 'salpicado'],
  [/\breducing\b/gi, 'reduciendo'], [/\bcovering\b/gi, 'cubriendo'],
  [/\basterisked\b/gi, 'con asterisco'],

  // --- verbos ---
  [/\bflung\b/gi, 'lanzado'], [/\bignite\b/gi, 'incendiar'],
  [/\bignites\b/gi, 'enciende'], [/\bignited\b/gi, 'incendiado'],
  [/\bconstricting\b/gi, 'constriñendo'],
  [/\bread\b/gi, 'leer'], [/\bsummons\b/gi, 'invoca'],
  [/\bsummon\b/gi, 'invocar'], [/\bresist\b/gi, 'resistir'],
  [/\bresists\b/gi, 'resiste'], [/\bswitch\b/gi, 'cambiar'],
  [/\bswimming\b/gi, 'nadando'], [/\bswim\b/gi, 'nadar'],
  [/\bconvey\b/gi, 'transmitir'], [/\bcontest\b/gi, 'prueba'],
  [/\bregrow\b/gi, 'regenerar'], [/\bregrown\b/gi, 'regenerado'],
  [/\bgrant\b/gi, 'otorgar'], [/\bgrants\b/gi, 'otorga'],
  [/\bchose\b/gi, 'eligió'], [/\bsucceeding\b/gi, 'superando'],
  [/\bburrow\b/gi, 'excavar'], [/\bburrows\b/gi, 'excava'],
  [/\bcarry\b/gi, 'transportar'], [/\bcarries\b/gi, 'transporta'],
  [/\btaking\b/gi, 'recibiendo'], [/\btakes\b/gi, 'recibe'],
  [/\bengulfed\b/gi, 'envuelto'], [/\bengulf\b/gi, 'envolver'],
  [/\bequals\b/gi, 'equivale a'], [/\bturns into\b/gi, 'se convierte en'],
  [/\braise\b/gi, 'levantar'], [/\brises\b/gi, 'se eleva'],
  [/\bshowers\b/gi, 'cubre'], [/\butter\b/gi, 'pronunciar'],
  [/\buttered\b/gi, 'pronunciado'],

  // ============ 9. sexta tanda de vocabulario =====================
  // --- frases fijas ---
  [/\ba normal suit of armor\b/gi, 'una armadura normal'],
  [/\bsuit of (?:heavy or medium |medium or heavy )?armor\b/gi, 'armadura'],
  [/\btelepathic link\b/gi, 'vínculo telepático'],

  // --- sustantivos ---
  [/\bcloaker\b/gi, 'encubridor'],
  [/\bhurricane\b/gi, 'huracán'],
  [/\bdice\b/gi, 'dado'],
  [/\bcommune\b/gi, 'comulgar'],
  [/\bfork\b/gi, 'horquilla'],
  [/\bbolts\b/gi, 'proyectiles'], [/\bbolt\b/gi, 'proyectil'],
  [/\bmule\b/gi, 'mula'], [/\bstalactite\b/gi, 'estalactita'],
  [/\btunnels?\b/gi, (m) => (m.endsWith('s') ? 'túneles' : 'túnel')],
  [/\btendrils?\b/gi, (m) => (m.endsWith('s') ? 'zarcillos' : 'zarcillo')],
  [/\brust\b/gi, 'óxido'], [/\btelepathy\b/gi, 'telepatía'],
  [/\bshrieker\b/gi, 'chillón'], [/\bsmoke\b/gi, 'humo'],
  [/\bresult\b/gi, 'resultado'], [/\bflaws?\b/gi, (m) => (m.endsWith('s') ? 'debilidades' : 'debilidad')],
  [/\bamount\b/gi, 'cantidad'], [/\bviolet\b/gi, 'violeta'],
  [/\blongsword\b/gi, 'espada larga'], [/\bwisp\b/gi, 'fuego fatuo'],
  [/\barms\b/gi, 'brazos'], [/\barm\b/gi, 'brazo'],
  [/\bbubble\b/gi, 'burbuja'], [/\bbonfire\b/gi, 'hoguera'],
  [/\bmote\b/gi, 'mota'], [/\bbravery\b/gi, 'valentía'],
  [/\brings\b/gi, 'suena'], [/\bhealing\b/gi, 'curación'],
  [/\bradiance\b/gi, 'resplandor'], [/\bpossession\b/gi, 'posesión'],
  [/\bflesh\b/gi, 'carne'], [/\bsmoke\b/gi, 'humo'],
  [/\bcentipedes\b/gi, 'ciempiés'], [/\braven\b/gi, 'cuervo'],
  [/\bwings\b/gi, 'alas'], [/\bwing\b/gi, 'ala'],

  // --- adjetivos ---
  [/\bscalding\b/gi, 'hirviente'], [/\bamorphous\b/gi, 'amorfo'],
  [/\bsticky\b/gi, 'pegajoso'], [/\bfemale\b/gi, 'hembra'],
  [/\bmale\b/gi, 'macho'], [/\bgentle\b/gi, 'suave'],
  [/\bsmoldering\b/gi, 'humeante'], [/\bcolored\b/gi, 'colorido'],
  [/\bmoderate\b/gi, 'moderado'], [/\bnegative\b/gi, 'negativo'],
  [/\bselected\b/gi, 'seleccionado'], [/\bunoccupied\b/gi, 'desocupado'],
  [/\bavailable\b/gi, 'disponible'], [/\bseveral\b/gi, 'varios'],
  [/\banyone\b/gi, 'cualquiera'], [/\bspoken\b/gi, 'hablado'],
  [/\battacked\b/gi, 'atacado'], [/\bthunderous\b/gi, 'tronador'],
  [/\bfreezing\b/gi, 'congelación'], [/\bstick\b/gi, 'pegarse'],

  // --- verbos ---
  [/\bdoes\b/gi, 'hace'], [/\bdoing\b/gi, 'haciendo'],
  [/\bwielded\b/gi, 'empuñado'], [/\bwields\b/gi, 'empuña'],
  [/\bwield\b/gi, 'empuñar'],
  [/\bshared\b/gi, 'compartido'], [/\bcontract\b/gi, 'contraer'],
  [/\bkills\b/gi, 'mata'], [/\bkill\b/gi, 'matar'],
  [/\bslams\b/gi, 'golpetea'], [/\bslam\b/gi, 'golpetazo'],
  [/\btalon\b/gi, 'garra'], [/\btalons\b/gi, 'garfas'],
  [/\bshift\b/gi, 'cambiar'], [/\bshifts\b/gi, 'cambia'],
  [/\bengulfs\b/gi, 'envuelve'],
  [/\bkisses\b/gi, 'besa'], [/\bkiss\b/gi, 'beso'],
  [/\bcommunicating\b/gi, 'comunicándose'], [/\bcommunicate\b/gi, 'comunicar'],
  [/\bpierces\b/gi, 'penetra'], [/\bpierce\b/gi, 'perforar'],
  [/\bextending\b/gi, 'extendiendo'], [/\bextend\b/gi, 'extender'],
  [/\bdisipate\b/gi, 'disipar'], [/\bdissipate\b/gi, 'disiparse'],
  [/\bsiphon\b/gi, 'succionar'], [/\bcompel\b/gi, 'obligar'],
  [/\bsubtract\b/gi, 'restar'], [/\bbless\b/gi, 'bendecir'],
  [/\bflare\b/gi, 'destello'], [/\bflares\b/gi, 'destellos'],
  [/\bpurifying\b/gi, 'purificando'],
  [/\btriple\b/gi, 'triplicar'], [/\btripled\b/gi, 'triplicado'],
  [/\bafflicting\b/gi, 'afligiendo'], [/\bafflict\b/gi, 'afligir'],
  [/\banimated\b/gi, 'animado'], [/\banimate\b/gi, 'animar'],
  [/\bfinishing\b/gi, 'terminando'],
  [/\blater\b/gi, 'más tarde'], [/\bmiss\b/gi, 'fallar'],

  // ============ 10. limpieza final y últimas palabras ================
  // --- reordenaciones de lo que las reglas anteriores dejaron raro ---
  [/\bun normal suit de armadura\b/g, 'una armadura normal'],
  [/\bun normal (\p{L}+)\b/gu, (m, n) => `un ${n} normal`],
  [/\buna normal (\p{L}+)\b/gu, (m, n) => `una ${n} normal`],
  [/\bde un normal (\p{L}+)\b/gu, (m, n) => `de un ${n} normal`],
  [/\bw eapon\b/gi, 'arma'], [/\beapon\b/gi, 'arma'],

  // --- frases ---
  [/\bwarlock\b/gi, 'warlock'],
  [/\bheartstone\b/gi, 'piedra del corazón'],

  // --- sustantivos ---
  [/\bmoans?\b/gi, (m) => (m.endsWith('s') ? 'gemidos' : 'gemido')],
  [/\bfireballs?\b/gi, (m) => (m.endsWith('s') ? 'bolas de fuego' : 'bola de fuego')],
  [/\bplesiosaurus\b/gi, 'plesiosaurio'],
  [/\bblur\b/gi, 'desenfoque'],
  [/\bshock\b/gi, 'sacudida'],
  [/\brays\b/gi, 'rayos'], [/\bray\b/gi, 'rayo'],
  [/\bchill\b/gi, 'escalofrío'],

  // --- adjetivos y adverbios ---
  [/\bunworked\b/gi, 'en bruto'], [/\bbursting\b/gi, 'estallando'],
  [/\bentirely\b/gi, 'enteramente'], [/\baloft\b/gi, 'hacia arriba'],
  [/\boutward\b/gi, 'hacia fuera'], [/\bhard\b/gi, 'duro'],

  // --- verbos ---
  [/\bdefend\b/gi, 'defender'], [/\bdefends\b/gi, 'defiende'],
  [/\banimates\b/gi, 'anima'], [/\bwielding\b/gi, 'empuñando'],
  [/\briding\b/gi, 'montando'], [/\bdescends\b/gi, 'desciende'],
  [/\bdescend\b/gi, 'descender'],
  [/\bwerewolf\b/gi, 'hombre lobo'], [/\bmany\b/gi, 'muchos'],
  [/\bsuit\b/gi, 'traje'],

  // ============ 11. palabras cortas que se colaban en la salida =======
  [/\b(\d+)\/Day\b/g, '$1/día'], [/\b(\d+)\/Week\b/g, '$1/semana'],
  [/\b(\d+)\/Turn\b/g, '$1/turno'],
  [/\bas (\w+) as\b/g, (m, adj) => `tan ${adj} como`],
  [/\bas if\b/gi, 'como si'], [/\bas well as\b/gi, 'y también'],
  [/\bso that\b/gi, 'de modo que'], [/\bup to\b/gi, 'hasta'],
  [/\bup (\d+)\b/g, (m, n) => `hacia arriba ${n}`],
  [/\bdo so\b/gi, 'hacerlo'],
  // posesivos que las reglas anteriores dejaron en inglés (solo si la palabra
  // ya es española; si es inglesa se la queda la compuerta)
  [/\b(\w+)'s (espacio|zona|área|nombre|forma|vida|turno|conjuro|ataque|daño|velocidad|superficie)\b/g,
    (m, w, n) => (englishVocab().has(w.toLowerCase()) ? m : `${n} de ${w}`)],
  [/\bhostil's\b/g, 'del hostil'], [/\bcriatura's\b/g, 'de la criatura'],
  [/\bconjuro's\b/g, 'del conjuro'], [/\bturno's\b/g, 'del turno'],
  // al final: las restantes son palabras inglesas sueltas cortas.
  // El lookbehind evita partir palabras españolas acentuadas: en JS 'ú' no
  // pertenece a \\w, así que \\bas\\b casaría dentro de "púas".
  [/(?<![A-Za-z\u00C0-\u024F])as(?![A-Za-z])/gi, 'como'],
  [/(?<![A-Za-z\u00C0-\u024F])an(?![A-Za-z])/gi, 'un'],
  [/(?<![A-Za-z\u00C0-\u024F])up(?![A-Za-z])/gi, 'arriba'],
  [/(?<![A-Za-z\u00C0-\u024F])do(?![A-Za-z])/gi, 'hacer'],
  [/(?<![A-Za-z\u00C0-\u024F])out(?![A-Za-z])/gi, 'fuera'],
  [/(?<![A-Za-z\u00C0-\u024F])so(?![A-Za-z])/gi, 'así'],
  [/(?<![A-Za-z\u00C0-\u024F])day(?![A-Za-z])/gi, 'día'],
  [/(?<![A-Za-z\u00C0-\u024F])week(?![A-Za-z])/gi, 'semana'],
];

// Palabras inglesas que, si sobreviven, indican que el texto quedó a medias
const EN_LEFTOVER = /(?<![A-Za-záéíóúüñ])(the|of|and|that|with|its|it|must|can|could|would|will|creature|target|when|from|this|have|has|had|are|was|were|other|takes|take|damage|saving|throw|attack|attacks|reach|hit|aim|one|two|three|four|for|if|on|in|or|to|be|not|they|them|there|which|what|who|into|than|then|these|those|does|also|until|unless|within|without|while|after|before|because|between|both|more|most|such|each|any|all|his|her|him|she|he|been|being|makes|make|sees|see|knows|moves|move|enters|leaves|starts|ends?|remains?|appears?|dies|lives|gets|gains|becomes?|deals|checks|rolls?|advantage|disadvantage|feet|foot|point|points|benefit|benefits|power|powers|effects?|spell|spells|form|space|speed|turn|turns|round|rounds|minute|minutes|hour|hours|level|levels|words?|element|elements|nothing|something|everything|run|set|say|ask|act|aid|add|end)(?![A-Za-záéíóúüñ])/i;

function runRules(src) {
  // normaliza comillas tipográficas: "doesn\u2019t" debe casar con /doesn't/
  let out = String(src).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
  for (let pass = 0; pass < 5; pass++) {
    const before = out;
    for (const [re, rep] of RULES) out = out.replace(re, rep);
    if (out === before) break;
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

// ------------------------------------------------- compuerta de vocabulario
// Vocabulario inglés: se toma de los ficheros fuente del compendio (que se
// mantienen en inglés). Cualquier palabra de salida que pertenezca a ese
// vocabulario significa que la traducción quedó a medias.
const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'compendium');
let EN_VOCAB = null;
function englishVocab() {
  if (EN_VOCAB) return EN_VOCAB;
  const set = new Set();
  // Solo textos de contenido (nombres y descripciones): ni claves JSON ni el
  // bloque `meta`, que sí está en español.
  const addText = (t) => {
    for (const m of String(t).matchAll(/[A-Za-z]{3,}/g)) set.add(m[0].toLowerCase());
  };
  const walk = (node) => {
    if (typeof node === 'string') addText(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') for (const v of Object.values(node)) walk(v);
  };
  for (const f of ['monsters.json', 'spells.json']) {
    try {
      const parsed = JSON.parse(readFileSync(path.join(DATA_DIR, f), 'utf8'));
      if (Array.isArray(parsed)) walk(parsed);
      else for (const k of ['monsters', 'spells']) if (Array.isArray(parsed[k])) walk(parsed[k]);
    } catch { /* fichero aún no generado: se usa solo EN_LEFTOVER */ }
  }
  EN_VOCAB = set;
  return set;
}

// Palabras escritas igual en inglés y en español: no cuentan como inglés.
const SHARED_WORDS = new Set((
  'animal animals total final normal central doctor hospital general material original ' +
  'personal regional local legal liberal industrial social capital digital radial dental ' +
  'federal mineral musical natural principal radical virtual visual red sea son era gas ' +
  'iron oil canal cima area idea base fila hora mar pan pan real real sala serie solo ' +
  'solo canal error hospital local metal moral total usa usa cruzar cruzar ' +
  // idénticas en inglés y español: aparecen en las fichas del SRD sin traducir
  'invisible visible solar simple usual actual casual uniform flexible elemental ' +
  'similar control reduce criminal tropical special material general ' +
  // homógrafos: la regla los deja igual y siguen siendo palabra española
  'verbal particular familiar aura auras horror garrote normal natural actual canal area lava color magma audible vapor vulnerable ' +
  'consume gas gases perpendicular extradimensional lances describe ' +
  'reduces vial uses surge seas sensor intangible interplanar ' +
  'examine detectable interior trace ' +
  'horizontal tales mental planar saber bonus ' +
  // español puro que proviene del propio corpus de fuentes (fichas ya en español)
  'golpe golpes este esta estos estas'
).split(/\s+/));

// Nombres propios de criatura que el compendio publica tal cual (el diccionario
// de nombres también los deja en inglés): no cuentan como texto sin traducir.
const PROPER_NAMES = new Set((
  'aboleth aarakocra azer barlgura banshee behir bulette bullywug chuul couatl dao ' +
  'dretch galeb glabrezu grell grick grimlock hezrou kenku marilith mezzoloth nalfeshnee ' +
  'otyugh quasit remorhaz sahuagin vrock xorn githyanki githzerai kuo verbeeg korred ' +
  'yuan gnoll hobgoblin kobold goblin bugbear ettin ghast ghoul sprite salamander ' +
  'roper stirge yeti worg gnoll kuo-toa yuan-ti tarrasque kraken galeb verbeeg ' +
  'nalfeshnee mezzoloth glabrezu marilith dretch behir bulette chuul couatl ' +
  'ankheg balor deva planetar merrow orog peryton shoalar nycaloth galeb duhr ' +
  'quipper treant vrock mummies naga duergar darkmantle djinni shillelagh fathomer lamia medusa dretches magmin oreioth rakshasa thurl skyweaver vrocks hezrou hezrous wisp lemure warlock'
).split(/\s+/));

/** Palabras inglesas que sobreviven en la salida (motivo de rechazo). */
export function englishLeftovers(out) {
  const vocab = englishVocab();
  const left = [];
  const re = /\b[A-Za-záéíóúñü][A-Za-záéíóúñü'-]*\b/g;
  let m;
  while ((m = re.exec(out))) {
    const w = m[0];
    if (w.length < 4) continue; // las cortas las cubre EN_LEFTOVER
    if (/[áéíóúñ]/i.test(w)) continue;                 // acento => español
    const isCap = w[0] !== w[0].toLowerCase() && w[0] === w[0].toUpperCase();
    if (isCap && m.index > 0) continue;                // nombre propio / etiqueta
    const lw = w.toLowerCase();
    if (SHARED_WORDS.has(lw)) continue;
    if (PROPER_NAMES.has(lw)) continue;
    if (vocab.has(lw)) left.push(lw);
  }
  return left;
}

/**
 * Traduce una descripción del SRD si TODA ella es una fórmula conocida.
 * Si queda rastro de inglés, devuelve el texto original sin tocar.
 */
export function esFormula(src) {
  if (!src || typeof src !== 'string') return src;
  const out = runRules(src);
  if (EN_LEFTOVER.test(out)) return src;
  return englishLeftovers(out).length ? src : out;
}

/** ¿Quedó texto sin traducir? (informes/verificación) */
export function hasEnglishLeft(src) {
  return EN_LEFTOVER.test(src) || englishLeftovers(src).length > 0;
}

/** Depuración: aplica las reglas SIN compuerta y lista los restos ingleses. */
export function esFormulaDebug(src) {
  const out = runRules(src);
  const g = new RegExp(EN_LEFTOVER.source, 'gi');
  const leftovers = [...new Set([...(out.match(g) ?? []).map((w) => w.toLowerCase()), ...englishLeftovers(out)])];
  return { out, leftovers };
}

export { polishEs } from './es-polish.mjs';

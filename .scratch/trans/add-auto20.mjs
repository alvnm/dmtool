import fs from 'node:fs';

// Inserta entradas al final del objeto JSON sin reformatear el resto del fichero.
function insertar(path, nuevas) {
  const raw = fs.readFileSync(path, 'utf8');
  const data = JSON.parse(raw);
  for (const id of Object.keys(nuevas)) {
    if (data[id] !== undefined) throw new Error(`${path}: ya existe ${id}`);
  }
  const idx = raw.lastIndexOf('}');
  const cabeza = raw.slice(0, idx).replace(/\s+$/, '');
  const cola = raw.slice(idx + 1); // normalmente "\n"
  const bloque = Object.entries(nuevas)
    .map(([id, texto]) => `  ${JSON.stringify(id)}: ${JSON.stringify(texto)}`)
    .join(',\n');
  fs.writeFileSync(path, `${cabeza},\n${bloque}\n}${cola}`);
  console.log(`${path}: +${Object.keys(nuevas).length} (total ${Object.keys(data).length + Object.keys(nuevas).length})`);
}

const nivel1 = {
  'bane': 'Hasta tres criaturas de tu elección que puedas ver dentro del alcance deben hacer salvaciones de Carisma. Siempre que un objetivo que falle esta salvación haga una tirada de ataque o una salvación antes de que el conjuro termine, debe tirar un d4 y restar el número obtenido de la tirada de ataque o de la salvación.',

  'bless': 'Bendices hasta tres criaturas de tu elección dentro del alcance. Siempre que un objetivo haga una tirada de ataque o una salvación antes de que el conjuro termine, puede tirar un d4 y sumar el número obtenido a la tirada de ataque o a la salvación.',

  'chromatic-orb': 'Lanzas una esfera de energía de 4 pulgadas de diámetro contra una criatura que puedas ver dentro del alcance. Eliges ácido, frío, fuego, relámpago, veneno o trueno para el tipo de orbe que creas, y después haces un ataque de conjuro a distancia contra el objetivo. Si el ataque impacta, la criatura recibe 3d8 de daño del tipo que elegiste.',

  'cure-wounds': 'Una criatura a la que toques recupera un número de puntos de golpe igual a 1d8 + tu modificador de característica de lanzamiento. Este conjuro no tiene efecto sobre los no-muertos ni sobre los constructos.',

  'fog-cloud': 'Creas una esfera de niebla de 20 pies de radio centrada en un punto dentro del alcance. La esfera se extiende alrededor de las esquinas y su área queda gravemente oscurecida. Dura toda la duración o hasta que la disipe un viento de velocidad moderada o superior (al menos 10 millas por hora).',

  'healing-word': 'Una criatura de tu elección que puedas ver dentro del alcance recupera puntos de golpe iguales a 1d4 + tu modificador de característica de lanzamiento. Este conjuro no tiene efecto sobre los no-muertos ni sobre los constructos.',

  'heroism': 'Una criatura dispuesta a la que toques queda imbuida de valentía. Hasta que el conjuro termine, la criatura es inmune a quedar atemorizada y gana puntos de golpe temporales iguales a tu modificador de característica de lanzamiento al inicio de cada uno de sus turnos. Cuando el conjuro termina, el objetivo pierde los puntos de golpe temporales que le queden de este conjuro.',

  'hex': 'Colocas una maldición sobre una criatura que puedas ver dentro del alcance. Hasta que el conjuro termine, infliges 1d6 de daño necrótico adicional al objetivo siempre que lo impactes con un ataque. Además, elige una característica cuando lanzas el conjuro. El objetivo tiene desventaja en las comprobaciones de característica que haga con la característica elegida. Si el objetivo cae a 0 puntos de golpe antes de que este conjuro termine, puedes usar una acción adicional en uno de tus turnos posteriores para maldecir a una nueva criatura. Un conjuro *quitar maldición* lanzado sobre el objetivo termina este conjuro antes de tiempo.',

  'inflict-wounds': 'Haz un ataque de conjuro cuerpo a cuerpo contra una criatura que esté a tu alcance. Si impactas, el objetivo recibe 3d10 de daño necrótico.',

  'jump': 'Tocas a una criatura. La distancia de salto de la criatura se triplica hasta que el conjuro termina.',

  'longstrider': 'Tocas a una criatura. La velocidad del objetivo aumenta en 10 pies hasta que el conjuro termina.',
};

const nivel2 = {
  'darkvision': 'Tocas a una criatura dispuesta para concederle la capacidad de ver en la oscuridad. Durante la duración, esa criatura tiene visión en la oscuridad hasta un alcance de 60 pies.',

  'hold-person': 'Elige a un humanoide que puedas ver dentro del alcance. El objetivo debe superar una salvación de Sabiduría o quedar paralizado durante la duración. Al final de cada uno de sus turnos, el objetivo puede hacer otra salvación de Sabiduría. Si tiene éxito, el hechizo termina sobre el objetivo.',

  'invisibility': 'Una criatura a la que toques se vuelve invisible hasta que el hechizo termina. Todo lo que el objetivo lleve puesto o transporte es invisible mientras permanezca sobre su persona. El hechizo termina sobre un objetivo que ataque o lance un hechizo.',

  'lesser-restoration': 'Tocas a una criatura y puedes terminar con una enfermedad o con un estado que la aqueje. El estado puede ser ciego, sordo, paralizado o envenenado.',

  'magic-weapon': 'Tocas un arma no mágica. Hasta que el hechizo termina, esa arma se convierte en un arma mágica con un bonificador de +1 a las tiradas de ataque y de daño.',

  'prayer-of-healing': 'Hasta seis criaturas de tu elección que puedas ver dentro del alcance recuperan cada una puntos de golpe iguales a 2d8 + tu modificador de característica de lanzamiento. Este hechizo no tiene efecto sobre los no-muertos ni sobre los constructos.',

  'scorching-ray': 'Creas tres rayos de fuego y los lanzas contra objetivos dentro del alcance. Puedes lanzarlos contra un solo objetivo o contra varios. Haz un ataque de conjuro a distancia por cada rayo. Si impactas, el objetivo recibe 2d6 de daño de fuego.',

  'silence': 'Durante la duración, no puede crearse ningún sonido dentro de una esfera de 20 pies de radio centrada en un punto que elijas dentro del alcance, ni puede atravesarla. Cualquier criatura u objeto que esté por completo dentro de la esfera es inmune al daño de trueno, y las criaturas quedan ensordecidas mientras permanezcan por completo dentro de ella.',

  'skywrite': 'Haces que se formen hasta diez palabras en una parte del cielo que puedas ver. Las palabras parecen hechas de nubes y permanecen en su sitio durante la duración del hechizo. Las palabras se disipan cuando el hechizo termina. Un viento fuerte puede dispersar las nubes y terminar el hechizo antes de tiempo.',
};

insertar('scripts/_trans/spell-descs.es-02-nivel-1.json', nivel1);
insertar('scripts/_trans/spell-descs.es-03-nivel-2.json', nivel2);

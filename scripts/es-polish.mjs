// Pasada de estilo sobre las descripciones generadas por las reglas de
// es-formulas. Corrige los literalismos más frecuentes del traductor
// automático (género, artículo, posesivos ingleses, términos de juego) sin
// tocar el texto inglés original ni las traducciones manuales ya correctas.
export function polishEs(src) {
  if (!src || typeof src !== 'string') return src;
  let t = src;
  const rep = (re, to) => { t = t.replace(re, to); };

  // Plantillas completas: deben aplicarse antes de las reglas generales.
  t = t.replace(
    /Cada criatura de la elección del ([a-záéíóúñ]+) que es dentro de (\d+) (pies|ft\.) del \1 y consciente de él debe superar una tirada de salvación de Sabiduría con CD (\d+) o está asustado durante 1 minuto\. Una criatura puede repetir el tirada de salvación al final de cada uno de sus turnos, terminando el efecto en sí mismo si la supera\. Si una de la criatura tirada de salvación es exitoso o el efecto termina durante lo, la criatura es inmune al \1's ([A-Za-záéíóúñ ]+) durante el siguiente 24 horas\./g,
    'Cada criatura que el $1 elija a $2 $3 o menos de él y que sea consciente de su presencia debe superar una tirada de salvación de Sabiduría CD $4 o quedar asustada durante 1 minuto. Una criatura puede repetir la tirada de salvación al final de cada uno de sus turnos, y el efecto termina sobre ella si tiene éxito. Si una criatura supera la tirada de salvación o el efecto termina sobre ella, queda inmune a la $5 del $1 durante las siguientes 24 horas.'
  );

  // Terminología de juego.
  rep(/\bpuntos? de vida\b/g, (m) => m.startsWith('puntos') ? 'puntos de golpe' : 'punto de golpe');
  rep(/\bcomprobaciones\b/g, 'pruebas');
  rep(/\bcomprobación\b/g, 'prueba');
  rep(/\bdesafío valoración\b/g, 'valor de desafío');
  rep(/\bAtaque con arma (cuerpo a cuerpo o a distancia|cuerpo a cuerpo|a distancia)\s+\+/g, 'Ataque con arma $1: +');
  rep(/\balcance (\d+(?:\/\d+)? (?:ft\.|pies)) un objetivo/g, 'alcance $1, un objetivo');
  rep(/\binflige duplicar daño\b/g, 'inflige el doble de daño');
  rep(/\bEthereal plano\b/g, 'Plano Etéreo');
  rep(/\bMaterial plano\b/g, 'Plano Material');
  rep(/\bBorder Ethereal\b/g, 'Etéreo Fronterizo');
  rep(/\bno puede recibe reacciones\b/g, 'no puede usar reacciones');
  rep(/\bno puede recibe\b/g, 'no puede recibir');
  rep(/\bdaño a objetos\b/g, 'daño a objetos');

  // Género y número.
  rep(/\bLa enjambre\b/g, 'El enjambre');
  rep(/\bla enjambre\b/g, 'el enjambre');
  rep(/\bLa fantasma\b/g, 'El fantasma');
  rep(/\bla fantasma\b/g, 'el fantasma');
  rep(/\buna fantasma\b/g, 'un fantasma');
  rep(/\bEl cabra\b/g, 'La cabra');
  rep(/\bel cabra\b/g, 'la cabra');
  rep(/\bun cabra\b/g, 'una cabra');
  rep(/\bEl mula\b/g, 'La mula');
  rep(/\bel mula\b/g, 'la mula');
  rep(/\bun mula\b/g, 'una mula');
  rep(/\bEl espada\b/g, 'La espada');
  rep(/\bel espada\b/g, 'la espada');
  rep(/\bun espada\b/g, 'una espada');
  rep(/\bEl rug\b/g, 'La alfombra');
  rep(/\bel rug\b/g, 'la alfombra');
  rep(/\bEl mefita\b/g, 'La mefita');
  rep(/\bel mefita\b/g, 'la mefita');
  rep(/\bun mefita\b/g, 'una mefita');
  rep(/\bEl sombra\b/g, 'La sombra');
  rep(/\bel sombra\b/g, 'la sombra');
  rep(/\bun sombra\b/g, 'una sombra');
  rep(/\bEl banshee\b/g, 'La banshee');
  rep(/\bel banshee\b/g, 'la banshee');
  rep(/\buna espacio\b/g, 'un espacio');
  rep(/\botra espacio\b/g, 'otro espacio');
  rep(/\botra criaturas\b/g, 'otras criaturas');
  rep(/\botro criaturas\b/g, 'otras criaturas');
  rep(/\botro criatura\b/g, 'otra criatura');
  rep(/\bun criatura\b/g, 'una criatura');
  rep(/\bel criatura\b/g, 'la criatura');
  rep(/\bun abertura\b/g, 'una abertura');
  rep(/\ba Tiny\b/g, 'un Diminuto');
  rep(/\ba Medium\b/g, 'un Mediano');
  rep(/\ba Large\b/g, 'un Grande');
  rep(/\ba Huge\b/g, 'un Enorme');
  rep(/\ba Gargantuan\b/g, 'un Gigantesco');

  // Artículos y concordancia.
  rep(/\bel tirada\b/g, 'la tirada');
  rep(/\bun tirada\b/g, 'una tirada');
  rep(/\bdel tirada\b/g, 'de la tirada');
  rep(/\bal tirada\b/g, 'a la tirada');
  rep(/\beste tirada\b/g, 'esta tirada');
  rep(/\bfalla a tirada\b/g, 'falla una tirada');
  rep(/\bdebe hacer a tirada\b/g, 'debe hacer una tirada');
  rep(/\bdebe hacer en a tirada\b/g, 'debe hacer una tirada');
  rep(/\bdebe supera en a tirada\b/g, 'debe superar una tirada');
  rep(/\bdebe supera en a prueba\b/g, 'debe superar una prueba');
  rep(/\bdebe superar en a tirada\b/g, 'debe superar una tirada');
  rep(/\bcontra a DC\b/g, 'contra una CD');
  rep(/\ba DC de\b/g, 'una CD de');
  rep(/\bEn a tirada fallida\b/g, 'Si falla la tirada');
  rep(/\bEn a tirada superada\b/g, 'Si supera la tirada');
  rep(/\bcon a tirada superada\b/g, 'si supera la tirada');
  rep(/\bSi falla la tirada\b/g, 'Si falla la tirada');

  // Estructuras literales del inglés.
  rep(/\bque es dentro de (\d+) (pies|ft\.) del\b/g, 'que esté a $1 $2 o menos del');
  rep(/\bque es dentro de (\d+) (pies|ft\.)/g, 'que esté a $1 $2 o menos de');
  rep(/\bes dentro de (\d+) (pies|ft\.) de\b/g, 'está a $1 $2 o menos de');
  rep(/\bes dentro de línea de vista\b/g, 'está en línea de vista');
  rep(/\bo está asustado\b/g, 'o queda asustada');
  rep(/\bestá asustado durante\b/g, 'queda asustada durante');
  rep(/\ba través de ninguna\b/g, 'a través de cualquier');
  rep(/\barriba a\b/g, 'hasta');
  rep(/\bmágicamente polimorfa\b/g, 'se polimorfa mágicamente');
  rep(/\bmágicamente turnos\b/g, 'se vuelve mágicamente');
  rep(/\bimpacta lo con\b/g, 'lo impacta con');
  rep(/\bque objetivo\b/g, 'el objetivo');
  rep(/\ba ram ataque\b/g, 'un ataque de embestida');
  rep(/\bun adicional (\d+)/g, '$1 adicionales');
  rep(/(\d+) adicionales \(([^)]+)\)/g, '$1 ($2) adicionales');
  rep(/\blo debe superar una tirada\b/g, 'debe superar una tirada');
  rep(/\bdebe superarlo una tirada\b/g, 'debe superar una tirada');
  rep(/\blo debe superar\b/g, 'debe superarlo');
  rep(/\bque golpear lo tumbado\b/g, 'que puedan derribarlo');
  rep(/\bcuando es en el\b/g, 'cuando está en el');
  rep(/\bmientras es en el\b/g, 'mientras está en el');
  rep(/\bMientras en luz solar\b/g, 'Mientras está bajo la luz del sol');
  rep(/\bpuede mover\b/g, 'puede moverse');
  rep(/\bcomo si ellos eran difícil terreno\b/g, 'como si fueran terreno difícil');
  rep(/\bsi lo termina su turno\b/g, 'si termina su turno');
  rep(/\bentra el Plano Etéreo del Plano Material\b/g, 'entra en el Plano Etéreo desde el Plano Material');
  rep(/\bo y viceversa\b/g, 'o viceversa');
  rep(/\by y viceversa\b/g, 'y viceversa');
  rep(/\bafectar o ser afectado\b/g, 'afectar ni ser afectado');
  rep(/\bEl pit la diablura\b/g, 'El infame del foso');
  rep(/\bel pit la diablura\b/g, 'el infame del foso');
  rep(/\bpit la diablura\b/g, 'infame del foso');
  rep(/\bpit diablura\b/g, 'infame del foso');
  rep(/\bmientras sordo\b/g, 'mientras está sordo');
  rep(/\bmientras ciega\b/g, 'mientras está ciega');
  rep(/\bpuede mover a través de ninguna abertura\b/g, 'puede moverse a través de cualquier abertura');
  rep(/\bdurante un Diminuto bat\b/g, 'como un murciélago Diminuto');
  rep(/\bno puede recupera\b/g, 'no puede recuperar');
  rep(/\bobtiene temporal puntos de golpe\b/g, 'obtener puntos de golpe temporales');
  rep(/\bsu puntos de golpe\b/g, 'sus puntos de golpe');
  rep(/\btiene mitad de\b/g, 'tiene la mitad de');
  rep(/\btiene mitad de su puntos de golpe\b/g, 'tiene la mitad de sus puntos de golpe');
  rep(/\ben el espacio de el enjambre\b/g, 'en el espacio del enjambre');
  rep(/\bapunta a una criatura puede ver dentro de (\d+) (pies|ft\.) de él\b/g, 'elige como objetivo a una criatura que pueda ver a $1 $2 o menos de él');
  rep(/\bhasta es en a diferente plano de existencia\b/g, 'hasta que está en un plano de existencia diferente');
  rep(/\bpuede comunicar telepáticamente con cada otro sobre ninguna distancia\b/g, 'puede comunicarse telepáticamente con el otro a cualquier distancia');
  rep(/\bpuede comunicar telepáticamente\b/g, 'puede comunicarse telepáticamente');
  rep(/\bEl objetivo encantado es bajo el control\b/g, 'El objetivo encantado está bajo el control');
  rep(/\bdespués de teletransportándose\b/g, 'después de teletransportarse');
  rep(/\bAntes de o después de\b/g, 'Antes o después de');
  rep(/\bAntes o después de teletransportándose\b/g, 'Antes o después de teletransportarse');
  rep(/\bcon a ([a-záéíóúñ]+) ataque\b/g, 'con un ataque de $1');
  rep(/\bun ataque de ([a-záéíóúñ]+) ataque\b/g, 'un ataque de $1');
  rep(/\buno ([a-záéíóúñ]+) ataque\b/g, 'un ataque de $1');
  rep(/\buna ([a-záéíóúñ]+) ataque\b/g, 'un ataque de $1');
  rep(/\bhace a ataque\b/g, 'hace un ataque');
  rep(/\bcon a ataque\b/g, 'con un ataque');
  rep(/\ba ataque cuerpo a cuerpo\b/g, 'un ataque cuerpo a cuerpo');
  rep(/\ba ataque a distancia\b/g, 'un ataque a distancia');
  rep(/\bcontra lo como\b/g, 'contra él como');
  rep(/\bcontra lo\b/g, 'contra él');
  rep(/\blo explota\b/g, 'explota');
  rep(/\ben a estallido de\b/g, 'en una explosión de');
  rep(/\ba estallido de\b/g, 'una explosión de');
  rep(/\bdurante lo\b/g, 'mientras dure');
  rep(/\bterminando el efecto en sí mismo\b/g, 'y el efecto termina sobre ella');
  rep(/\bla tirada de salvación es exitoso\b/g, 'la tirada de salvación tiene éxito');
  rep(/\bes exitoso\b/g, 'tiene éxito');
  rep(/\bEl aboleth y el objetivo puede\b/g, 'El aboleth y el objetivo pueden');
  rep(/\by el aboleth y el objetivo puede\b/g, 'y el aboleth y el objetivo pueden');
  rep(/\bhasta (el|la|los|las) ([a-záéíóúñ]+) muere\b/g, 'hasta que $1 $2 muera');

  // Rasgos y acciones con nombres ingleses.
  rep(/\b([A-Z][a-záéíóúñ-]+)'s innato característica de lanzamiento\b/g, 'La característica de lanzamiento innato de $1');
  rep(/\bEl ([a-záéíóúñ-]+)'s innato característica de lanzamiento\b/g, 'La característica de lanzamiento innato del $1');
  rep(/\binnato característica de lanzamiento\b/g, 'característica de lanzamiento innato');
  rep(/\b[Pp]uede innatamente lanza\b/g, (m) => m.startsWith('P') ? 'Puede lanzar innatamente' : 'puede lanzar innatamente');
  rep(/\brequiriendo no material componentes\b/g, 'sin necesidad de componentes materiales');
  rep(/\bEl los ataques con arma\b/g, 'Los ataques con arma');
  rep(/En :/g, 'A voluntad:');
  rep(/1\/día cada:/g, '1/día cada uno:');
  rep(/\bgaseoso forma\b/g, 'forma gaseosa');
  rep(/\ben el comienza de\b/g, 'al inicio de');
  rep(/\ben pequeño o Medium forma\b/g, 'en forma Pequeña o Mediana');
  rep(/\bestá sordo y asustado\b/g, 'queda sorda y asustada');
  rep(/\bcriatura asustada está paralizado\b/g, 'criatura asustada queda paralizada');
  rep(/\bLa garra es inmune a efectos que turno no-muerto\b/g, 'La garra es inmune a los efectos que repelen no-muertos');
  rep(/\bcontra efectos que turno no-muerto\b/g, 'contra los efectos que repelen no-muertos');
  rep(/\bun ordinario ([a-záéíóúñ]+)\b/g, 'un $1 normal');
  rep(/\bel objetivo es en su lugar envenenado\b/g, 'el objetivo, en cambio, queda envenenado');
  rep(/\bes en el mismo plano de existencia como su amo\b/g, 'está en el mismo plano de existencia que su amo');
  rep(/\bes empujado 60 pies fuera\b/g, 'es empujada 60 pies fuera');
  rep(/\bes empujado 40 pies fuera\b/g, 'es empujada 40 pies fuera');
  rep(/\bes empujado 30 pies fuera\b/g, 'es empujada 30 pies fuera');
  rep(/\bla criatura es empujado\b/g, 'la criatura es empujada');
  rep(/\bla criatura es derribado\b/g, 'la criatura es derribada');
  rep(/\bcomienza a turno a piedra\b/g, 'comienza a convertirse en piedra');
  rep(/\bsiendo mágicamente petrificado\b/g, 'quedar mágicamente petrificada');
  rep(/\bes tirado hasta\b/g, 'es arrastrado hasta');
  rep(/\brecibe mitad el contundente daño\b/g, 'recibe la mitad del daño contundente');
  rep(/\bcontra este magia\b/g, 'contra esta magia');
  rep(/\bdel el siguiente turno\b/g, 'del siguiente turno');
  rep(/\bhasta el termina del\b/g, 'hasta el final del');
  rep(/\bel objetivo's Fuerza tirada es reducido\b/g, 'la puntuación de Fuerza del objetivo se reduce');
  rep(/\bEl objetivo's Fuerza tirada es reducido\b/g, 'la puntuación de Fuerza del objetivo se reduce');
  rep(/\bcaster's conjuro tirada de salvación DC\b/g, 'la CD de salvación de conjuros del lanzador');
  rep(/\b(La armadura|La espada|La alfombra) es incapacitado mientras en el área\b/g, '$1 está incapacitada mientras esté en el área');
  rep(/\bSi apuntado por disipar magia\b/g, 'Si es objetivo de disipar magia');
  rep(/\bCada non-no-muerto criatura\b/g, 'Cada criatura que no sea un no-muerto');
  rep(/\bque puede ver su debe superar\b/g, 'que pueda verlo debe superar');
  rep(/\bo quedar asustado\b/g, 'o quedar asustada');
  rep(/\bcontra el la CD\b/g, 'contra la CD');
  rep(/\bpuede mágicamente sentido\b/g, 'puede sentir mágicamente');
  rep(/\bde vivo criaturas\b/g, 'de criaturas vivas');
  rep(/\ba non-malvado humanoide\b/g, 'un humanoide no malvado');
  rep(/\ba nuevo sombra se eleva\b/g, 'una nueva sombra se alza');
  rep(/\bhasta el objetivo termina a corto o descanso largo\b/g, 'hasta que el objetivo termine un descanso corto o largo');

  // Nombres de características en inglés.
  rep(/\bStrength\b/g, 'Fuerza');
  rep(/\bDexterity\b/g, 'Destreza');
  rep(/\bConstitution\b/g, 'Constitución');
  rep(/\bIntelligence\b/g, 'Inteligencia');
  rep(/\bWisdom\b/g, 'Sabiduría');
  rep(/\bCharisma\b/g, 'Carisma');
  rep(/\bStrength-basado\b/g, 'basadas en Fuerza');
  rep(/\bStrength comprobaciones\b/g, 'pruebas de Fuerza');
  rep(/\bhecho contra\b/g, 'hechas contra');

  // Posesivos ingleses frecuentes.
  rep(/([a-záéíóúñ]+)'s los ataques con arma/g, 'los ataques con arma del $1');
  rep(/([a-záéíóúñ]+)'s visión en la oscuridad/g, 'la visión en la oscuridad del $1');
  rep(/([a-záéíóúñ]+)'s aliados/g, 'los aliados del $1');
  rep(/([a-záéíóúñ]+)'s alcance/g, 'el alcance del $1');
  rep(/([a-záéíóúñ]+)'s siguiente turno/g, 'el siguiente turno del $1');
  rep(/([a-záéíóúñ]+)'s puntos de golpe/g, 'los puntos de golpe del $1');
  rep(/([a-záéíóúñ]+)'s punto de golpe/g, 'el punto de golpe del $1');
  rep(/([a-záéíóúñ]+)'s turnos/g, 'los turnos del $1');
  rep(/([a-záéíóúñ]+)'s elección/g, 'la elección del $1');
  rep(/([a-záéíóúñ]+)'s cuerpo/g, 'el cuerpo del $1');
  rep(/([a-záéíóúñ]+)'s característica de lanzamiento/g, 'la característica de lanzamiento del $1');
  rep(/([a-záéíóúñ]+)'s Presencia Aterradora/g, 'la Presencia Aterradora del $1');
  rep(/([a-záéíóúñ]+)'s Rostro Horripilante/g, 'el Rostro Horripilante del $1');
  rep(/([a-záéíóúñ]+)'s gemido/g, 'el gemido del $1');
  rep(/([a-záéíóúñ]+)'s hedor/g, 'el hedor del $1');
  rep(/([a-záéíóúñ]+)'s largo saltar/g, 'el salto largo del $1');
  rep(/([a-záéíóúñ]+)'s envolver/g, 'la envoltura del $1');
  rep(/([a-záéíóúñ]+)'s cadáver/g, 'el cadáver del $1');

  // Capitaliza inicios de frase, respetando abreviaturas de unidades.
  t = t.replace(/(?<!ft)(?<!p)(?<!pp)([.!?]\s+)([a-záéíóúñ])/g, (m, pre, ch) => pre + ch.toUpperCase());
  t = t.replace(/^([a-záéíóúñ])/, (m, ch) => ch.toUpperCase());

  return t;
}

import { addMonsterEs } from './monster-es-lib.mjs';

addMonsterEs([
  // ---------------------------------------------------------------- estirge
  { id: 'stirge', kind: 'actions', i: 0, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +5 para acertar, alcance 5 ft., una criatura. Impacto: 5 (1d4 + 3) de daño perforante, y el estirge se adhiere al objetivo. Mientras está adherido, el estirge no ataca: al principio de cada uno de sus turnos, el objetivo pierde 5 (1d4 + 3) puntos de golpe por la pérdida de sangre. El estirge puede desprenderse gastando 5 ft. de su movimiento; lo hace cuando ha drenado 10 puntos de golpe de sangre del objetivo o cuando el objetivo muere. Una criatura, incluido el objetivo, puede usar su acción para desprenderlo.' },

  // ------------------------------------------------------------ water weird
  { id: 'water-weird', kind: 'traits', i: 0, field: 'desc',
    es: 'El water weird es invisible mientras está completamente sumergido en agua.' },
  { id: 'water-weird', kind: 'traits', i: 1, field: 'desc',
    es: 'El water weird muere si abandona el agua a la que está vinculado o si esa agua es destruida.' },
  { id: 'water-weird', kind: 'actions', i: 0, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +5 para acertar, alcance 10 ft., una criatura. Impacto: 13 (3d6 + 3) de daño contundente. Si el objetivo es Mediano o más pequeño, queda agarrado (escapar CD 13) y es arrastrado 5 ft. hacia el water weird. Hasta que termina este agarre, el objetivo está apresado, el water weird intenta ahogarlo y no puede constreñir a otro objetivo.' },

  // ------------------------------------------------------------ anquilosauro
  { id: 'ankylosaurus', kind: 'actions', i: 0, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +7 para acertar, alcance 10 ft., un objetivo. Impacto: 18 (4d6 + 4) de daño contundente. Si el objetivo es una criatura, debe superar una tirada de salvación de Fuerza con CD 14 o queda derribada. Una gruesa coraza de placas cubre el cuerpo del anquilosaurio, un dinosaurio herbívoro que se defiende de los depredadores con una cola nudosa que asesta golpes devastadores.' },

  // ----------------------------------------------------------- manto oscuro
  { id: 'darkmantle', kind: 'traits', i: 1, field: 'desc',
    es: 'Mientras el darkmantle permanece inmóvil, es indistinguible de una formación rocosa, como una estalactita o una estalagmita.' },
  { id: 'darkmantle', kind: 'actions', i: 0, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +5 para acertar, alcance 5 ft., una criatura. Impacto: 6 (1d6 + 3) de daño contundente, y el darkmantle se adhiere al objetivo. Si el objetivo es Mediano o más pequeño y el darkmantle tiene ventaja en la tirada de ataque, se adhiere envolviendo su cabeza, y el objetivo queda además cegado y sin poder respirar mientras el darkmantle siga adherido de esta forma. Mientras está adherido, el darkmantle no puede atacar a ninguna otra criatura que no sea el objetivo, pero tiene ventaja en sus tiradas de ataque. Su velocidad pasa a ser 0, no puede beneficiarse de ningún bonus a la velocidad y se mueve con el objetivo. Una criatura puede desprenderlo superando una comprobación de Fuerza con CD 13 como acción. En su turno, el darkmantle puede desprenderse del objetivo gastando 5 ft. de movimiento.' },
  { id: 'darkmantle', kind: 'actions', i: 1, field: 'desc',
    es: 'Un radio de 15 ft. de oscuridad mágica surge del darkmantle, se mueve con él y se extiende por las esquinas. La oscuridad dura mientras el darkmantle mantenga la concentración, hasta 10 minutos (como si se concentrara en un conjuro). La visión en la oscuridad no penetra esta oscuridad y ninguna luz natural puede iluminarla. Si parte de la oscuridad se superpone con un área de luz creada por un conjuro de nivel 2 o inferior, el conjuro que crea la luz se disipa.' },

  // --------------------------------------------------------------- sacerdote
  { id: 'priest', kind: 'traits', i: 0, field: 'desc',
    es: 'Como acción adicional, el sacerdote puede gastar un espacio de conjuro para que sus ataques con arma cuerpo a cuerpo inflijan mágicamente 10 (3d6) de daño radiante adicional a un objetivo cuando aciertan. Este beneficio dura hasta el final del turno. Si el sacerdote gasta un espacio de conjuro de nivel 2 o superior, el daño adicional aumenta en 1d6 por cada nivel por encima de 1.' },
  { id: 'priest', kind: 'traits', i: 1, field: 'desc',
    es: 'El sacerdote es un lanzador de conjuros de nivel 5. Su característica de lanzamiento es Sabiduría (CD de conjuro 13, +5 para acertar con ataques de conjuro). El sacerdote tiene preparados los siguientes conjuros de clérigo: —Trucos (a voluntad): Luz, Llama Sagrada, Taumaturgia —Nivel 1 (4 espacios): Curar Heridas, Saeta Guía, Santuario —Nivel 2 (3 espacios): Restauración Menor, Arma Espiritual —Nivel 3 (2 espacios): Disipar Magia, Guardianes Espirituales' },
  { id: 'priest', kind: 'actions', i: 1, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +2 para acertar, alcance 5 ft., un objetivo. Impacto: 3 (1d6) de daño contundente. Los sacerdotes llevan las enseñanzas de sus dioses al pueblo llano. Son los líderes espirituales de templos y santuarios y a menudo ocupan posiciones de influencia en sus comunidades. Los sacerdotes malvados pueden actuar abiertamente bajo un tirano, o ser los líderes de sectas religiosas ocultas en las sombras de la buena sociedad, que dirigen ritos depravados. Un sacerdote suele tener uno o más acólitos que le ayudan con las ceremonias religiosas y otras tareas sagradas.' },

  // ---------------------------------------------------------------- rakshasa
  { id: 'rakshasa', kind: 'traits', i: 0, field: 'desc',
    es: 'El rakshasa no puede ser afectado ni detectado por conjuros de nivel 6 o inferior, a menos que lo desee. Tiene ventaja en las tiradas de salvación contra todos los demás conjuros y efectos mágicos.' },
  { id: 'rakshasa', kind: 'traits', i: 1, field: 'desc',
    es: 'La característica de lanzamiento innato del rakshasa es Carisma (CD de conjuro 18, +10 para acertar con ataques de conjuro). El rakshasa puede lanzar innatamente los siguientes conjuros, sin necesitar componentes materiales: A voluntad: Detectar Pensamientos, Disfrazarse, Mano de Mago, Ilusión Menor. 3/día cada uno: Hechizar Persona, Detectar Magia, Invisibilidad, Imagen Mayor, Sugestión. 1/día cada uno: Dominar Persona, Volar, Desplazamiento Entre Planos, Visión Verdadera.' },
  { id: 'rakshasa', kind: 'actions', i: 1, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +7 para acertar, alcance 5 ft., un objetivo. Impacto: 9 (2d6 + 2) de daño cortante, y el objetivo queda maldito si es una criatura. La maldición mágica surte efecto cada vez que el objetivo hace un descanso corto o largo, llenando sus pensamientos de imágenes y sueños horribles. El objetivo maldito no obtiene ningún beneficio de completar un descanso corto o largo. La maldición dura hasta que la levante un conjuro de Quitar Maldición o magia similar.' },

  // -------------------------------------------------------------------- mago
  { id: 'mage', kind: 'traits', i: 0, field: 'desc',
    es: 'El mago es un lanzador de conjuros de nivel 9. Su característica de lanzamiento es Inteligencia (CD de conjuro 14, +6 para acertar con ataques de conjuro). El mago tiene preparados los siguientes conjuros de mago: —Trucos (a voluntad): Descarga de Fuego, Luz, Mano de Mago, Prestidigitación —Nivel 1 (4 espacios): Detectar Magia, Armadura de Mago, Proyectil Mágico, Escudo —Nivel 2 (3 espacios): Paso Brumoso, Sugestión —Nivel 3 (3 espacios): Contraconjuro, Bola de Fuego, Volar —Nivel 4 (3 espacios): Invisibilidad Mayor, Tormenta de Hielo —Nivel 5 (1 espacio): Cono de Frío' },
  { id: 'mage', kind: 'actions', i: 1, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo o a distancia: +5 para acertar, alcance 5 ft. o alcance 20/60 ft., un objetivo. Impacto: 4 (1d4 + 2) de daño perforante. Los magos pasan la vida estudiando y practicando magia. Los magos de alineamiento bueno ofrecen consejo a nobles y a otros poderosos, mientras que los magos malvados moran en lugares apartados para realizar experimentos indecibles sin interferencias.' },

  // ------------------------------------------------------------------ druida
  { id: 'druid', kind: 'traits', i: 0, field: 'desc',
    es: 'El druida es un lanzador de conjuros de nivel 4. Su característica de lanzamiento es Sabiduría (CD de conjuro 12, +4 para acertar con ataques de conjuro). Tiene preparados los siguientes conjuros de druida: —Trucos (a voluntad): Druidismo, Producir Llama, Shillelagh —Nivel 1 (4 espacios): Enmarañar, Zancada Prodigiosa, Hablar con los Animales, Ola Atronadora —Nivel 2 (3 espacios): Mensajero Animal, Piel de Corteza' },
  { id: 'druid', kind: 'actions', i: 1, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +2 para acertar (+4 para acertar con shillelagh), alcance 5 ft., un objetivo. Impacto: 3 (1d6) de daño contundente; 4 (1d8) de daño contundente si se empuña con las dos manos; o 6 (1d8 + 2) de daño contundente con shillelagh. Los druidas habitan en bosques y otros parajes apartados, donde protegen el mundo natural de los monstruos y del avance de la civilización. Algunos son chamanes tribales que curan a los enfermos, rezan a los espíritus animales y guían espiritualmente a su gente.' },

  // ------------------------------------------------------------------ acólito
  { id: 'acolyte', kind: 'traits', i: 0, field: 'desc',
    es: 'El acólito es un lanzador de conjuros de nivel 1. Su característica de lanzamiento es Sabiduría (CD de conjuro 12, +4 para acertar con ataques de conjuro). El acólito tiene preparados los siguientes conjuros de clérigo: —Trucos (a voluntad): Luz, Llama Sagrada, Taumaturgia —Nivel 1 (3 espacios): Bendición, Curar Heridas, Santuario' },
  { id: 'acolyte', kind: 'actions', i: 1, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +2 para acertar, alcance 5 ft., un objetivo. Impacto: 2 (1d4) de daño contundente. Los acólitos son miembros júnior del clero, normalmente a las órdenes de un sacerdote. Desempeñan diversas funciones en un templo y sus deidades les conceden un poder de lanzamiento menor.' },

  // -------------------------------------------------------- enredadera maldita
  { id: 'vine-blight', kind: 'traits', i: 0, field: 'desc',
    es: 'Mientras el blight permanece inmóvil, es indistinguible de una maraña de enredaderas.' },
  { id: 'vine-blight', kind: 'actions', i: 1, field: 'desc',
    es: '(Recarga 5-6). Enredaderas y raíces aferradoras brotan en un radio de 15 ft. centrado en el blight y se marchitan al cabo de 1 minuto. Durante ese tiempo, esa zona es terreno difícil para las criaturas que no sean plantas. Además, cada criatura que se encuentre en la zona debe superar una tirada de salvación de Fuerza con CD 12 o queda apresada. Una criatura puede usar su acción para repetir la tirada de salvación.' },
]);

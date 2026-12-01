import { addMonsterEs } from './monster-es-lib.mjs';

const poderGenios = 'Los genios tienen diversas capacidades mágicas, entre ellas conjuros. Algunos poseen poderes aún mayores que les permiten alterar su apariencia o la naturaleza de la realidad.\n\nDisfraces. Algunos genios pueden cubrirse con ilusiones para hacerse pasar por otras criaturas de forma similar. Estos genios pueden lanzar innatamente el conjuro Disfrazarse a voluntad, a menudo con una duración mayor de la normal para ese conjuro. Los genios más poderosos pueden lanzar el conjuro Polimorfar Verdadero de una a tres veces al día, posiblemente con una duración mayor de la normal. Estos genios solo pueden cambiar su propia forma, pero unos pocos privilegiados pueden usar el conjuro también sobre otras criaturas y objetos.\n\nDeseos. El poder de los genios para conceder deseos es legendario entre los mortales. Solo los genios más potentes, como los de la nobleza, pueden hacerlo. Un genio concreto que tenga este poder puede conceder de uno a tres deseos a una criatura que no sea un genio. Una vez que un genio ha concedido su límite de deseos, no puede volver a concederlos durante cierto tiempo (normalmente 1 año), y la ley cósmica dicta que un mismo genio solo puede gastar su límite de deseos en una criatura concreta una vez en la existencia de esa criatura. Para que se le conceda un deseo, una criatura a 60 ft. o menos del genio le declara el efecto que desea. El genio puede entonces lanzar el conjuro Deseo en nombre de la criatura para provocar ese efecto. Según su naturaleza, el genio podría intentar pervertir la intención del deseo aprovechando su mala formulación. La perversión de la formulación suele estar pensada para beneficiar al genio.';

const arbolDryad = 'Una vez por turno, la dríada puede usar 10 ft. de su movimiento para entrar mágicamente en un árbol vivo que esté a su alcance y salir por un segundo árbol vivo a 60 ft. o menos del primero, apareciendo en un espacio libre a 5 ft. o menos del segundo árbol. Ambos árboles deben ser Grandes o más grandes.';

const desintegrar = (quien) => `Si ${quien} muere, su cuerpo se desintegra en`;

addMonsterEs([
  // ------------------------------------------------------------------ djinni
  { id: 'djinni', kind: 'traits', i: 0, field: 'desc',
    es: 'Si el djinni muere, su cuerpo se desintegra en una brisa cálida y solo deja atrás el equipo que llevaba puesto o transportaba.' },
  { id: 'djinni', kind: 'traits', i: 1, field: 'desc',
    es: 'La característica de lanzamiento innato del djinni es Carisma (CD de conjuro 17, +9 para acertar con ataques de conjuro). Puede lanzar innatamente los siguientes conjuros, sin necesitar componentes materiales: A voluntad: Detectar el Bien y el Mal, Detectar Magia, Ola Atronadora. 3/día cada uno: Crear Comida y Agua (puede crear vino en lugar de agua), Don de Lenguas, Paseo del Viento. 1/día cada uno: Conjurar Elemental (solo elemental de aire), Creación, Forma Gaseosa, Invisibilidad, Imagen Mayor, Desplazamiento Entre Planos.' },
  { id: 'djinni', kind: 'traits', i: 2, field: 'desc', es: poderGenios },
  { id: 'djinni', kind: 'actions', i: 2, field: 'desc',
    es: 'Un cilindro de aire arremolinado de 5 ft. de radio y 30 ft. de altura se forma mágicamente en un punto que el djinni pueda ver a 120 ft. o menos. El torbellino dura mientras el djinni mantenga la concentración (como si se concentrara en un conjuro). Cualquier criatura que no sea el djinni y entre en el torbellino debe superar una tirada de salvación de Fuerza con CD 18 o queda apresada por él. El djinni puede mover el torbellino hasta 60 ft. como acción, y las criaturas apresadas por él se mueven con el torbellino. El torbellino termina si el djinni lo pierde de vista. Una criatura puede usar su acción para liberar a una criatura apresada por el torbellino, incluida ella misma, superando una comprobación de Fuerza con CD 18. Si la supera, la criatura deja de estar apresada y se traslada al espacio más cercano fuera del torbellino.' },

  // ------------------------------------------------------------------ efreeti
  { id: 'efreeti', kind: 'traits', i: 0, field: 'desc',
    es: 'Si el efrit muere, su cuerpo se desintegra en un destello de fuego y una bocanada de humo, y solo deja atrás el equipo que llevaba puesto o transportaba.' },
  { id: 'efreeti', kind: 'traits', i: 1, field: 'desc',
    es: 'La característica de lanzamiento innato del efrit es Carisma (CD de conjuro 15, +7 para acertar con ataques de conjuro). Puede lanzar innatamente los siguientes conjuros, sin necesitar componentes materiales: A voluntad: Detectar Magia. 3/día: Agrandar / Reducir, Don de Lenguas. 1/día cada uno: Conjurar Elemental (solo elemental de fuego), Forma Gaseosa, Invisibilidad, Imagen Mayor, Desplazamiento Entre Planos, Muro de Fuego.' },
  { id: 'efreeti', kind: 'traits', i: 2, field: 'desc', es: poderGenios },
  { id: 'efreeti', kind: 'traits', i: 3, field: 'desc',
    es: 'Si el efrit muere, su cuerpo se desintegra en un destello de fuego y una bocanada de humo, y solo deja atrás el equipo que llevaba puesto o transportaba.' },

  // ------------------------------------------------------------------ dríada
  { id: 'dryad', kind: 'traits', i: 0, field: 'desc',
    es: 'La característica de lanzamiento innato de la dríada es Carisma (CD de conjuro 14). La dríada puede lanzar innatamente los siguientes conjuros, sin necesitar componentes materiales: A voluntad: Druidismo. 3/día cada uno: Enmarañar, Baya Nutritiva. 1/día cada uno: Piel de Corteza, Pasar sin Dejar Rastro, Shillelagh.' },
  { id: 'dryad', kind: 'traits', i: 3, field: 'desc', es: arbolDryad },
  { id: 'dryad', kind: 'traits', i: 4, field: 'desc', es: arbolDryad },
  { id: 'dryad', kind: 'actions', i: 1, field: 'desc',
    es: 'La dríada elige como objetivo a un humanoide o bestia que pueda ver a 30 ft. o menos. Si el objetivo puede ver a la dríada, debe superar una tirada de salvación de Sabiduría con CD 14 o queda encantado por medios mágicos. La criatura encantada considera a la dríada una amiga de confianza a la que debe atender y proteger. Aunque el objetivo no está bajo el control de la dríada, atiende sus peticiones o acciones de la manera más favorable que puede. Cada vez que la dríada o sus aliados hagan algo perjudicial para el objetivo, este puede repetir la tirada de salvación y librarse del efecto si la supera. De lo contrario, el efecto dura 24 horas o hasta que la dríada muera, se encuentre en un plano de existencia distinto al del objetivo o termine el efecto como acción adicional. Si un objetivo supera la tirada de salvación, es inmune al Encanto Feérico de la dríada durante las siguientes 24 horas. La dríada no puede tener encantados a más de un humanoide y a un máximo de tres bestias a la vez.' },

  // ---------------------------------------------------------------- revenante
  { id: 'revenant', kind: 'traits', i: 1, field: 'desc',
    es: 'Cuando el cuerpo del revenante queda destruido, su alma permanece. Al cabo de 24 horas, el alma habita y anima otro cadáver del mismo plano de existencia y recupera todos sus puntos de golpe. Mientras el alma no tiene cuerpo, puede usarse un conjuro de Deseo para obligarla a marcharse al más allá y no volver.' },
  { id: 'revenant', kind: 'traits', i: 3, field: 'desc',
    es: 'El revenante conoce la distancia y la dirección de cualquier criatura contra la que busca venganza, incluso si esta se encuentra en un plano de existencia distinto.' },
  { id: 'revenant', kind: 'actions', i: 1, field: 'desc',
    es: 'Ataque con arma cuerpo a cuerpo: +7 para acertar, alcance 5 ft., un objetivo. Impacto: 11 (2d6 + 4) de daño contundente. Si el objetivo es una criatura contra la que el revenante ha jurado venganza, recibe 14 (4d6) de daño contundente adicional. En lugar de infligir daño, el revenante puede agarrar al objetivo (escapar CD 14) siempre que este sea Grande o más pequeño.' },
  { id: 'revenant', kind: 'actions', i: 2, field: 'desc',
    es: 'El revenante elige como objetivo a una criatura que pueda ver a 30 ft. o menos y contra la que haya jurado venganza. El objetivo debe hacer una tirada de salvación de Sabiduría con CD 15. Si falla, queda paralizado hasta que el revenante le inflija daño o hasta el final del siguiente turno del revenante. Cuando termina la parálisis, el objetivo queda asustado del revenante durante 1 minuto. El objetivo asustado puede repetir la tirada de salvación al final de cada uno de sus turnos, con desventaja si puede ver al revenante, y librarse de la condición si la supera.' },
]);

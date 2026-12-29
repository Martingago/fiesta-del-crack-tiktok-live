// Invitados de relleno: cuando el directo tiene poca gente, aparecen comentarios inventados
// para que la cola se mueva y el público vea cómo funciona el juego. Siempre van marcados con 🤖.

const FIRST = ['pepe', 'lauri', 'dani', 'marta', 'kevin', 'yoli', 'manu', 'paula', 'javi', 'nerea', 'toni', 'iker', 'sofi', 'rafa', 'carmen', 'brayan',
  'lucia', 'mario', 'andrea', 'paco', 'vane', 'chema', 'irene', 'alex', 'noelia', 'quique', 'tere', 'hugo', 'aitana', 'fermin', 'loli', 'ruben'];
const NOUN = ['croqueta', 'gamba', 'tortilla', 'flamenco', 'patata', 'calamar', 'chorizo', 'sardina', 'bocata', 'churro', 'mojito', 'paella',
  'pollo', 'gato', 'cabra', 'pato', 'lince', 'dj', 'fiestero', 'bailongo', 'reggaeton', 'karaoke', 'siesta', 'turron'];
const ADJ = ['loco', 'feliz', 'random', 'salao', 'fino', 'pro', 'real', 'oficial', 'de_barrio', 'top', 'turbo', 'mega'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function randomUsername() {
  const n = Math.floor(Math.random() * 99) + 1;
  const styles = [
    () => `${pick(FIRST)}_${pick(NOUN)}${n}`,
    () => `${pick(FIRST)}${pick(FIRST)}.${n}`,
    () => `xX_${pick(FIRST)}_Xx`,
    () => `el${pick(NOUN)}${pick(ADJ)}`,
    () => `${pick(FIRST)}.${pick(ADJ)}`,
    () => `${pick(NOUN)}_${pick(ADJ)}_${2000 + (n % 25)}`,
    () => `${pick(FIRST)}${'aeio'[n % 4].repeat(2 + (n % 3))}`,
  ];
  return pick(styles)().slice(0, 24);
}

const EXCUSES = [
  'Traigo una piñata con forma de mi ex',
  'Soy el único que sabe dónde está el enchufe de los altavoces',
  'Traigo 40 kilos de croquetas de mi abuela',
  'Sé hacer trompos con un carrito del Mercadona',
  'Puedo traducir lo que dice el DJ alienígena',
  'Soy el primo del cumpleañero. Bueno, de un amigo suyo. Bueno, le vi una vez',
  'Bailo la macarena hacia atrás',
  'Traigo hielo. Mucho hielo. Demasiado hielo',
  'Soy fontanero, y con 300 personas el váter no aguanta',
  'Me sé la letra entera de todas las canciones del verano',
  'Traigo una tortilla con cebolla y sin cebolla, para que no haya peleas',
  'Puedo hacer de DJ si el alien se va al baño',
  'Soy experta en sacar fotos donde todos salen bien',
  'Traigo mi propia bola de discoteca',
  'Sé imitar a una gaviota a la perfección',
  'Vengo con mi abuela, que baila mejor que todos',
  'Traigo un karaoke y cero vergüenza',
  'Soy el que avisa cuando llegan los vecinos',
  'Tengo un perro que sabe hacer el moonwalk',
  'Traigo la tarta. Bueno, la tarta me trae a mí',
  'Puedo inflar globos con la nariz',
  'Soy campeona de piedra, papel o tijera de mi barrio',
  'Traigo una máquina de pompas gigante',
  'Me sé el número del mejor sitio de pizzas a domicilio',
  'Soy el que pone las canciones lentas en el momento justo',
  'Traigo confeti suficiente para tres cumpleaños',
  'Sé hacer malabares con churros',
  'Puedo aparcar el coche de los trompos sin rayarlo',
  'Traigo patatas fritas de las caras',
  'Soy el que se acuerda de los nombres de todo el mundo',
  'Llevo el chándal de los domingos, que es mi ropa de gala',
  'Traigo un altavoz que suena más que el del DJ',
  'Puedo contar chistes malos durante tres horas seguidas',
  'Soy profesional del baile del robot',
  'Traigo la lista de canciones prohibidas para que nadie las ponga',
  'Me ofrezco a vigilar al tigre toda la noche',
  'Traigo un cortacésped por si alguien quiere bailar en el jardín',
  'Soy notario: puedo dar fe de que esta fiesta fue legendaria',
  'Traigo un cubo de palomitas para ver a la gente que echas',
  'Sé hacer tortilla de patatas a ciegas',
  'Me sé todos los pasos de la coreografía de Aserejé',
  'Soy electricista, y esas luces no tienen pinta de aguantar',
  'Traigo un acordeón y un repertorio de pasodobles',
  'Puedo organizar una conga de 200 personas en tres minutos',
  'Soy el campeón de mi pueblo de lanzamiento de hueso de aceituna',
  'Traigo bocadillos de calamares para todos',
  'Tengo una furgoneta con altavoces en el techo',
  'Sé decir feliz cumpleaños en catorce idiomas',
  'Traigo mi colección de gafas de sol con luces',
  'Puedo hacer de fotógrafo de boda, pero de fiesta',
  'Soy profesora de sevillanas y traigo a mis alumnas',
  'Traigo un photocall hecho por mí con cartón y amor',
  'Sé abrir botellas con cualquier cosa menos con abridor',
  'Mi abuelo hace magia con cartas y se viene',
  'Traigo turrón en pleno verano, porque yo no sigo normas',
  'Puedo cantar el cumpleaños feliz con voz de ópera',
  'Soy el que recoge los vasos sin que nadie se lo pida',
  'Traigo una máquina de granizados',
  'Me sé todos los chistes de Chiquito de memoria',
  'Traigo una barbacoa portátil y tres kilos de pinchos',
  'Sé hacer el pino puente mientras como un churro',
  'Soy socorrista titulado, por si la noche se complica',
  'Traigo una pancarta con el nombre del cumpleañero mal escrito',
  'Puedo hacer que el WiFi llegue hasta el jardín',
  'Sé bailar breakdance con chancletas',
  'Traigo trescientos globos ya inflados en el coche',
];
// Excusas flojas: las usan sobre todo los invitados que van a ser rechazados
const LAME = [
  'Quiero entrar porfa', 'Hola', 'Déjame pasar que hace frío', 'Soy muy majo, de verdad', 'Mi madre me deja',
  'He venido andando desde lejos', 'Traigo ganas', 'Me aburro en mi casa', 'Soy amigo del amigo del DJ',
  'Traigo una bolsa de pipas', 'Ya he estado en fiestas antes', 'Porque sí', 'Tengo 5 euros y un chicle',
  'Mi perro no me deja dormir, así que vengo', 'Sé hacer la croqueta. Bueno, comerla', 'Vengo a mirar',
  'Prometo no tocar nada', 'Me he puesto colonia', 'Traigo un vaso vacío', 'Es que me lo han contado y quiero verlo',
  'Déjame entrar y luego vemos', 'Soy buena gente, pregunta a mi madre', 'Mi signo es Leo', 'Es mi cumpleaños también. Más o menos',
  'He visto la fiesta en TikTok', 'Llevo zapatos nuevos', 'Me han dicho que hay comida gratis', 'Vengo solo a usar el baño',
  'Venga, hombre, no seas así', 'Traigo una servilleta', 'Mañana madrugo, pero un ratito', 'Conozco al primo de alguien',
  'No tengo nada pero tengo mucha ilusión', 'Pago con Bizum', 'Hoy no he hecho nada en todo el día',
];
const OBJ = ['una guitarra desafinada', 'un flotador con forma de unicornio', 'veinte pizzas', 'una máquina de humo', 'un megáfono',
  'mi colección de gorras', 'un pollo de goma', 'una tarta de tres pisos', 'una nevera portátil llena de zumo', 'luces de Navidad',
  'una piscina hinchable extra', 'un trombón', 'una mesa de ping-pong', 'un saco de confeti', 'una cabra de peluche gigante',
  'un cañón de espuma', 'una paella para cincuenta', 'una bola de espejos de segunda mano', 'unas maracas', 'un toro mecánico'];
const BECAUSE = ['porque esta fiesta lo necesita', 'y no pienso compartirlo', 'para animar la cola', 'por si el DJ se aburre',
  'que me lo regaló mi tía', 'y sé usarlo regular', 'para cuando llegue la policía', 'y es de segunda mano',
  'y lo he traído en el autobús', 'porque mi psicólogo dice que socialice', 'y tiene garantía', 'que lo encontré en un rastro',
  'y no me preguntes cómo', 'para impresionar al cumpleañero'];

// "Bolsa" barajada: saca elementos sin repetir hasta agotarla, luego la vuelve a barajar
// (sin que el primero de la nueva vuelta sea el último de la anterior).
export function bag(list, random = Math.random) {
  let items = [];
  let last;
  return () => {
    if (!items.length) {
      items = [...list];
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      if (items.length > 1 && items.at(-1) === last) items.unshift(items.pop());
    }
    last = items.pop();
    return last;
  };
}
const nextGood = bag(EXCUSES);
const nextLame = bag(LAME);
const nextObj = bag(OBJ);
const nextBecause = bag(BECAUSE);

// kind: 'buena' | 'floja'. No repite ninguna excusa hasta haber usado todas las de su lista.
export function randomExcuse(kind = 'buena') {
  if (kind === 'floja') return nextLame();
  return Math.random() < 0.7 ? nextGood() : `Traigo ${nextObj()} ${nextBecause()}`;
}

// Programa los invitados de relleno según los ajustes: { enabled, perMinute, mode: 'vacia' | 'minimo', acceptRate }
// El resultado de cada uno se sortea antes (acceptRate %): la IA solo pone la frase del portero.
export function createBots({ game, getConfig, tickMs = 1000 }) {
  let last = 0;
  let n = 0;
  const timer = setInterval(() => {
    const c = getConfig();
    if (!c?.enabled || game.paused) return;
    const hype = game.hypeActive?.() ? game.hypeCfg : null;
    const interval = 60000 / Math.max(1, c.perMinute) / (hype?.speed ?? 1);
    const needed = c.mode === 'minimo' ? game.queue.length < 3 : game.queue.length === 0;
    if (!needed || Date.now() - last < interval) return;
    last = Date.now();
    const accept = Math.random() * 100 < Math.min(95, (c.acceptRate ?? 30) + (hype?.boost ?? 0));
    // Los rechazados suelen traer una excusa floja (así el "no" parece merecido); a veces una buena, para sorprender
    const kind = accept ? 'buena' : Math.random() < 0.75 ? 'floja' : 'buena';
    game.addComment({ userId: `bot-${Date.now()}-${n++}`, name: randomUsername(), comment: randomExcuse(kind), bot: true, verdict: accept });
  }, tickMs);
  timer.unref?.();
  return { stop: () => clearInterval(timer) };
}

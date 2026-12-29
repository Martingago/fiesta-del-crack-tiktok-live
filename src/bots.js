// Invitados de relleno: cuando el directo tiene poca gente, aparecen comentarios inventados
// para que la cola se mueva y el público vea cómo funciona el juego. Siempre van marcados con 🤖.

const FIRST = ['pepe', 'lauri', 'dani', 'marta', 'kevin', 'yoli', 'manu', 'paula', 'javi', 'nerea', 'toni', 'iker', 'sofi', 'rafa', 'carmen', 'brayan',
  'lucia', 'mario', 'andrea', 'paco', 'vane', 'chema', 'irene', 'alex', 'noelia', 'quique', 'tere', 'hugo', 'aitana', 'fermin', 'loli', 'ruben'];
const NOUN = ['croqueta', 'gamba', 'tortilla', 'flamenco', 'patata', 'calamar', 'chorizo', 'sardina', 'bocata', 'churro', 'mojito', 'paella',
  'pollo', 'gato', 'cabra', 'pato', 'tigre', 'dj', 'fiestero', 'bailongo', 'reggaeton', 'karaoke', 'siesta', 'turron'];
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
  'Traigo un flotador para el tigre, que el suyo pierde aire',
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
  'Vengo disfrazado de tigre para que el de la piscina no esté solo',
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
];
// Excusas flojas: las usan sobre todo los invitados que van a ser rechazados
const LAME = [
  'Quiero entrar porfa', 'Hola', 'Déjame pasar que hace frío', 'Soy muy majo, de verdad', 'Mi madre me deja',
  'He venido andando desde lejos', 'Traigo ganas', 'Me aburro en mi casa', 'Soy amigo del amigo del DJ',
  'Traigo una bolsa de pipas', 'Ya he estado en fiestas antes', 'Porque sí', 'Tengo 5 euros y un chicle',
  'Mi perro no me deja dormir, así que vengo', 'Sé hacer la croqueta. Bueno, comerla', 'Vengo a mirar',
  'Prometo no tocar nada', 'Me he puesto colonia', 'Traigo un vaso vacío', 'Es que me lo han contado y quiero verlo',
];
const OBJ = ['una guitarra desafinada', 'un flotador con forma de unicornio', 'veinte pizzas', 'una máquina de humo', 'un megáfono',
  'mi colección de gorras', 'un pollo de goma', 'una tarta de tres pisos', 'una nevera portátil llena de zumo', 'luces de Navidad', 'una piscina hinchable extra'];
const BECAUSE = ['porque esta fiesta lo necesita', 'y no pienso compartirlo', 'para animar al tigre', 'por si el DJ se aburre',
  'que me lo regaló mi tía', 'y sé usarlo regular', 'para cuando llegue la policía', 'y es de segunda mano'];

let recent = [];
// kind: 'buena' | 'floja'
export function randomExcuse(kind = 'buena') {
  let text;
  do {
    text = kind === 'floja' ? pick(LAME) : Math.random() < 0.65 ? pick(EXCUSES) : `Traigo ${pick(OBJ)} ${pick(BECAUSE)}`;
  } while (recent.includes(text) && recent.length < 20);
  recent = [text, ...recent].slice(0, 15);
  return text;
}

// Programa los invitados de relleno según los ajustes: { enabled, perMinute, mode: 'vacia' | 'minimo', acceptRate }
// El resultado de cada uno se sortea antes (acceptRate %): la IA solo pone la frase del portero.
export function createBots({ game, getConfig, tickMs = 1000 }) {
  let last = 0;
  let n = 0;
  const timer = setInterval(() => {
    const c = getConfig();
    if (!c?.enabled || game.paused) return;
    const interval = 60000 / Math.max(1, c.perMinute);
    const needed = c.mode === 'minimo' ? game.queue.length < 3 : game.queue.length === 0;
    if (!needed || Date.now() - last < interval) return;
    last = Date.now();
    const accept = Math.random() * 100 < (c.acceptRate ?? 30);
    // Los rechazados suelen traer una excusa floja (así el "no" parece merecido); a veces una buena, para sorprender
    const kind = accept ? 'buena' : Math.random() < 0.75 ? 'floja' : 'buena';
    game.addComment({ userId: `bot-${Date.now()}-${n++}`, name: randomUsername(), comment: randomExcuse(kind), bot: true, verdict: accept });
  }, tickMs);
  timer.unref?.();
  return { stop: () => clearInterval(timer) };
}

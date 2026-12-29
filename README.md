# La fiesta del Crack 🎂🕺

Juego para directos de TikTok. Es el cumpleaños del anfitrión y la fiesta en su mansión está a reventar. En la puerta, el Toni, un portero con IA harto de su vida, decide con humor picante y negro quién entra según lo que cada espectador comenta que aporta a la fiesta. Los aceptados entran por la alfombra roja y se quedan bailando; los rechazados acaban en el contenedor.

Todo funciona dentro de la app: la IA y las voces se descargan desde el propio programa y no hace falta instalar nada más. El nombre del anfitrión se cambia en Ajustes: cada streamer pone el suyo («La fiesta de Marta»).

![captura](captura.png)

## Para streamers

**Requisitos:** Windows 10 u 11 de 64 bits, 8 GB de RAM y unos 4 GB libres. Con tarjeta gráfica el portero contesta más rápido, pero no es obligatoria.

1. Instala `LaFiestaDelCrack-Setup.exe`. Si Windows muestra «Windows protegió su PC», pulsa **Más información → Ejecutar de todas formas** (la app es gratuita y no está firmada).
2. Al abrirla por primera vez aparece **Ajustes**:
   - Pulsa **Descargar todo lo recomendado** (IA y 4 voces, unos 2,8 GB; solo la primera vez).
   - Escribe el **anfitrión** de la fiesta y tu **usuario de TikTok**, y pulsa **Guardar**.
3. Se abren dos ventanas:
   - **Escena**: la que ve tu público. En TikTok LIVE Studio añade esa ventana como fuente o usa un enlace a `http://localhost:3000`.
   - **Panel**: el tuyo. Ves el chat con el motivo de cada descarte, puedes pausar, quitar a gente de la cola, decidir tú (modo manual) o forzar el aforo completo.
4. Empieza el directo. Mientras no tengas la IA o las voces, el juego funciona igual, con frases fijas y la voz del ordenador.

**Normas de TikTok:** sal en cámara o habla tú, porque un directo que solo maneja la IA puede quedarse sin monetización o restringido. La pantalla ya indica que el portero es una IA y que los personajes son ficticios.

## Compilar el instalador

Necesitas Windows con [Node.js](https://nodejs.org) 22 o superior.

```bash
npm install          # descarga Electron, la IA (node-llama-cpp) y la voz (sherpa-onnx)
npm start            # prueba la app de escritorio
npm run dist         # crea dist\LaFiestaDelCrack-Setup-1.0.0.exe
```

- El instalador **no lleva dentro** el modelo de IA ni las voces: se descargan desde Ajustes. Así pesa unos cientos de MB en vez de varios GB.
- Para que el instalador pese menos, la IA usa **Vulkan** (funciona con gráficas NVIDIA, AMD e Intel) y se excluyen los binarios de CUDA. Para incluirlos, borra la línea `!node_modules/@node-llama-cpp/*cuda*/**` de `package.json` (unos 300 MB más).
- Los datos de cada usuario (ajustes, IA y voces) se guardan en `%APPDATA%\La fiesta del Crack`; menú **Ventanas → Abrir carpeta de datos**.

**Modo desarrollo sin la app** (en el navegador): `npm run web` o `npm run demo` (con comentarios falsos). Ajustes en `http://localhost:3000/ajustes.html`; los datos se guardan en `.\datos`.

**Tests:** `npm test`.

## Ajustes avanzados

- **IA con Ollama:** si ya lo tienes instalado, elige «Ollama» como motor en Ajustes.
- **Otro modelo:** «Otro modelo» acepta una dirección de Hugging Face (`hf:usuario/repositorio:Q4_K_M`) o un archivo `.gguf` de tu PC.
- **Voces externas:** Piper o Kokoro en servidor propio (motor «Servidor Piper externo» o «Kokoro / compatible OpenAI»).
- **Límite de Euler Stream:** la conexión con TikTok la firma un servicio externo con límite gratuito por conexión a internet. Si se alcanza, el juego espera a que se libere y llega la policía a cerrar la fiesta (desactivable). Con una clave gratuita de eulerstream.com el límite va por tu cuenta.
- **Idiomas:** español, inglés, francés y alemán (Ajustes › Idioma del directo). Cambia la pantalla, el portero, las voces (cada idioma tiene las suyas), los invitados de relleno y el vídeo resumen. Los ajustes y el panel siguen en español.
- **Escenarios:** mansión, playa, montaña nevada, desierto y rave underground (Ajustes › Escenario de la fiesta, con vista previa). Cada uno tiene sus elementos locos y el portero sabe dónde está. Para verlos sin cambiar el ajuste: `http://localhost:3000/?entorno=playa&pista=40`.
- **Lo que dice el portero:** se edita en la app (Panel › ✏️ Portero, o menú Ventanas). Cada idioma tiene sus textos: personalidad, tono suave, tono picante y escenario. Tus versiones se guardan en la carpeta de datos (`prompts/<idioma>/`) y «Restaurar el original» las borra. El formato de respuesta y los límites para TikTok los añade siempre la app y no se pueden quitar.

## Estructura

| Carpeta / archivo | Qué hay |
|---|---|
| `electron/main.cjs` | App de escritorio: ventanas Escena y Panel, menú |
| `src/app.js` | Servidor, API y aplicación de ajustes en caliente |
| `src/config.js` | Ajustes (`config.json`) y validación |
| `src/assets.js` | Catálogo y descarga de IA y voces |
| `src/llm-local.js`, `src/tts-local.js` | IA y voz integradas |
| `src/game.js`, `src/judge.js`, `src/tiktok.js`, `src/moderation.js` | Juego, portero, chat y filtros |
| `src/lang/` | Un archivo por idioma: textos de pantalla, excusas de relleno, frases de reserva, filtro y vídeo resumen |
| `src/prompts/<idioma>/` | Textos originales del portero (los que se editan en la app), con un texto por escenario |
| `public/envs/` | Un archivo por escenario: decorado y animaciones propias, sobre los mismos puntos de la cola, la puerta y la pista |
| `public/` | Escena 3D (`index.html`, `scene.js`, `main.js`), `control.html`, `ajustes.html`, `portero.html` |

## Licencia y créditos

Código abierto bajo **AGPL-3.0**, porque usa [TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector), que tiene esa licencia: si repartes la app, publica también su código (por ejemplo en GitHub) bajo la misma licencia.

- Lectura del chat: TikTok-Live-Connector (no oficial; puede dejar de funcionar si TikTok cambia algo).
- IA: [node-llama-cpp](https://github.com/withcatai/node-llama-cpp) y Qwen3 (Apache 2.0).
- Voz: [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) y voces de [Piper](https://github.com/rhasspy/piper); cada voz tiene su propia licencia en su carpeta.

Todos los personajes son ficticios.

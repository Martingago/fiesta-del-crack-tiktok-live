// App de escritorio: arranca el servidor dentro de la propia app y abre dos ventanas,
// la Escena (para capturar en TikTok LIVE Studio) y el Panel (para el presentador).
const { app, BrowserWindow, Menu, shell, dialog, session } = require('electron');

// Sesión propia de TikTok (guarda cookies: si inicias sesión una vez, se recuerda)
const TIKTOK_PARTITION = 'persist:tiktok';

// Lee la sala del directo desde la propia página de TikTok, como lo haría un navegador normal.
// Devuelve { roomId, live } o { roomId: null, reason }.
const READ_ROOM = (user) => `(async () => {
  const user = ${JSON.stringify(String(user).toLowerCase())};
  const read = (id) => { try { return JSON.parse(document.getElementById(id)?.textContent || 'null'); } catch { return null; } };
  const fromInfo = (info, src) => {
    const u = info?.user || {};
    if (!u.uniqueId || u.uniqueId.toLowerCase() !== user) return null;
    const roomId = String(u.roomId || info.liveRoom?.roomId || '');
    const status = info.liveRoom?.status ?? u.status;
    return { roomId, live: roomId ? status === 2 || status === '2' : false, src };
  };
  // 1) Estado incrustado en la página
  const sigi = read('SIGI_STATE') || window.SIGI_STATE;
  let r = fromInfo(sigi?.LiveRoom?.liveRoomUserInfo, 'SIGI_STATE');
  if (r) return r;
  // 2) Consulta firmada por la propia página (TikTok añade sus firmas a window.fetch)
  try {
    const res = await fetch('/api-live/user/room/?aid=1988&app_name=tiktok_web&device_platform=web_pc&sourceType=54&uniqueId=' + encodeURIComponent(user), { credentials: 'include' });
    const j = await res.json();
    r = fromInfo(j?.data, 'api-live');
    if (r) return r;
  } catch {}
  return null;
})()`;

async function resolveRoomId(user, timeoutMs = 25000) {
  const win = new BrowserWindow({ show: false, width: 480, height: 900, webPreferences: { partition: TIKTOK_PARTITION, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  try {
    await win.loadURL(`https://www.tiktok.com/@${encodeURIComponent(user)}/live`).catch(() => {});
    const end = Date.now() + timeoutMs;
    while (Date.now() < end && !win.isDestroyed()) {
      const r = await win.webContents.executeJavaScript(READ_ROOM(user), true).catch(() => null);
      if (r) {
        console.log(`[tiktok] sala de @${user}: ${r.roomId || 'ninguna'} (${r.live ? 'en directo' : 'no está en directo'}, vía ${r.src})`);
        return r;
      }
      await new Promise((res) => setTimeout(res, 1500));
    }
    return { roomId: null, reason: 'la página de TikTok no mostró los datos del directo (¿bloqueo o verificación?)' };
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

// Ventana visible de TikTok para iniciar sesión o pasar una verificación
function openTikTok(user) {
  const win = new BrowserWindow({ width: 480, height: 860, title: 'TikTok', autoHideMenuBar: true, webPreferences: { partition: TIKTOK_PARTITION } });
  win.loadURL(user ? `https://www.tiktok.com/@${encodeURIComponent(user)}/live` : 'https://www.tiktok.com/login');
}
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// El sonido de la escena se reproduce sin tener que hacer clic
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Que la escena no se ralentice cuando su ventana queda detrás de otra (LIVE Studio la sigue capturando)
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let server = null;
  let scene = null;
  let panel = null;
  const icon = path.join(__dirname, '..', 'build', 'icon.png');

  const isLocal = (url) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url);

  function guard(win) {
    // Enlaces externos en el navegador del sistema; los internos se quedan en la app
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (isLocal(url)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, icon } };
      shell.openExternal(url);
      return { action: 'deny' };
    });
    win.webContents.on('will-navigate', (e, url) => {
      if (!isLocal(url)) {
        e.preventDefault();
        shell.openExternal(url);
      }
    });
  }

  function openScene() {
    if (scene && !scene.isDestroyed()) return scene.focus();
    scene = new BrowserWindow({
      width: 540,
      height: 960,
      minWidth: 270,
      minHeight: 480,
      title: 'Escena',
      backgroundColor: '#05030f',
      autoHideMenuBar: true,
      icon,
      webPreferences: { backgroundThrottling: false },
    });
    scene.setAspectRatio(9 / 16);
    scene.loadURL(`${server.url}/?app=1`);
    scene.on('page-title-updated', (e) => {
      e.preventDefault();
      scene.setTitle(`Escena · ${scene.webContents.getTitle()}`);
    });
    guard(scene);
  }

  function openPanel(page) {
    if (panel && !panel.isDestroyed()) {
      if (page) panel.loadURL(`${server.url}/${page}`);
      return panel.focus();
    }
    panel = new BrowserWindow({ width: 820, height: 940, title: 'Panel', backgroundColor: '#14111f', autoHideMenuBar: true, icon });
    panel.loadURL(`${server.url}/${page || 'control.html'}`);
    guard(panel);
    // Al cerrar el panel se cierra la app entera
    panel.on('closed', () => app.quit());
  }

  function menu() {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      {
        label: 'Ventanas',
        submenu: [
          { label: 'Escena', click: openScene },
          { label: 'Panel del presentador', click: () => openPanel('control.html') },
          { label: 'Ajustes', click: () => openPanel('ajustes.html') },
          { label: 'Lo que dice el portero', click: () => openPanel('portero.html') },
          { type: 'separator' },
          { label: 'Abrir TikTok (iniciar sesión)', click: () => openTikTok() },
          { label: 'Abrir carpeta de datos', click: () => shell.openPath(app.getPath('userData')) },
          { label: 'Abrir resúmenes de las noches', click: () => shell.openPath(path.join(app.getPath('videos'), 'La fiesta del Crack')) },
          { type: 'separator' },
          { role: 'quit', label: 'Salir' },
        ],
      },
      { label: 'Ver', submenu: [{ role: 'reload', label: 'Recargar' }, { role: 'togglefullscreen', label: 'Pantalla completa' }, { role: 'toggleDevTools', label: 'Herramientas de desarrollo' }] },
    ]));
  }

  app.on('second-instance', () => openPanel());

  app.whenReady().then(async () => {
    // La escena graba su propio contenido para el resumen de la noche (sin preguntar y sin capturar nada más)
    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
      if (scene && !scene.isDestroyed() && request.frame && isLocal(request.frame.url)) return callback({ video: request.frame });
      callback({});
    });
    try {
      const { startApp } = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'app.js')).href);
      server = await startApp({
        dataDir: app.getPath('userData'), port: 3000, logChat: true, resolveRoomId, openTikTok,
        summaryDir: path.join(app.getPath('videos'), 'La fiesta del Crack'), // resúmenes en la carpeta Vídeos
        openFolder: (dir) => shell.openPath(dir),
      });
    } catch (err) {
      dialog.showErrorBox('No se pudo arrancar', String(err?.stack || err));
      app.quit();
      return;
    }
    menu();
    const s = server.setup();
    openPanel(s.aiReady && s.voicesReady && s.tiktokReady ? 'control.html' : 'ajustes.html');
    openScene();
  });

  app.on('before-quit', async (e) => {
    if (!server) return;
    e.preventDefault();
    const srv = server;
    server = null;
    await Promise.race([srv.close(), new Promise((r) => setTimeout(r, 3000))]);
    app.exit(0);
  });
}

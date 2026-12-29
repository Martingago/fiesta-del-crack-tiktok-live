// App de escritorio: arranca el servidor dentro de la propia app y abre dos ventanas,
// la Escena (para capturar en TikTok LIVE Studio) y el Panel (para el presentador).
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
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
          { type: 'separator' },
          { label: 'Abrir carpeta de datos', click: () => shell.openPath(app.getPath('userData')) },
          { type: 'separator' },
          { role: 'quit', label: 'Salir' },
        ],
      },
      { label: 'Ver', submenu: [{ role: 'reload', label: 'Recargar' }, { role: 'togglefullscreen', label: 'Pantalla completa' }, { role: 'toggleDevTools', label: 'Herramientas de desarrollo' }] },
    ]));
  }

  app.on('second-instance', () => openPanel());

  app.whenReady().then(async () => {
    try {
      const { startApp } = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'app.js')).href);
      server = await startApp({ dataDir: app.getPath('userData'), port: 3000, logChat: true });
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

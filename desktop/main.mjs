/**
 * The download: the finished game in a window of its own. It brings a browser
 * along (Electron), so that it looks and runs alike everywhere, and it never goes
 * online. Everything it shows lies in `game`, next to this file. `npm run desktop`
 * packs all of it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { app, BrowserWindow, Menu, net, protocol, session } from 'electron';

/** An address of its own. The page finds its saves again under it, and knows by it that there is no browser around. */
const SCHEME = 'colossus';
const GAME = fileURLToPath(new URL('game', import.meta.url));
/** Behind the pictures while they load, as in web/src/ui/style. */
const INK = '#231a2b';
/** So long a window that has been closed goes on unseen, and after it the program without a window. */
const SAVES_MS = 600;

// Without a usable graphics card the picture is slow, but there is one. Nobody else’s page is ever shown here.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
// If the graphics card starts anew twice in a row, a browser blames the page and gives it no picture any more.
app.commandLine.appendSwitch('disable-domain-blocking-for-3d-apis');
// No name on the internet leads anywhere from here, whoever asks: the browser would like to fetch things for itself.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

/** How the window was left the last time. Not where: the screen it was on may be gone. */
const memory = join(app.getPath('userData'), 'window.json');
function remembered() {
  try {
    return JSON.parse(readFileSync(memory, 'utf8'));
  } catch {
    return { maximized: true };
  }
}

function serve({ url }) {
  const { pathname } = new URL(url);
  // The game asks for its end (web/src/ui/desktop.ts).
  if (pathname === '/quit') {
    window?.close();
    return new Response(null, { status: 204 });
  }
  const file = join(GAME, decodeURIComponent(pathname));
  const inside = relative(GAME, file);
  if (inside.startsWith('..') || isAbsolute(inside)) return new Response(null, { status: 404 });
  return net.fetch(pathToFileURL(file).href);
}

/** @type {BrowserWindow | null} */
let window = null;
/** Counts down to the end. By then the journey has to be saved. */
let leaving = null;

/** Whoever starts it again while it is still saving gets it back. */
function show() {
  clearTimeout(leaving);
  leaving = null;
  if (!window) return open();
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

function open() {
  const { width = 1280, height = 720, maximized, fullScreen } = remembered();
  window = new BrowserWindow({
    width,
    height,
    minWidth: 640,
    minHeight: 360,
    show: false,
    backgroundColor: INK,
    icon: fileURLToPath(new URL('icon.png', import.meta.url)),
    webPreferences: { spellcheck: false },
  });
  if (maximized) window.maximize();
  if (fullScreen) window.setFullScreen(true);
  window.once('ready-to-show', () => window?.show());

  const { webContents } = window;
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Nowhere else, but the game may load itself anew.
  webContents.on('will-navigate', (event) => {
    if (event.url !== webContents.getURL()) event.preventDefault();
  });
  webContents.on('before-input-event', (event, { type, key, alt, isAutoRepeat }) => {
    if (type !== 'keyDown' || isAutoRepeat || !window) return;
    if (key !== 'F11' && !(key === 'Enter' && alt)) return;
    event.preventDefault();
    window.setFullScreen(!window.isFullScreen());
  });

  // A page saves the journey when it is hidden, and once more when it goes (web/src/save/autosave.ts).
  // Whoever closes the window sees it go at once, and the page gets the time for that.
  window.on('close', (event) => {
    if (!window || leaving) return;
    event.preventDefault();
    const { width, height } = window.getNormalBounds();
    const [maximized, fullScreen] = [window.isMaximized(), window.isFullScreen()];
    window.hide();
    leaving = setTimeout(() => window?.close(), SAVES_MS);
    try {
      writeFileSync(memory, JSON.stringify({ width, height, maximized, fullScreen }));
    } catch {
      // A full disk is no reason to stay.
    }
  });
  window.on('closed', () => (window = null));
  void window.loadURL(`${SCHEME}://game/index.html`);
}

// Two at once would write into the same saves.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', show);
  app.on('window-all-closed', () => (leaving = setTimeout(() => app.quit(), SAVES_MS)));
  // No menu, and so none of its keys: Ctrl+R would throw the journey back to the title.
  Menu.setApplicationMenu(null);
  // Not awaited: Electron is only ready once this file has run to its end.
  void app.whenReady().then(() => {
    // It would fetch its dictionaries from the internet.
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setPermissionRequestHandler((_page, _permission, answer) => answer(false));
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
      (_request, answer) => answer({ cancel: true }),
    );
    protocol.handle(SCHEME, serve);
    open();
  });
}

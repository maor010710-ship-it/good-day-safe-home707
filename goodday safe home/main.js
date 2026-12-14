const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const VIDEO_EXTS = new Set(['mp4', 'm4v', 'webm', 'mkv', 'mov']);
const SUB_EXTS = new Set(['srt', 'vtt']);
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);

function getBaseDir() {
  if (!app.isPackaged) return __dirname;
  return process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe'));
}

function getExt(name) {
  return path.extname(name).slice(1).toLowerCase();
}

function ensureDirWithReadme(dirPath, text) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const entries = fs.readdirSync(dirPath);
    if (entries.length === 0) {
      fs.writeFileSync(path.join(dirPath, 'Put your files here.txt'), text, 'utf8');
    }
  } catch (_) {}
}

function walkFiles(dirPath, out) {
  let entries = [];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (_) {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push({ name: entry.name, full });
    }
  }
}

function listMedia() {
  const baseDir = getBaseDir();
  const episodesDir = path.join(baseDir, 'Episodes');
  const mangaDir = path.join(baseDir, 'Manga');

  ensureDirWithReadme(
    episodesDir,
    'Put your NANA episode files (MP4, WebM, MKV, MOV) and matching .srt / .vtt subtitles here.\r\nThey will load automatically whenever you open NANA Sanctuary.\r\n'
  );
  ensureDirWithReadme(
    mangaDir,
    'Put your NANA manga .cbz / .zip / .pdf volumes or chapter image folders here.\r\nThey will load automatically whenever you open NANA Sanctuary.\r\n'
  );

  const videos = [];
  const subs = [];
  const epFiles = [];
  walkFiles(episodesDir, epFiles);

  for (const f of epFiles) {
    const ext = getExt(f.name);
    try {
      if (VIDEO_EXTS.has(ext)) {
        const stat = fs.statSync(f.full);
        videos.push({ name: f.name, size: stat.size, url: pathToFileURL(f.full).href });
      } else if (SUB_EXTS.has(ext)) {
        subs.push({ name: f.name, text: fs.readFileSync(f.full, 'utf8') });
      }
    } catch (_) {}
  }

  const mangaChapters = [];
  let mangaEntries = [];
  try {
    mangaEntries = fs.readdirSync(mangaDir, { withFileTypes: true });
  } catch (_) {}

  const rootImages = [];

  for (const entry of mangaEntries) {
    const full = path.join(mangaDir, entry.name);
    if (entry.isFile()) {
      const ext = getExt(entry.name);
      try {
        const stat = fs.statSync(full);
        if (ext === 'cbz' || ext === 'zip') {
          mangaChapters.push({
            id: 'cbz:' + entry.name + '|' + stat.size,
            title: entry.name.replace(/\.[^.]+$/, ''),
            kind: 'cbz',
            path: full
          });
        } else if (ext === 'pdf') {
          mangaChapters.push({
            id: 'pdf:' + entry.name + '|' + stat.size,
            title: entry.name.replace(/\.[^.]+$/, ''),
            kind: 'pdf',
            pdfUrl: pathToFileURL(full).href
          });
        } else if (IMAGE_EXTS.has(ext)) {
          rootImages.push({ name: entry.name, url: pathToFileURL(full).href });
        }
      } catch (_) {}
    } else if (entry.isDirectory()) {
      const subFiles = [];
      walkFiles(full, subFiles);
      const pages = subFiles
        .filter((f) => IMAGE_EXTS.has(getExt(f.name)))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
        .map((f) => ({ name: f.name, url: pathToFileURL(f.full).href }));

      if (pages.length > 0) {
        mangaChapters.push({
          id: 'img:' + entry.name + '|' + pages.length,
          title: entry.name,
          kind: 'images',
          pages
        });
      }
    }
  }

  if (rootImages.length > 0) {
    rootImages.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    mangaChapters.push({
      id: 'img:Manga Pages|' + rootImages.length,
      title: 'Manga Pages',
      kind: 'images',
      pages: rootImages
    });
  }

  return { episodesDir, mangaDir, videos, subs, mangaChapters };
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 460,
    minHeight: 520,
    title: 'NANA Sanctuary',
    backgroundColor: '#0f0b18',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.handle('media:list', () => listMedia());

ipcMain.handle('media:read-binary', (_event, targetPath) => {
  const mangaDir = path.resolve(getBaseDir(), 'Manga');
  const resolved = path.resolve(String(targetPath || ''));
  if (!resolved.startsWith(mangaDir + path.sep)) {
    throw new Error('Access denied outside Manga folder.');
  }
  return fs.readFileSync(resolved);
});

ipcMain.handle('media:open-folder', (_event, kind) => {
  const baseDir = getBaseDir();
  const folder = path.join(baseDir, kind === 'manga' ? 'Manga' : 'Episodes');
  fs.mkdirSync(folder, { recursive: true });
  return shell.openPath(folder);
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

(function (global) {
  'use strict';

  const Store = global.NanaStore;
  let activeMode = 'anime';

  function setMode(mode) {
    activeMode = mode === 'manga' ? 'manga' : 'anime';
    document.querySelectorAll('.mode-tab').forEach(function (tab) {
      const isMatch = tab.dataset.mode === activeMode;
      tab.classList.toggle('active', isMatch);
      tab.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
    document.getElementById('view-anime').classList.toggle('active', activeMode === 'anime');
    document.getElementById('view-manga').classList.toggle('active', activeMode === 'manga');

    const prefs = Store.readJson(Store.KEYS.ui, {});
    prefs.activeMode = activeMode;
    Store.writeJson(Store.KEYS.ui, prefs);
  }

  function toggleZen(force) {
    const next = typeof force === 'boolean' ? force : !document.body.classList.contains('zen-mode');
    document.body.classList.toggle('zen-mode', next);
    if (next) {
      Store.showToast('Zen mode on — press Z or Esc to exit', 1800);
    }
  }

  async function collectDroppedFiles(dataTransfer) {
    const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];
    const collected = [];

    async function walkEntry(entry, pathPrefix) {
      if (entry.isFile) {
        await new Promise(function (resolve) {
          entry.file(function (file) {
            if (pathPrefix) {
              Object.defineProperty(file, 'webkitRelativePath', {
                value: pathPrefix + file.name,
                configurable: true
              });
            }
            collected.push(file);
            resolve();
          }, resolve);
        });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const readAll = async function () {
          const batch = await new Promise(function (resolve) {
            reader.readEntries(resolve, function () { resolve([]); });
          });
          if (!batch.length) return;
          for (let i = 0; i < batch.length; i++) {
            await walkEntry(batch[i], pathPrefix + entry.name + '/');
          }
          await readAll();
        };
        await readAll();
      }
    }

    const entries = items
      .map(function (it) { return it.webkitGetAsEntry ? it.webkitGetAsEntry() : null; })
      .filter(Boolean);

    if (entries.length) {
      for (let i = 0; i < entries.length; i++) {
        await walkEntry(entries[i], '');
      }
      return collected;
    }

    return Array.from(dataTransfer.files || []);
  }

  function bindDropzone(elementId, onFiles) {
    const zone = document.getElementById(elementId);
    if (!zone) return;

    zone.addEventListener('dragover', function (e) {
      e.preventDefault();
      zone.classList.add('drag-over');
    });
    zone.addEventListener('dragleave', function () {
      zone.classList.remove('drag-over');
    });
    zone.addEventListener('drop', async function (e) {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const files = await collectDroppedFiles(e.dataTransfer);
      onFiles(files);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    global.NanaCustomizer.init();
    global.NanaAnime.init();
    global.NanaManga.init();

    document.querySelectorAll('.mode-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        setMode(tab.dataset.mode);
      });
    });

    document.getElementById('btn-zen').addEventListener('click', function () {
      toggleZen();
    });

    bindDropzone('anime-dropzone', function (files) {
      global.NanaAnime.addFiles(files);
    });
    bindDropzone('manga-dropzone', function (files) {
      global.NanaManga.addFiles(files);
    });

    ['dragover', 'drop'].forEach(function (evt) {
      document.addEventListener(evt, function (e) { e.preventDefault(); });
    });

    document.addEventListener('keydown', function (e) {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        global.NanaCustomizer.closeDrawer();
        if (document.body.classList.contains('zen-mode')) toggleZen(false);
        return;
      }
      if (key === 'z') {
        toggleZen();
        return;
      }

      const handled = activeMode === 'anime'
        ? global.NanaAnime.handleKey(key)
        : global.NanaManga.handleKey(key);

      if (handled) e.preventDefault();
    });

    const savedUi = Store.readJson(Store.KEYS.ui, {});
    setMode(savedUi.activeMode || 'anime');

    if (global.nanaDesktop && global.nanaDesktop.listMedia) {
      global.nanaDesktop.listMedia().then(function (media) {
        if (!media) return;
        global.NanaAnime.addDesktopMedia(media.videos, media.subs);
        global.NanaManga.addDesktopChapters(media.mangaChapters);
      }).catch(function () {});
    }
  });
})(window);

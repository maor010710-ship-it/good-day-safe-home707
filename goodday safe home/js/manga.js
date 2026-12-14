(function (global) {
  'use strict';

  const Store = global.NanaStore;
  const Cbz = global.NanaCbz;

  const prefs = Store.readJson(Store.KEYS.ui, {});
  const state = {
    chapters: [],
    currentIndex: -1,
    pageIndex: 0,
    progress: Store.readJson(Store.KEYS.manga, {}),
    layout: prefs.mangaLayout || 'single',
    direction: prefs.mangaDirection || 'rtl',
    fit: prefs.mangaFit || 'fit-height'
  };

  function el(id) {
    return document.getElementById(id);
  }

  function saveProgress() {
    Store.writeJson(Store.KEYS.manga, state.progress);
  }

  function saveMangaPrefs() {
    const current = Store.readJson(Store.KEYS.ui, {});
    current.mangaLayout = state.layout;
    current.mangaDirection = state.direction;
    current.mangaFit = state.fit;
    Store.writeJson(Store.KEYS.ui, current);
  }

  function renderList() {
    const list = el('manga-list');
    const query = (el('manga-search').value || '').trim().toLowerCase();
    el('manga-count').textContent = state.chapters.length + ' loaded';

    if (!state.chapters.length) {
      list.innerHTML = '<li class="empty-state">Load a NANA manga folder (images grouped by chapter), <code>.cbz</code> / <code>.zip</code> archives, or <code>.pdf</code> volumes.</li>';
      el('manga-progress-summary').textContent = 'No chapter open';
      return;
    }

    list.innerHTML = '';
    let matches = 0;

    state.chapters.forEach(function (ch, idx) {
      if (query && ch.title.toLowerCase().indexOf(query) === -1) return;
      matches++;

      const prog = state.progress[ch.id] || {};
      const total = prog.total || (ch.pages ? ch.pages.length : 0);
      const page = prog.page || 0;
      const pct = ch.kind === 'pdf' ? (idx === state.currentIndex ? 100 : 0) : (total ? Math.min(100, ((page + 1) / total) * 100) : 0);
      const statusText = ch.kind === 'pdf'
        ? 'PDF Volume'
        : (total ? 'Page ' + (page + 1) + ' / ' + total : (ch.kind === 'cbz' ? 'CBZ Archive' : 'Images'));

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'list-item-btn' + (idx === state.currentIndex ? ' active' : '');

      const titleSpan = document.createElement('span');
      titleSpan.className = 'list-item-title';
      titleSpan.textContent = ch.title;
      titleSpan.setAttribute('dir', 'auto');

      const metaSpan = document.createElement('span');
      metaSpan.className = 'list-item-meta';
      metaSpan.innerHTML = '<span></span><span></span>';
      metaSpan.children[0].textContent = statusText;
      metaSpan.children[1].textContent = ch.kind.toUpperCase();

      const track = document.createElement('span');
      track.className = 'progress-track';
      const fill = document.createElement('span');
      fill.className = 'progress-fill';
      fill.style.width = pct + '%';
      track.appendChild(fill);

      btn.appendChild(titleSpan);
      btn.appendChild(metaSpan);
      btn.appendChild(track);
      btn.addEventListener('click', function () {
        openChapter(idx);
      });

      li.appendChild(btn);
      list.appendChild(li);
    });

    if (!matches) {
      list.innerHTML = '<li class="empty-state">No chapters match "' + query.replace(/</g, '&lt;') + '".</li>';
    }
  }

  function renderPages() {
    const pagesEl = el('manga-pages');
    const pdfEl = el('manga-pdf');
    const emptyEl = el('manga-empty');

    if (state.currentIndex < 0) {
      emptyEl.classList.remove('hidden');
      pagesEl.classList.add('hidden');
      pdfEl.classList.add('hidden');
      el('manga-page-indicator').textContent = '0 / 0';
      el('manga-chapter-label').textContent = 'No chapter loaded';
      return;
    }

    const ch = state.chapters[state.currentIndex];
    emptyEl.classList.add('hidden');
    el('manga-chapter-label').textContent = ch.title;

    if (ch.kind === 'pdf') {
      pagesEl.classList.add('hidden');
      pdfEl.classList.remove('hidden');
      if (pdfEl.src !== ch.pdfUrl) pdfEl.src = ch.pdfUrl;
      el('manga-page-indicator').textContent = 'PDF';
      el('manga-progress-summary').textContent = ch.title + ' (PDF)';
      return;
    }

    pdfEl.classList.add('hidden');
    pagesEl.classList.remove('hidden');

    const pages = ch.pages || [];
    if (!pages.length) {
      pagesEl.innerHTML = '<div class="empty-state">No readable images found in this chapter.</div>';
      el('manga-page-indicator').textContent = '0 / 0';
      return;
    }

    state.pageIndex = Math.max(0, Math.min(state.pageIndex, pages.length - 1));
    state.progress[ch.id] = { page: state.pageIndex, total: pages.length };
    saveProgress();

    pagesEl.className = 'manga-pages layout-' + state.layout + ' dir-' + state.direction + ' ' + state.fit;
    pagesEl.innerHTML = '';

    if (state.layout === 'strip') {
      pages.forEach(function (pg, idx) {
        const img = document.createElement('img');
        img.className = 'manga-page-img';
        img.src = pg.url;
        img.alt = ch.title + ' page ' + (idx + 1);
        img.loading = 'lazy';
        pagesEl.appendChild(img);
      });
      el('manga-page-indicator').textContent = pages.length + ' pages';
      el('manga-progress-summary').textContent = ch.title + ' · Strip';
    } else {
      const count = state.layout === 'spread' ? 2 : 1;
      const slice = pages.slice(state.pageIndex, state.pageIndex + count);
      slice.forEach(function (pg, offset) {
        const img = document.createElement('img');
        img.className = 'manga-page-img';
        img.src = pg.url;
        img.alt = ch.title + ' page ' + (state.pageIndex + offset + 1);
        pagesEl.appendChild(img);
      });

      const endPage = Math.min(pages.length, state.pageIndex + slice.length);
      const label = slice.length > 1
        ? (state.pageIndex + 1) + '-' + endPage + ' / ' + pages.length
        : (state.pageIndex + 1) + ' / ' + pages.length;
      el('manga-page-indicator').textContent = label;
      el('manga-progress-summary').textContent = ch.title + ' · ' + label;
    }

    el('manga-dropzone').scrollTop = 0;
    renderList();
  }

  async function openChapter(index) {
    if (index < 0 || index >= state.chapters.length) return;
    state.currentIndex = index;
    const ch = state.chapters[index];

    if (ch.kind === 'cbz' && !ch.pages) {
      Store.showToast('Opening ' + ch.title + '...');
      try {
        if (ch.file) {
          ch.pages = await Cbz.extractCbzImages(ch.file);
        } else if (ch.path && global.nanaDesktop) {
          const bytes = await global.nanaDesktop.readBinary(ch.path);
          ch.pages = await Cbz.extractCbzBuffer(bytes);
        }
      } catch (err) {
        ch.pages = [];
        Store.showToast(err.message || 'Could not extract CBZ archive.', 3600);
      }
    }

    const saved = state.progress[ch.id];
    state.pageIndex = saved && typeof saved.page === 'number' ? saved.page : 0;
    renderPages();
  }

  function stepPage(delta) {
    if (state.currentIndex < 0) return;
    const ch = state.chapters[state.currentIndex];
    if (ch.kind === 'pdf' || !ch.pages || !ch.pages.length) return;
    if (state.layout === 'strip') return;

    const step = state.layout === 'spread' ? 2 : 1;
    const nextIndex = state.pageIndex + (delta * step);

    if (nextIndex < 0) {
      if (state.currentIndex > 0) {
        openChapter(state.currentIndex - 1);
      } else {
        Store.showToast('Already on the first page.');
      }
      return;
    }

    if (nextIndex >= ch.pages.length) {
      if (state.currentIndex < state.chapters.length - 1) {
        openChapter(state.currentIndex + 1);
      } else {
        Store.showToast('Reached the end of loaded chapters.');
      }
      return;
    }

    state.pageIndex = nextIndex;
    renderPages();
  }

  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const archives = [];
    const pdfs = [];
    const folderGroups = {};

    files.forEach(function (f) {
      const ext = Store.getExt(f.name);
      if (ext === 'cbz' || ext === 'zip') {
        archives.push(f);
      } else if (ext === 'pdf') {
        pdfs.push(f);
      } else if (Cbz.isImageName(f.name) || /^image\//.test(f.type)) {
        const rel = f.webkitRelativePath || '';
        const parts = rel ? rel.split('/') : [];
        const folderName = parts.length >= 2 ? parts[parts.length - 2] : 'Manga Pages';
        if (!folderGroups[folderName]) folderGroups[folderName] = [];
        folderGroups[folderName].push(f);
      }
    });

    let added = 0;

    archives.forEach(function (f) {
      const id = 'cbz:' + f.name + '|' + f.size;
      if (!state.chapters.some(function (c) { return c.id === id; })) {
        state.chapters.push({
          id: id,
          title: Store.stripExt(f.name),
          kind: 'cbz',
          file: f,
          pages: null
        });
        added++;
      }
    });

    pdfs.forEach(function (f) {
      const id = 'pdf:' + f.name + '|' + f.size;
      if (!state.chapters.some(function (c) { return c.id === id; })) {
        state.chapters.push({
          id: id,
          title: Store.stripExt(f.name),
          kind: 'pdf',
          file: f,
          pdfUrl: URL.createObjectURL(f)
        });
        added++;
      }
    });

    Object.keys(folderGroups).forEach(function (folderName) {
      const imgs = folderGroups[folderName].slice().sort(function (a, b) {
        return Store.naturalSort(a.name, b.name);
      });
      const id = 'img:' + folderName + '|' + imgs.length;
      if (!state.chapters.some(function (c) { return c.id === id; })) {
        state.chapters.push({
          id: id,
          title: folderName,
          kind: 'images',
          pages: imgs.map(function (f) {
            return { name: f.name, url: URL.createObjectURL(f) };
          })
        });
        added++;
      }
    });

    state.chapters.sort(function (a, b) {
      return Store.naturalSort(a.title, b.title);
    });

    renderList();
    if (state.currentIndex === -1 && state.chapters.length) {
      openChapter(0);
    } else if (added > 0) {
      Store.showToast('Added ' + added + ' manga chapter(s).');
    } else {
      Store.showToast('No supported manga files (.cbz, .zip, .pdf, or images) found.');
    }
  }

  function init() {
    el('manga-pick-files').addEventListener('click', function () { el('manga-file-input').click(); });
    el('manga-hero-pick').addEventListener('click', function () { el('manga-file-input').click(); });
    el('manga-pick-folder').addEventListener('click', function () { el('manga-folder-input').click(); });
    el('manga-hero-folder').addEventListener('click', function () { el('manga-folder-input').click(); });

    el('manga-file-input').addEventListener('change', function (e) {
      addFiles(e.target.files);
      e.target.value = '';
    });
    el('manga-folder-input').addEventListener('change', function (e) {
      addFiles(e.target.files);
      e.target.value = '';
    });

    el('manga-search').addEventListener('input', renderList);
    el('manga-clear-progress').addEventListener('click', function () {
      state.progress = {};
      saveProgress();
      renderList();
      Store.showToast('Manga reading progress cleared.');
    });

    el('manga-layout').value = state.layout;
    el('manga-direction').value = state.direction;
    el('manga-fit').value = state.fit;

    el('manga-layout').addEventListener('change', function () {
      state.layout = this.value;
      saveMangaPrefs();
      renderPages();
    });
    el('manga-direction').addEventListener('change', function () {
      state.direction = this.value;
      saveMangaPrefs();
      renderPages();
    });
    el('manga-fit').addEventListener('change', function () {
      state.fit = this.value;
      saveMangaPrefs();
      renderPages();
    });

    el('manga-prev-page').addEventListener('click', function () { stepPage(-1); });
    el('manga-next-page').addEventListener('click', function () { stepPage(1); });
    el('manga-prev-ch').addEventListener('click', function () {
      if (state.currentIndex > 0) openChapter(state.currentIndex - 1);
    });
    el('manga-next-ch').addEventListener('click', function () {
      if (state.currentIndex < state.chapters.length - 1) openChapter(state.currentIndex + 1);
    });

    el('manga-pages').addEventListener('click', function (e) {
      if (state.layout === 'strip') return;
      const rect = this.getBoundingClientRect();
      const clickedLeft = (e.clientX - rect.left) < rect.width / 2;
      if (state.direction === 'rtl') {
        stepPage(clickedLeft ? 1 : -1);
      } else {
        stepPage(clickedLeft ? -1 : 1);
      }
    });

    renderList();
  }

  function handleKey(key) {
    if (state.currentIndex < 0) return false;
    if (key === 'arrowleft') {
      stepPage(state.direction === 'rtl' ? 1 : -1);
      return true;
    }
    if (key === 'arrowright') {
      stepPage(state.direction === 'rtl' ? -1 : 1);
      return true;
    }
    if (key === ' ') {
      if (state.layout !== 'strip') {
        stepPage(1);
        return true;
      }
    }
    return false;
  }

  function addDesktopChapters(chapters) {
    (chapters || []).forEach(function (ch) {
      if (!state.chapters.some(function (c) { return c.id === ch.id; })) {
        state.chapters.push(ch);
      }
    });
    state.chapters.sort(function (a, b) {
      return Store.naturalSort(a.title, b.title);
    });
    renderList();
    if (state.currentIndex === -1 && state.chapters.length) {
      openChapter(0);
    }
  }

  global.NanaManga = {
    init: init,
    addFiles: addFiles,
    addDesktopChapters: addDesktopChapters,
    handleKey: handleKey
  };
})(window);

(function (global) {
  'use strict';

  const KEYS = {
    anime: 'nana_sanctuary_anime_v1',
    manga: 'nana_sanctuary_manga_v1',
    theme: 'nana_sanctuary_theme_v1',
    ui: 'nana_sanctuary_ui_v1'
  };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) {
      return hrs + ':' + String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
    }
    return mins + ':' + String(secs).padStart(2, '0');
  }

  function naturalSort(a, b) {
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  }

  function stripExt(name) {
    return String(name || '').replace(/\.[^.]+$/, '');
  }

  function getExt(name) {
    const match = /\.([^.]+)$/.exec(String(name || ''));
    return match ? match[1].toLowerCase() : '';
  }

  function showToast(message, durationMs) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.classList.add('hidden');
    }, durationMs || 2600);
  }

  global.NanaStore = {
    KEYS: KEYS,
    readJson: readJson,
    writeJson: writeJson,
    formatTime: formatTime,
    naturalSort: naturalSort,
    stripExt: stripExt,
    getExt: getExt,
    showToast: showToast
  };
})(window);

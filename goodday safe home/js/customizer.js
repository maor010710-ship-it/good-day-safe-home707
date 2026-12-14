(function (global) {
  'use strict';

  const Store = global.NanaStore;

  const PRESETS = {
    'nana-purple': {
      preset: 'nana-purple',
      accent: '#a78bfa',
      bg: '#0f0b18',
      surface: 'glass',
      density: 'comfortable',
      font: 'sans',
      radius: 14,
      glow: 26,
      title: 'NANA',
      subtitle: 'minimalist sanctuary',
      bgImage: '',
      bgDim: 75,
      hideSidebar: false,
      autoplayNext: true
    },
    'midnight-violet': {
      preset: 'midnight-violet',
      accent: '#c084fc',
      bg: '#090612',
      surface: 'glass',
      density: 'compact',
      font: 'sans',
      radius: 10,
      glow: 34,
      title: 'NANA',
      subtitle: '707 midnight',
      bgImage: '',
      bgDim: 75,
      hideSidebar: false,
      autoplayNext: true
    },
    'sakura-plum': {
      preset: 'sakura-plum',
      accent: '#e879f9',
      bg: '#160d1c',
      surface: 'glass',
      density: 'comfortable',
      font: 'serif',
      radius: 18,
      glow: 30,
      title: 'NANA',
      subtitle: 'strawberry glass',
      bgImage: '',
      bgDim: 75,
      hideSidebar: false,
      autoplayNext: true
    },
    'black-stones': {
      preset: 'black-stones',
      accent: '#d4d4d8',
      bg: '#0b0b0d',
      surface: 'flat',
      density: 'compact',
      font: 'mono',
      radius: 4,
      glow: 8,
      title: 'BLAST // NANA',
      subtitle: 'raw minimalist',
      bgImage: '',
      bgDim: 80,
      hideSidebar: false,
      autoplayNext: true
    },
    'daylight-lavender': {
      preset: 'daylight-lavender',
      accent: '#7c3aed',
      bg: '#f5f2ff',
      surface: 'flat',
      density: 'comfortable',
      font: 'sans',
      radius: 12,
      glow: 16,
      title: 'NANA',
      subtitle: 'paper minimalist',
      bgImage: '',
      bgDim: 75,
      hideSidebar: false,
      autoplayNext: true
    }
  };

  let settings = Object.assign({}, PRESETS['nana-purple'], Store.readJson(Store.KEYS.theme, {}));

  function el(id) {
    return document.getElementById(id);
  }

  function hexLuminance(hex) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return 0;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return 'rgba(167, 139, 250, ' + alpha + ')';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function applySettings() {
    const root = document.documentElement;
    const isLight = hexLuminance(settings.bg) > 0.55;

    root.style.setProperty('--bg', settings.bg);
    root.style.setProperty('--accent', settings.accent);
    root.style.setProperty('--accent-soft', hexToRgba(settings.accent, isLight ? 0.14 : 0.18));
    root.style.setProperty('--radius', settings.radius + 'px');
    root.style.setProperty('--glow-opacity', String((settings.glow || 0) / 100));
    root.style.setProperty('--bg-dim', String((settings.bgDim || 75) / 100));

    document.body.dataset.mode = isLight ? 'light' : 'dark';
    document.body.dataset.surface = settings.surface || 'glass';
    document.body.dataset.density = settings.density || 'comfortable';
    document.body.dataset.font = settings.font || 'sans';
    document.body.classList.toggle('hide-sidebar', Boolean(settings.hideSidebar));

    el('brand-title').textContent = settings.title || 'NANA';
    el('brand-subtitle').textContent = settings.subtitle || 'minimalist sanctuary';

    const bgEl = el('custom-bg');
    if (settings.bgImage) {
      bgEl.style.backgroundImage = 'url("' + settings.bgImage.replace(/"/g, '') + '")';
      bgEl.classList.add('has-image');
    } else {
      bgEl.style.backgroundImage = '';
      bgEl.classList.remove('has-image');
    }

    syncForm();
    Store.writeJson(Store.KEYS.theme, settings);
  }

  function syncForm() {
    el('cust-accent').value = settings.accent;
    el('cust-bg').value = settings.bg;
    el('cust-surface').value = settings.surface;
    el('cust-density').value = settings.density;
    el('cust-font').value = settings.font;
    el('cust-radius').value = String(settings.radius);
    el('cust-radius-val').textContent = settings.radius + 'px';
    el('cust-glow').value = String(settings.glow);
    el('cust-glow-val').textContent = settings.glow + '%';
    el('cust-title').value = settings.title;
    el('cust-subtitle').value = settings.subtitle;
    el('cust-bg-dim').value = String(settings.bgDim);
    el('cust-bg-dim-val').textContent = settings.bgDim + '%';
    el('cust-hide-sidebar').checked = Boolean(settings.hideSidebar);
    el('cust-autoplay').checked = settings.autoplayNext !== false;

    Array.from(document.querySelectorAll('.preset-chip')).forEach(function (chip) {
      chip.classList.toggle('active', chip.dataset.preset === settings.preset);
    });
  }

  function openDrawer() {
    el('customizer-backdrop').classList.remove('hidden');
    el('customizer-drawer').classList.remove('hidden');
  }

  function closeDrawer() {
    el('customizer-backdrop').classList.add('hidden');
    el('customizer-drawer').classList.add('hidden');
  }

  function exportTheme() {
    const payload = JSON.stringify(settings, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nana-minimalist-theme.json';
    a.click();
    URL.revokeObjectURL(url);
    Store.showToast('Theme JSON exported.');
  }

  function importTheme(file) {
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const allowedKeys = Object.keys(PRESETS['nana-purple']);
        const next = Object.assign({}, settings);
        allowedKeys.forEach(function (k) {
          if (k in parsed) next[k] = parsed[k];
        });
        settings = next;
        applySettings();
        Store.showToast('Custom minimalist theme imported.');
      } catch (_) {
        Store.showToast('Invalid theme JSON file.');
      }
    };
    reader.readAsText(file);
  }

  function init() {
    el('btn-customize').addEventListener('click', openDrawer);
    el('customizer-close').addEventListener('click', closeDrawer);
    el('customizer-backdrop').addEventListener('click', closeDrawer);

    document.querySelectorAll('.preset-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        const p = PRESETS[chip.dataset.preset];
        if (!p) return;
        const currentBg = settings.bgImage;
        settings = Object.assign({}, p, { bgImage: currentBg });
        applySettings();
      });
    });

    el('cust-accent').addEventListener('input', function () {
      settings.preset = 'custom';
      settings.accent = this.value;
      applySettings();
    });
    el('cust-bg').addEventListener('input', function () {
      settings.preset = 'custom';
      settings.bg = this.value;
      applySettings();
    });
    el('cust-surface').addEventListener('change', function () {
      settings.surface = this.value;
      applySettings();
    });
    el('cust-density').addEventListener('change', function () {
      settings.density = this.value;
      applySettings();
    });
    el('cust-font').addEventListener('change', function () {
      settings.font = this.value;
      applySettings();
    });
    el('cust-radius').addEventListener('input', function () {
      settings.radius = parseInt(this.value, 10) || 0;
      applySettings();
    });
    el('cust-glow').addEventListener('input', function () {
      settings.glow = parseInt(this.value, 10) || 0;
      applySettings();
    });
    el('cust-title').addEventListener('input', function () {
      settings.title = this.value;
      applySettings();
    });
    el('cust-subtitle').addEventListener('input', function () {
      settings.subtitle = this.value;
      applySettings();
    });

    el('cust-bg-pick').addEventListener('click', function () { el('cust-bg-file').click(); });
    el('cust-bg-file').addEventListener('change', function (e) {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        settings.bgImage = String(reader.result || '');
        applySettings();
        Store.showToast('Wallpaper updated.');
      };
      reader.readAsDataURL(f);
    });
    el('cust-bg-clear').addEventListener('click', function () {
      settings.bgImage = '';
      applySettings();
      Store.showToast('Wallpaper removed.');
    });
    el('cust-bg-dim').addEventListener('input', function () {
      settings.bgDim = parseInt(this.value, 10) || 75;
      applySettings();
    });

    el('cust-hide-sidebar').addEventListener('change', function () {
      settings.hideSidebar = this.checked;
      applySettings();
    });
    el('cust-autoplay').addEventListener('change', function () {
      settings.autoplayNext = this.checked;
      applySettings();
    });

    el('cust-export').addEventListener('click', exportTheme);
    el('cust-import').addEventListener('click', function () { el('cust-import-file').click(); });
    el('cust-import-file').addEventListener('change', function (e) {
      const f = e.target.files[0];
      e.target.value = '';
      if (f) importTheme(f);
    });

    el('cust-reset').addEventListener('click', function () {
      settings = Object.assign({}, PRESETS['nana-purple']);
      applySettings();
      Store.showToast('Reset to Nana Purple Minimalist.');
    });

    applySettings();
  }

  global.NanaCustomizer = {
    init: init,
    closeDrawer: closeDrawer,
    getSettings: function () { return settings; }
  };
})(window);

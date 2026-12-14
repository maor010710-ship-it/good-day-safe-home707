(function (global) {
  'use strict';

  const VIDEO_EXTS = ['mp4', 'm4v', 'webm', 'mkv', 'mov'];
  const PLAY_SVG = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
  const VOL_ON_SVG = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>';
  const VOL_OFF_SVG = '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>';

  const Store = global.NanaStore;
  const Subs = global.NanaSubs;

  const state = {
    episodes: [],
    subtitles: {},
    currentIndex: -1,
    progress: Store.readJson(Store.KEYS.anime, {}),
    isSeeking: false,
    lastSavedAt: 0,
    activeTrackUrl: null
  };

  function el(id) {
    return document.getElementById(id);
  }

  function fileKey(file) {
    return file.name + '|' + file.size;
  }

  function saveProgress() {
    Store.writeJson(Store.KEYS.anime, state.progress);
  }

  function updateSummary() {
    const watchedCount = Object.values(state.progress).filter(function (p) {
      return p && p.done;
    }).length;
    const totalGoal = Math.max(47, state.episodes.length);
    el('anime-progress-summary').textContent = watchedCount + ' / ' + totalGoal + ' watched';
  }

  function renderList() {
    const list = el('anime-list');
    const query = (el('anime-search').value || '').trim().toLowerCase();
    el('anime-count').textContent = state.episodes.length + ' loaded';
    updateSummary();

    if (!state.episodes.length) {
      list.innerHTML = '<li class="empty-state">Load your local NANA episode files (MP4, WebM, MKV) and matching .srt / .vtt subtitles.</li>';
      return;
    }

    list.innerHTML = '';
    let matches = 0;

    state.episodes.forEach(function (ep, idx) {
      const title = Store.stripExt(ep.file.name);
      if (query && title.toLowerCase().indexOf(query) === -1) return;
      matches++;

      const prog = state.progress[fileKey(ep.file)] || {};
      const pct = prog.done ? 100 : (prog.d ? Math.min(100, (prog.t / prog.d) * 100) : 0);
      const statusText = prog.done
        ? 'Watched'
        : (prog.t > 5 ? 'Resume ' + Store.formatTime(prog.t) : 'Not started');

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'list-item-btn' + (idx === state.currentIndex ? ' active' : '');

      const titleSpan = document.createElement('span');
      titleSpan.className = 'list-item-title';
      titleSpan.textContent = title;
      titleSpan.setAttribute('dir', 'auto');

      const metaSpan = document.createElement('span');
      metaSpan.className = 'list-item-meta';
      const hasSub = Boolean(state.subtitles[Store.stripExt(ep.file.name).toLowerCase()]);
      metaSpan.innerHTML = '<span></span><span></span>';
      metaSpan.children[0].textContent = statusText;
      metaSpan.children[1].textContent = hasSub ? 'SUB' : '';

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
        playEpisode(idx);
      });

      li.appendChild(btn);
      list.appendChild(li);
    });

    if (!matches) {
      list.innerHTML = '<li class="empty-state">No episodes match "' + query.replace(/</g, '&lt;') + '".</li>';
    }
  }

  function loadSubtitleTrack() {
    const video = el('anime-video');
    Array.from(video.querySelectorAll('track')).forEach(function (t) { t.remove(); });
    if (state.activeTrackUrl) {
      URL.revokeObjectURL(state.activeTrackUrl);
      state.activeTrackUrl = null;
    }
    if (state.currentIndex < 0) return;

    const baseName = Store.stripExt(state.episodes[state.currentIndex].file.name).toLowerCase();
    const vttText = state.subtitles[baseName];
    if (!vttText) return;

    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = 'Subtitles';
    track.srclang = 'en';
    track.default = true;
    state.activeTrackUrl = Subs.createVttBlobUrl(vttText);
    track.src = state.activeTrackUrl;
    video.appendChild(track);
  }

  function playEpisode(index) {
    if (index < 0 || index >= state.episodes.length) return;
    state.currentIndex = index;
    const ep = state.episodes[index];
    const video = el('anime-video');
    const prog = state.progress[fileKey(ep.file)] || {};

    el('anime-empty').classList.add('hidden');
    video.classList.remove('hidden');

    video.dataset.epUrl = ep.url;
    video.src = ep.url;
    loadSubtitleTrack();
    video.playbackRate = parseFloat(el('ctrl-speed').value) || 1;

    video.onloadedmetadata = function () {
      el('time-total').textContent = Store.formatTime(video.duration);
      if (prog.t > 5 && !prog.done && prog.t < video.duration - 10) {
        video.currentTime = prog.t;
      }
    };

    video.play().catch(function () {});
    el('now-playing').textContent = Store.stripExt(ep.file.name);
    renderList();
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const videos = [];
    const subFiles = [];

    files.forEach(function (f) {
      const ext = Store.getExt(f.name);
      if (ext === 'srt' || ext === 'vtt') {
        subFiles.push(f);
      } else if (/^video\//.test(f.type) || VIDEO_EXTS.includes(ext)) {
        videos.push(f);
      }
    });

    const activeUrl = el('anime-video').dataset.epUrl;

    videos.forEach(function (f) {
      if (!state.episodes.some(function (x) { return fileKey(x.file) === fileKey(f); })) {
        state.episodes.push({ file: f, url: URL.createObjectURL(f) });
      }
    });

    state.episodes.sort(function (a, b) {
      return Store.naturalSort(a.file.name, b.file.name);
    });

    for (let i = 0; i < subFiles.length; i++) {
      try {
        const sub = subFiles[i];
        const vtt = await Subs.parseSubtitleFile(sub);
        state.subtitles[Store.stripExt(sub.name).toLowerCase()] = vtt;
      } catch (_) {}
    }

    if (state.currentIndex > -1 && activeUrl) {
      state.currentIndex = state.episodes.findIndex(function (x) { return x.url === activeUrl; });
      loadSubtitleTrack();
    }

    renderList();

    if (state.currentIndex === -1 && state.episodes.length) {
      playEpisode(0);
    } else if (videos.length || subFiles.length) {
      Store.showToast('Added ' + videos.length + ' video(s), ' + subFiles.length + ' subtitle(s)');
    } else {
      Store.showToast('No supported video or subtitle files found.');
    }
  }

  function syncPlayIcon() {
    const video = el('anime-video');
    el('ctrl-play').innerHTML = video.paused ? PLAY_SVG : PAUSE_SVG;
  }

  function syncMuteIcon() {
    const video = el('anime-video');
    el('ctrl-mute').innerHTML = video.muted ? VOL_OFF_SVG : VOL_ON_SVG;
  }

  function init() {
    const video = el('anime-video');
    const seek = el('seek-bar');

    el('anime-pick-files').addEventListener('click', function () { el('anime-file-input').click(); });
    el('anime-hero-pick').addEventListener('click', function () { el('anime-file-input').click(); });
    el('anime-pick-folder').addEventListener('click', function () { el('anime-folder-input').click(); });
    el('anime-hero-folder').addEventListener('click', function () { el('anime-folder-input').click(); });

    el('anime-file-input').addEventListener('change', function (e) {
      addFiles(e.target.files);
      e.target.value = '';
    });
    el('anime-folder-input').addEventListener('change', function (e) {
      addFiles(e.target.files);
      e.target.value = '';
    });

    el('ctrl-sub').addEventListener('click', function () {
      if (state.currentIndex < 0) {
        Store.showToast('Load an episode first to attach subtitles.');
        return;
      }
      el('anime-sub-input').click();
    });

    el('anime-sub-input').addEventListener('change', async function (e) {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f || state.currentIndex < 0) return;
      try {
        const vtt = await Subs.parseSubtitleFile(f);
        const key = Store.stripExt(state.episodes[state.currentIndex].file.name).toLowerCase();
        state.subtitles[key] = vtt;
        loadSubtitleTrack();
        renderList();
        Store.showToast('Subtitles attached: ' + f.name);
      } catch (err) {
        Store.showToast(err.message);
      }
    });

    el('anime-search').addEventListener('input', renderList);
    el('anime-clear-progress').addEventListener('click', function () {
      state.progress = {};
      saveProgress();
      renderList();
      Store.showToast('Anime watch progress cleared.');
    });

    el('ctrl-play').addEventListener('click', function () {
      if (state.currentIndex < 0) return;
      video.paused ? video.play() : video.pause();
    });
    el('ctrl-prev').addEventListener('click', function () {
      if (state.currentIndex < 0) return;
      if (video.currentTime > 5) video.currentTime = 0;
      else if (state.currentIndex > 0) playEpisode(state.currentIndex - 1);
    });
    el('ctrl-next').addEventListener('click', function () {
      if (state.currentIndex < state.episodes.length - 1) playEpisode(state.currentIndex + 1);
      else Store.showToast('Reached the last loaded episode.');
    });
    el('ctrl-back').addEventListener('click', function () {
      video.currentTime = Math.max(0, video.currentTime - 10);
    });
    el('ctrl-fwd').addEventListener('click', function () {
      video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
    });
    el('ctrl-speed').addEventListener('change', function () {
      video.playbackRate = parseFloat(this.value) || 1;
    });
    el('ctrl-mute').addEventListener('click', function () {
      video.muted = !video.muted;
      syncMuteIcon();
    });
    el('ctrl-fs').addEventListener('click', function () {
      const frame = el('anime-dropzone');
      if (document.fullscreenElement) document.exitFullscreen();
      else if (frame.requestFullscreen) frame.requestFullscreen();
    });

    seek.addEventListener('input', function () {
      state.isSeeking = true;
      if (video.duration) {
        const target = (parseFloat(seek.value) / 1000) * video.duration;
        el('time-current').textContent = Store.formatTime(target);
      }
    });
    seek.addEventListener('change', function () {
      if (video.duration) {
        video.currentTime = (parseFloat(seek.value) / 1000) * video.duration;
      }
      state.isSeeking = false;
    });

    video.addEventListener('play', syncPlayIcon);
    video.addEventListener('pause', function () {
      syncPlayIcon();
      if (state.currentIndex >= 0) {
        const k = fileKey(state.episodes[state.currentIndex].file);
        state.progress[k] = {
          t: video.currentTime,
          d: video.duration,
          done: (state.progress[k] || {}).done || false
        };
        saveProgress();
        renderList();
      }
    });

    video.addEventListener('timeupdate', function () {
      el('time-current').textContent = Store.formatTime(video.currentTime);
      if (!state.isSeeking && video.duration) {
        seek.value = String(Math.round((video.currentTime / video.duration) * 1000));
      }
      if (state.currentIndex >= 0 && Date.now() - state.lastSavedAt >= 2000) {
        state.lastSavedAt = Date.now();
        const k = fileKey(state.episodes[state.currentIndex].file);
        state.progress[k] = {
          t: video.currentTime,
          d: video.duration,
          done: (state.progress[k] || {}).done || false
        };
        saveProgress();
      }
    });

    video.addEventListener('ended', function () {
      if (state.currentIndex < 0) return;
      const k = fileKey(state.episodes[state.currentIndex].file);
      state.progress[k] = { t: 0, d: video.duration, done: true };
      saveProgress();
      const custom = global.NanaCustomizer ? global.NanaCustomizer.getSettings() : { autoplayNext: true };
      if (custom.autoplayNext && state.currentIndex < state.episodes.length - 1) {
        playEpisode(state.currentIndex + 1);
      } else {
        renderList();
      }
    });

    video.addEventListener('error', function () {
      if (state.currentIndex < 0) return;
      const ext = Store.getExt(state.episodes[state.currentIndex].file.name);
      if (ext === 'mkv') {
        Store.showToast('MKV codec unsupported here — try Chromium/Edge or MP4 (H.264).', 4200);
      } else {
        Store.showToast('Could not decode this video file in this browser.', 3500);
      }
    });

    syncPlayIcon();
    syncMuteIcon();
    renderList();
  }

  function handleKey(key) {
    if (state.currentIndex < 0) return false;
    if (key === ' ') { el('ctrl-play').click(); return true; }
    if (key === 'j') { el('ctrl-back').click(); return true; }
    if (key === 'l') { el('ctrl-fwd').click(); return true; }
    if (key === 'n') { el('ctrl-next').click(); return true; }
    if (key === 'p') { el('ctrl-prev').click(); return true; }
    if (key === 'm') { el('ctrl-mute').click(); return true; }
    if (key === 'f') { el('ctrl-fs').click(); return true; }
    return false;
  }

  function addDesktopMedia(videos, subs) {
    (videos || []).forEach(function (v) {
      const f = { name: v.name, size: v.size };
      if (!state.episodes.some(function (x) { return fileKey(x.file) === fileKey(f); })) {
        state.episodes.push({ file: f, url: v.url });
      }
    });
    state.episodes.sort(function (a, b) {
      return Store.naturalSort(a.file.name, b.file.name);
    });
    (subs || []).forEach(function (s) {
      const ext = Store.getExt(s.name);
      state.subtitles[Store.stripExt(s.name).toLowerCase()] = ext === 'srt' ? Subs.srtToVtt(s.text) : s.text;
    });
    renderList();
    if (state.currentIndex === -1 && state.episodes.length) {
      playEpisode(0);
    }
  }

  global.NanaAnime = {
    init: init,
    addFiles: addFiles,
    addDesktopMedia: addDesktopMedia,
    handleKey: handleKey
  };
})(window);

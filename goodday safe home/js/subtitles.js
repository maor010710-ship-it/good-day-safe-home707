(function (global) {
  'use strict';

  function srtToVtt(srtText) {
    const normalized = String(srtText || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return 'WEBVTT\n\n' + normalized;
  }

  function parseSubtitleFile(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const text = String(reader.result || '');
        const ext = global.NanaStore.getExt(file.name);
        resolve(ext === 'srt' ? srtToVtt(text) : text);
      };
      reader.onerror = function () {
        reject(new Error('Could not read subtitle file: ' + file.name));
      };
      reader.readAsText(file);
    });
  }

  function createVttBlobUrl(vttText) {
    return URL.createObjectURL(new Blob([vttText], { type: 'text/vtt' }));
  }

  global.NanaSubs = {
    srtToVtt: srtToVtt,
    parseSubtitleFile: parseSubtitleFile,
    createVttBlobUrl: createVttBlobUrl
  };
})(window);

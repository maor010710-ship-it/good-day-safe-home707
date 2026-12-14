(function (global) {
  'use strict';

  const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
  const MIME_BY_EXT = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif'
  };

  function isImageName(name) {
    const ext = global.NanaStore.getExt(name);
    return IMAGE_EXTS.includes(ext);
  }

  function findEocdOffset(bytes, view) {
    const minOffset = Math.max(0, bytes.length - 65558);
    for (let i = bytes.length - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        return i;
      }
    }
    return -1;
  }

  async function decompressRawDeflate(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser lacks DecompressionStream support for deflated .cbz files.');
    }
    const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
  }

  async function extractCbzBuffer(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const view = new DataView(buffer);

    const eocdOffset = findEocdOffset(bytes, view);
    if (eocdOffset < 0) {
      throw new Error('Invalid CBZ/ZIP archive: central directory not found.');
    }

    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const cdEnd = cdOffset + cdSize;
    const decoder = new TextDecoder('utf-8');
    const entries = [];

    let pos = cdOffset;
    while (pos + 46 <= cdEnd && pos + 46 <= bytes.length) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;

      const method = view.getUint16(pos + 10, true);
      const compressedSize = view.getUint32(pos + 20, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localHeaderOffset = view.getUint32(pos + 42, true);

      const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      if (entryName.endsWith('/') || entryName.startsWith('__MACOSX/')) continue;
      if (!isImageName(entryName)) continue;
      if (method !== 0 && method !== 8) continue;

      entries.push({ entryName, method, compressedSize, localHeaderOffset });
    }

    entries.sort(function (a, b) {
      return global.NanaStore.naturalSort(a.entryName, b.entryName);
    });

    const pages = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const lh = entry.localHeaderOffset;
      if (lh + 30 > bytes.length || view.getUint32(lh, true) !== 0x04034b50) continue;

      const lNameLen = view.getUint16(lh + 26, true);
      const lExtraLen = view.getUint16(lh + 28, true);
      const dataStart = lh + 30 + lNameLen + lExtraLen;
      const compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize);

      const content = entry.method === 0 ? compressed : await decompressRawDeflate(compressed);
      const ext = global.NanaStore.getExt(entry.entryName);
      const blob = new Blob([content], { type: MIME_BY_EXT[ext] || 'image/*' });
      pages.push({
        name: entry.entryName,
        url: URL.createObjectURL(blob)
      });
    }

    return pages;
  }

  async function extractCbzImages(file) {
    return extractCbzBuffer(await file.arrayBuffer());
  }

  global.NanaCbz = {
    isImageName: isImageName,
    extractCbzBuffer: extractCbzBuffer,
    extractCbzImages: extractCbzImages
  };
})(window);

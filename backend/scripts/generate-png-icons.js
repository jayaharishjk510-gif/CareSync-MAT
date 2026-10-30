import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function createCRC32Table() {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  return table;
}

const crcTable = createCRC32Table();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = data.length;
  const buf = Buffer.alloc(4 + 4 + len + 4);
  buf.writeUInt32BE(len, 0);
  buf.write(type, 4, 4, 'ascii');
  data.copy(buf, 8);
  const crcBuf = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  buf.writeUInt32BE(crc32(crcBuf), 8 + len);
  return buf;
}

function generateTealPng(width, height) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8 bits per channel
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // Deflate
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Non-interlaced
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // Raw image scanlines
  const rawBytes = Buffer.alloc(height * (1 + width * 4));
  let offset = 0;

  const cx = width / 2;
  const cy = height / 2;
  const radius = width * 0.44;

  for (let y = 0; y < height; y++) {
    rawBytes[offset++] = 0; // filter byte for line
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Primary #2563EB = [37, 99, 235] to Secondary #60A5FA = [96, 165, 250]
      if (dist <= radius) {
        // Draw heart/cross white accent in center
        const inCrossH = Math.abs(dy) < height * 0.08 && Math.abs(dx) < width * 0.22;
        const inCrossV = Math.abs(dx) < width * 0.08 && Math.abs(dy) < height * 0.22;
        if (inCrossH || inCrossV) {
          rawBytes[offset++] = 255; // R
          rawBytes[offset++] = 255; // G
          rawBytes[offset++] = 255; // B
          rawBytes[offset++] = 255; // A
        } else {
          // Subtle gradient
          const factor = (y / height);
          rawBytes[offset++] = Math.round(37 + factor * (96 - 37));
          rawBytes[offset++] = Math.round(99 + factor * (165 - 99));
          rawBytes[offset++] = Math.round(235 + factor * (250 - 235));
          rawBytes[offset++] = 255;
        }
      } else {
        // Transparent corner
        rawBytes[offset++] = 0;
        rawBytes[offset++] = 0;
        rawBytes[offset++] = 0;
        rawBytes[offset++] = 0;
      }
    }
  }

  const compressedData = zlib.deflateSync(rawBytes, { level: 9 });
  const idatChunk = makeChunk('IDAT', compressedData);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

const outDir = path.resolve('../frontend/public/icons');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), generateTealPng(192, 192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), generateTealPng(512, 512));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), generateTealPng(180, 180));
console.log('✅ Generated PWA PNG icons: icon-192.png, icon-512.png, apple-touch-icon.png');


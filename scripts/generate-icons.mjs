import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blend(base, top, alpha) {
  return [
    base[0] * (1 - alpha) + top[0] * alpha,
    base[1] * (1 - alpha) + top[1] * alpha,
    base[2] * (1 - alpha) + top[2] * alpha,
  ];
}

function samplePixel(nx, ny, motifScale) {
  // Fondo #0F172A con brillo esmeralda sutil
  const glowDist = Math.hypot(nx + 0.45, ny + 0.55);
  const glow = Math.max(0, 1 - glowDist / 1.45) * 0.16;
  let col = blend([15, 23, 42], [16, 185, 129], glow);

  const x = nx / motifScale;
  const y = ny / motifScale;

  // Anillo base bajo el pin
  const ringD = Math.hypot(x / 0.3, (y - 0.6) / 0.065);
  if (ringD <= 1 && ringD >= 0.62) {
    col = blend(col, [16, 185, 129], 0.45);
  }

  // Pin esmeralda (#10B981)
  const cy = -0.19;
  const R = 0.43;
  const tipY = 0.57;
  const H = tipY - cy;
  const sinA = R / H;
  const cosA = Math.sqrt(1 - sinA * sinA);
  const ty = cy + R * sinA;
  const tx = R * cosA;

  const distHead = Math.hypot(x, y - cy);
  const inHead = distHead <= R;
  const inCone =
    y >= ty && y <= tipY && Math.abs(x) <= (tx * (tipY - y)) / (tipY - ty);

  if (inHead || inCone) {
    col = [16, 185, 129];
  }

  // Centro oscuro + punto naranja (#F97316)
  if (distHead <= 0.22) {
    col = [15, 23, 42];
  }
  if (distHead <= 0.11) {
    col = [249, 115, 22];
  }

  return col;
}

function renderIcon(size, motifScale) {
  const rgba = Buffer.alloc(size * size * 4);
  const offsets = [0.25, 0.75]; // Antialiasing 2x2

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const nx = ((px + ox) / size) * 2 - 1;
          const ny = ((py + oy) / size) * 2 - 1;
          const [sr, sg, sb] = samplePixel(nx, ny, motifScale);
          r += sr;
          g += sg;
          b += sb;
        }
      }
      const idx = (py * size + px) * 4;
      rgba[idx] = Math.round(r / 4);
      rgba[idx + 1] = Math.round(g / 4);
      rgba[idx + 2] = Math.round(b / 4);
      rgba[idx + 3] = 255;
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = path.resolve('public');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { file: 'icon-192.png', size: 192, scale: 0.95 },
  { file: 'icon-512.png', size: 512, scale: 0.95 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.76 },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.95 },
];

for (const { file, size, scale } of targets) {
  fs.writeFileSync(path.join(outDir, file), renderIcon(size, scale));
  console.log(`Generado: public/${file} (${size}x${size})`);
}
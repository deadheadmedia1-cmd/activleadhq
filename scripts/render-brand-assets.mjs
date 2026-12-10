import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixel(x, y, width, height);
      const index = row + 1 + x * 4;
      raw[index] = r;
      raw[index + 1] = g;
      raw[index + 2] = b;
      raw[index + 3] = a;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const violet = [103, 70, 223, 255];
const navy = [9, 11, 33, 255];
const white = [255, 255, 255, 255];

function rounded(x, y, width, height, radius) {
  const dx = x < radius ? radius - x : x > width - radius ? x - (width - radius) : 0;
  const dy = y < radius ? radius - y : y > height - radius ? y - (height - radius) : 0;
  return dx * dx + dy * dy <= radius * radius;
}

function onMark(nx, ny) {
  const left = Math.abs(nx - (0.5 - 0.32 * ny));
  const right = Math.abs(nx - (0.5 + 0.32 * ny));
  const stroke = left < 0.08 || right < 0.08;
  const bar = ny > 0.5 && ny < 0.64 && nx > 0.32 && nx < 0.68;
  return ny > 0.05 && ny < 0.96 && nx > 0.14 && nx < 0.86 && (stroke || bar);
}

function iconPixel(maskable) {
  return (x, y, width, height) => {
    if (!maskable && !rounded(x, y, width, height, Math.round(width * 0.22))) return [0, 0, 0, 0];
    const box = maskable ? 0.34 : 0.28;
    const nx = (x / width - (0.5 - box / 2)) / box;
    const ny = (y / height - (0.5 - box / 2)) / box;
    if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1 && onMark(nx, ny)) return white;
    return violet;
  };
}

const font = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10001", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
};

function paintText(image, text, originX, originY, scale, color) {
  let cursor = originX;
  for (const char of text) {
    const rows = font[char];
    if (!rows) continue;
    rows.forEach((row, y) => {
      [...row].forEach((bit, x) => {
        if (bit !== "1") return;
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            image.add(cursor + x * scale + dx, originY + y * scale + dy, color);
          }
        }
      });
    });
    cursor += 6 * scale;
  }
  return cursor - originX;
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192, 192, iconPixel(false)));
writeFileSync("public/icons/icon-512.png", png(512, 512, iconPixel(false)));
writeFileSync("public/icons/icon-maskable-512.png", png(512, 512, iconPixel(true)));

const width = 1200;
const height = 630;
const dots = new Set();
const image = {
  add(x, y, color) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    dots.add(`${x},${y},${color.join(",")}`);
  },
};
const title = "ACTIVLEAD HQ";
const titleScale = 8;
const titleWidth = title.length * 6 * titleScale - titleScale;
paintText(image, title, Math.round((width - titleWidth) / 2), 250, titleScale, white);
const line = "FIND MORE LEADS";
const lineScale = 5;
const lineWidth = line.length * 6 * lineScale - lineScale;
paintText(image, line, Math.round((width - lineWidth) / 2), 340, lineScale, [198, 185, 255, 255]);

writeFileSync("public/og.png", png(width, height, (x, y) => {
  const glow = (x - 600) ** 2 / (380 ** 2) + (y - 180) ** 2 / (160 ** 2);
  const base = glow < 1 ? [40, 32, 92, 255] : navy;
  const hit = dots.has(`${x},${y},255,255,255,255`) ? white : dots.has(`${x},${y},198,185,255,255`) ? [198, 185, 255, 255] : null;
  return hit ?? base;
}));

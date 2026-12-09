// DREAMR — AI-látvány: képfeldolgozás külső csomag nélkül (PNG olvasás/írás a Node beépített zlib-jével).
// „Szobavédelem”: a generált képből CSAK a megjelölt keretekben megváltozott részek (a bútorok és árnyékuk) kerülnek át
// az eredeti fotóra; minden más képpont az eredeti fotóé marad. Így a fal, a díszfal, a konyha, a lámpák garantáltan változatlanok.
import { inflateSync, deflateSync } from 'node:zlib';

// ---------- PNG ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = buf => { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export const isPng = buf => buf.length > 8 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG';

// → { w, h, px: Uint8Array RGB }   (8 bites, nem váltottsoros szürke/RGB/szürke+alfa/RGBA; más formátumnál hibát dob)
export function decodePng(buf) {
  if (!isPng(buf)) throw new Error('nem PNG');
  let i = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0; const idat = [];
  while (i < buf.length) {
    const len = buf.readUInt32BE(i), name = buf.toString('latin1', i + 4, i + 8), data = buf.subarray(i + 8, i + 8 + len);
    if (name === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; inter = data[12]; }
    else if (name === 'IDAT') idat.push(data);
    else if (name === 'IEND') break;
    i += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (depth !== 8 || !ch || inter) throw new Error(`nem támogatott PNG (mélység ${depth}, típus ${type}, váltottsoros ${inter})`);
  const raw = inflateSync(Buffer.concat(idat)), stride = w * ch, out = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride, prev = row - stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[row + x - ch] : 0, b = y ? out[prev + x] : 0, c = x >= ch && y ? out[prev + x - ch] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[row + x] = v & 0xFF;
    }
  }
  const px = new Uint8Array(w * h * 3);
  for (let p = 0; p < w * h; p++) {
    if (ch >= 3) { px[p * 3] = out[p * ch]; px[p * 3 + 1] = out[p * ch + 1]; px[p * 3 + 2] = out[p * ch + 2]; }
    else px[p * 3] = px[p * 3 + 1] = px[p * 3 + 2] = out[p * ch];
  }
  return { w, h, px };
}

export function encodePng({ w, h, px }) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 1;   // „Sub” szűrő: jobb tömörítés fotóknál
    for (let x = 0; x < w * 3; x++) raw[y * (w * 3 + 1) + 1 + x] = (px[y * w * 3 + x] - (x >= 3 ? px[y * w * 3 + x - 3] : 0)) & 0xFF; }
  const chunk = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(name, 4, 'latin1'); data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

import { resize } from '../supabase/functions/_shared/latvany-kep.js';
export * from '../supabase/functions/_shared/latvany-kep.js';

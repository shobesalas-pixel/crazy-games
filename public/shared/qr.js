/**
 * Zero-dependency pure JS QR Code SVG generator (ISO/IEC 18004, Byte mode, EC Level L, Versions 1–4).
 * Encodes LAN invite URLs like `http://10.0.0.3:3000/?room=ABCD` (up to 78 bytes) into a real scannable SVG!
 */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(ecLen) {
  let p = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(p.length + 1).fill(0);
    for (let j = 0; j < p.length; j++) {
      next[j] ^= p[j];
      next[j + 1] ^= gfMul(p[j], EXP[i]);
    }
    p = next;
  }
  return p;
}

function rsEncode(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      res[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return Array.from(res.slice(data.length));
}

// Version specs for EC Level L (single block for V1..V4)
const VERSIONS = [
  null,
  { size: 21, dataBytes: 19, ecBytes: 7, maxBytes: 17, align: [] },
  { size: 25, dataBytes: 34, ecBytes: 10, maxBytes: 32, align: [6, 18] },
  { size: 29, dataBytes: 55, ecBytes: 15, maxBytes: 53, align: [6, 22] },
  { size: 33, dataBytes: 80, ecBytes: 20, maxBytes: 78, align: [6, 26] },
];

function encodeBytes(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  const vNum = VERSIONS.findIndex((v) => v && bytes.length <= v.maxBytes);
  if (vNum === -1) return null;
  const spec = VERSIONS[vNum];

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Mode 0100 (Byte), 8-bit length (for V1..V9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  // Terminator up to 4 zero bits
  const totalBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < totalBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0;
    for (let j = 0; j < 8; j++) cw = (cw << 1) | bits[i + j];
    codewords.push(cw);
  }
  const pads = [0xec, 0x11];
  let pi = 0;
  while (codewords.length < spec.dataBytes) {
    codewords.push(pads[pi & 1]);
    pi += 1;
  }

  const ec = rsEncode(codewords, spec.ecBytes);
  return { spec, fullBytes: codewords.concat(ec) };
}

function buildMatrix(spec, fullBytes) {
  const N = spec.size;
  const mod = Array.from({ length: N }, () => Array(N).fill(false));
  const reserved = Array.from({ length: N }, () => Array(N).fill(false));

  const set = (r, c, v, isRes = true) => {
    if (r < 0 || r >= N || c < 0 || c >= N) return;
    mod[r][c] = Boolean(v);
    if (isRes) reserved[r][c] = true;
  };

  const finder = (sr, sc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = sr + dr;
        const c = sc + dc;
        if (r < 0 || r >= N || c < 0 || c >= N) continue;
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inBox &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r, c, isDark);
      }
    }
  };
  finder(0, 0);
  finder(0, N - 7);
  finder(N - 7, 0);

  // Alignment pattern (V2..V4)
  if (spec.align.length > 0) {
    for (const ar of spec.align) {
      for (const ac of spec.align) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === N - 7) || (ar === N - 7 && ac === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            set(ar + dr, ac + dc, isDark);
          }
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  // Dark module
  set(N - 8, 8, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) set(8, i, false);
    if (!reserved[i][8]) set(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][N - 1 - i]) set(8, N - 1 - i, false);
    if (!reserved[N - 1 - i][8]) set(N - 1 - i, 8, false);
  }

  // Place data bits in zig-zag columns
  const dataBits = [];
  for (const b of fullBytes) {
    for (let i = 7; i >= 0; i--) dataBits.push((b >>> i) & 1);
  }
  let bi = 0;
  let up = true;
  for (let c = N - 1; c > 0; c -= 2) {
    if (c === 6) c -= 1;
    for (let step = 0; step < N; step++) {
      const r = up ? N - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const cc = c - dc;
        if (!reserved[r][cc]) {
          const bit = bi < dataBits.length ? dataBits[bi++] : 0;
          // Apply mask 0: (r + cc) % 2 === 0
          const masked = (r + cc) % 2 === 0 ? bit ^ 1 : bit;
          mod[r][cc] = Boolean(masked);
        }
      }
    }
    up = !up;
  }

  // Write Format Information for EC Level L (01) + Mask 0 (000) -> BCH = 0x77C4
  const fmt = 0x77c4;
  const fBit = (i) => ((fmt >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) mod[8][i] = fBit(14 - i);
  mod[8][7] = fBit(8);
  mod[8][8] = fBit(7);
  mod[7][8] = fBit(6);
  for (let i = 0; i <= 5; i++) mod[5 - i][8] = fBit(5 - i);
  for (let i = 0; i < 8; i++) mod[8][N - 1 - i] = fBit(i);
  for (let i = 0; i < 7; i++) mod[N - 1 - i][8] = fBit(14 - i);

  return mod;
}

export function renderQrSvg(text, sizePx = 156) {
  const encoded = encodeBytes(text);
  if (!encoded) {
    return `<div class="badge badge-muted">URL too long for QR</div>`;
  }
  const mod = buildMatrix(encoded.spec, encoded.fullBytes);
  const N = mod.length;
  const quiet = 2;
  const total = N + quiet * 2;
  let rects = '';
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (mod[r][c]) {
        rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#0f172a"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" style="background:#fff;border-radius:10px;display:block;box-shadow:0 6px 18px rgba(0,0,0,0.35);">${rects}</svg>`;
}

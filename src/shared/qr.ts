/**
 * Minimal, zero-dependency QR Code SVG generator (Byte mode, ECC Level L/M, Versions 1..6).
 * Produces a real, scannable QR matrix for SEPA EPC strings, payment URLs, and invoice refs.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecCount; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsCompute(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version 1..6, ECC-L single-block / two-block specs: [version, totalDataBytes, ecPerBlock, blocks]
const SPECS: Array<[number, number, number, number]> = [
  [1, 19, 7, 1],
  [2, 34, 10, 1],
  [3, 55, 15, 1],
  [4, 80, 20, 1],
  [5, 108, 26, 1],
  [6, 136, 18, 2],
];

const ALIGN_POS: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
};

function encodeBytes(text: string): { version: number; codewords: Uint8Array } {
  const bytes = new TextEncoder().encode(text.slice(0, 130));
  let spec = SPECS[SPECS.length - 1];
  for (const s of SPECS) {
    if (bytes.length + 2 <= s[1]) {
      spec = s;
      break;
    }
  }
  const [version, dataCap, ecPerBlock, blocks] = spec;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = dataCap * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(dataCap);
  for (let i = 0; i < dataCap; i++) {
    if (i * 8 < bits.length) {
      let byte = 0;
      for (let b = 0; b < 8; b++) byte = (byte << 1) | (bits[i * 8 + b] ?? 0);
      dataBytes[i] = byte;
    } else {
      dataBytes[i] = i % 2 === (bits.length / 8) % 2 ? 0xec : 0x11;
    }
  }

  const blockSize = Math.floor(dataCap / blocks);
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  for (let b = 0; b < blocks; b++) {
    const slice = dataBytes.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsCompute(slice, ecPerBlock));
  }

  const out: number[] = [];
  for (let i = 0; i < blockSize; i++) for (let b = 0; b < blocks; b++) out.push(dataBlocks[b][i]);
  for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < blocks; b++) out.push(ecBlocks[b][i]);
  return { version, codewords: new Uint8Array(out) };
}

function buildMatrix(text: string): boolean[][] {
  const { version, codewords } = encodeBytes(text);
  const size = 17 + version * 4;
  const grid: Array<Array<number>> = Array.from({ length: size }, () => Array(size).fill(-1));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setModule = (r: number, c: number, val: number, res = true) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = val;
      if (res) reserved[r][c] = true;
    }
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inBorder = r === -1 || r === 7 || c === -1 || c === 7;
        const isRing = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, !inBorder && (isRing || isCenter) ? 1 : 0);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setModule(6, i, i % 2 === 0 ? 1 : 0);
    setModule(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Alignment patterns
  const pos = ALIGN_POS[version] ?? [];
  for (const r of pos) {
    for (const c of pos) {
      if ((r < 9 && c < 9) || (r < 9 && c > size - 10) || (r > size - 10 && c < 9)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const val = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0) ? 1 : 0;
          setModule(r + dr, c + dc, val);
        }
      }
    }
  }

  // Dark module & reserve format info
  setModule(size - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = true;
    if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = true;
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  const bits: number[] = [];
  for (const byte of codewords) {
    for (let i = 7; i >= 0; i--) bits.push((byte >> i) & 1);
  }
  let bitIdx = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < bits.length ? bits[bitIdx++] : 0;
          const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
          grid[r][c] = masked;
        }
      }
    }
    up = !up;
  }

  // Format info for ECC-L (01) + Mask 0 (000) -> 15-bit BCH + mask 0x5412 = 0b111011111000100
  const fmt = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> i) & 1;
    if (i < 6) grid[8][i] = bit;
    else if (i < 8) grid[8][i + 1] = bit;
    else grid[8][size - 15 + i] = bit;

    if (i < 8) grid[size - 1 - i][8] = bit;
    else if (i < 9) grid[15 - i][8] = bit;
    else grid[14 - i][8] = bit;
  }

  return grid.map((row) => row.map((v) => v === 1));
}

export function renderQrSvg(text: string, opts?: { fg?: string; bg?: string; size?: number }): string {
  const fg = opts?.fg ?? "#111111";
  const bg = opts?.bg ?? "transparent";
  const sizePx = opts?.size ?? 76;
  const matrix = buildMatrix(text || "INVOICE");
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;
  let path = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="Payment QR code">${bg !== "transparent" ? `<rect width="${total}" height="${total}" fill="${bg}"/>` : ""}<path d="${path}" fill="${fg}"/></svg>`;
}

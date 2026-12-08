// مولّد رمز QR بدون مكتبات خارجية (وضع البايت، النسخ 1–10، مستوى تصحيح M أو L)
// الناتج: مصفوفة من الصفوف، كل خلية true للمربع الداكن.

const ECC = { L: { fmt: 1, per: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4] }, M: { fmt: 0, per: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5] } };

const rawModules = (v) => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
};
const dataCodewords = (v, e) => Math.floor(rawModules(v) / 8) - ECC[e].per[v - 1] * ECC[e].blocks[v - 1];

const gfMul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
const rsDivisor = (d) => {
  const res = new Array(d).fill(0); res[d - 1] = 1; let root = 1;
  for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { res[j] = gfMul(res[j], root); if (j + 1 < d) res[j] ^= res[j + 1]; } root = gfMul(root, 2); }
  return res;
};
const rsRemainder = (data, div) => {
  const res = div.map(() => 0);
  for (const b of data) { const f = b ^ res.shift(); res.push(0); div.forEach((c, i) => { res[i] ^= gfMul(c, f); }); }
  return res;
};

const penalty = (m, size) => {
  let p = 0;
  const line = (get) => {
    let run = 1, prev = get(0), q = 0;
    for (let i = 1; i < size; i++) { const c = get(i); if (c === prev) { run++; if (run === 5) q += 3; else if (run > 5) q++; } else { prev = c; run = 1; } }
    return q;
  };
  const pat = (get) => {
    let q = 0; const s = []; for (let i = 0; i < size; i++) s.push(get(i) ? 1 : 0);
    const a = [1, 0, 1, 1, 1, 0, 1], light = [0, 0, 0, 0];
    for (let i = 0; i + 7 <= size; i++) {
      if (a.every((v, k) => s[i + k] === v)) {
        const before = i >= 4 && light.every((v, k) => s[i - 4 + k] === v) || i < 4;
        const after = i + 11 <= size && light.every((v, k) => s[i + 7 + k] === v) || i + 7 + 4 > size;
        if ((i >= 4 && light.every((v, k) => s[i - 4 + k] === v)) || (i + 11 <= size && light.every((v, k) => s[i + 7 + k] === v))) q += 40;
        void before; void after;
      }
    }
    return q;
  };
  for (let y = 0; y < size; y++) { p += line((i) => m[y][i]); p += pat((i) => m[y][i]); }
  for (let x = 0; x < size; x++) { p += line((i) => m[i][x]); p += pat((i) => m[i][x]); }
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
  let dark = 0; m.forEach((r) => r.forEach((c) => { if (c) dark++; }));
  const total = size * size; p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  return p;
};

export function makeQR(text, ecl = 'M') {
  const bytes = Array.from(new TextEncoder().encode(String(text)));
  let level = ecl;
  let ver = 0;
  for (const lv of [level, 'L']) {
    for (let v = 1; v <= 10; v++) {
      const cc = v < 10 ? 8 : 16;
      if (4 + cc + bytes.length * 8 <= dataCodewords(v, lv) * 8) { ver = v; level = lv; break; }
    }
    if (ver) break;
  }
  if (!ver) throw new Error('qr_too_long');

  // البتات: وضع البايت + العدد + البيانات + إنهاء + حشو
  const bits = [];
  const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = dataCodewords(ver, level) * 8;
  put(0, Math.min(4, cap - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  // تصحيح الأخطاء والتشابك
  const nb = ECC[level].blocks[ver - 1], el = ECC[level].per[ver - 1];
  const raw = Math.floor(rawModules(ver) / 8), shortCount = nb - (raw % nb), shortLen = Math.floor(raw / nb);
  const div = rsDivisor(el), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - el + (i < shortCount ? 0 : 1)); k += dat.length;
    const ecc = rsRemainder(dat, div);
    if (i < shortCount) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const all = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= shortCount) all.push(b[i]); });

  // الشبكة
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFn = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) setFn(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const pos = [];
  if (ver > 1) { const n = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2; pos.push(6); for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p); }
  pos.forEach((cy, i) => pos.forEach((cx, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const drawFormat = (mask) => {
    const d = (ECC[level].fmt << 3) | mask; let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const b = ((d << 10) | rem) ^ 0x5412, bit = (i) => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(i));
    setFn(8, 7, bit(6)); setFn(8, 8, bit(7)); setFn(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i));
    setFn(8, size - 8, true);
  };
  drawFormat(0);
  if (ver >= 7) {
    let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const b = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) { const c = ((b >>> i) & 1) !== 0, a = size - 11 + (i % 3), q = Math.floor(i / 3); setFn(a, q, c); setFn(q, a, c); }
  }
  // وضع البيانات بالزحف
  let bi = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fn[y][x] && bi < all.length * 8) { mod[y][x] = ((all[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0; bi++; }
    }
  }
  const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  const apply = (mk) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[mk](x, y)) mod[y][x] = !mod[y][x]; };
  let best = 0, bestP = Infinity;
  for (let mk = 0; mk < 8; mk++) { apply(mk); drawFormat(mk); const p = penalty(mod, size); if (p < bestP) { bestP = p; best = mk; } apply(mk); }
  apply(best); drawFormat(best);
  return mod;
}

// مسار SVG واحد لكل المربعات الداكنة (مع هامش هادئ quiet zone)
export function qrPath(m, border = 4) {
  let d = '';
  m.forEach((row, y) => row.forEach((c, x) => { if (c) d += `M${x + border},${y + border}h1v1h-1z`; }));
  return { d, size: m.length + border * 2 };
}

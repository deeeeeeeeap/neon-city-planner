// 零依赖标准 QR Code（ISO/IEC 18004 Byte 模式 ECC-L，支持 Version 1–6）SVG 生成器
const VERSIONS = [
    null,
    { size: 21, data: 19, ec: 7, blocks: 1, align: [] },
    { size: 25, data: 34, ec: 10, blocks: 1, align: [6, 18] },
    { size: 29, data: 55, ec: 15, blocks: 1, align: [6, 22] },
    { size: 33, data: 80, ec: 20, blocks: 1, align: [6, 26] },
    { size: 37, data: 108, ec: 26, blocks: 1, align: [6, 30] },
    { size: 41, data: 136, ec: 18, blocks: 2, align: [6, 34] }
];

// GF(256) 指数与对数查找表（本原多项式 0x11D）
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, v = 1; i < 255; i++) {
    EXP[i] = v; EXP[i + 255] = v; LOG[v] = i;
    v <<= 1;
    if (v & 256) v ^= 0x11d;
}
const gfMul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const root = EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], root);
        }
        poly = next;
    }
    return poly;
}

function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen), rem = new Uint8Array(ecLen);
    for (const byte of data) {
        const factor = byte ^ rem[0];
        rem.copyWithin(0, 1);
        rem[ecLen - 1] = 0;
        for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
    return rem;
}

function formatBits(mask) {
    // ECC Level L 编码为 01
    const data = (0b01 << 3) | mask;
    let rem = data << 10;
    for (let bit = 14; bit >= 10; bit--) {
        if ((rem >> bit) & 1) rem ^= 0x537 << (bit - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
}

function encodeBytes(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    const version = VERSIONS.findIndex((spec, idx) => idx > 0 && bytes.length + 2 <= spec.data);
    if (version < 1) return null;
    const spec = VERSIONS[version];
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    // Byte 模式标识 0100 + 8 位长度 + 字节流 + 终止符与填充码字
    push(0b0100, 4);
    push(bytes.length, 8);
    for (const b of bytes) push(b, 8);
    push(0, Math.min(4, spec.data * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
        let byte = 0;
        for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
        data.push(byte);
    }
    for (let pad = 0; data.length < spec.data; pad++) data.push(pad % 2 ? 0x11 : 0xec);

    // 按块生成 Reed-Solomon 纠错码字并交织排列
    const blockSize = spec.data / spec.blocks;
    const dataBlocks = [], ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
        const slice = data.slice(b * blockSize, (b + 1) * blockSize);
        dataBlocks.push(slice);
        ecBlocks.push(rsRemainder(slice, spec.ec));
    }
    const codewords = [];
    for (let i = 0; i < blockSize; i++) for (const blk of dataBlocks) codewords.push(blk[i]);
    for (let i = 0; i < spec.ec; i++) for (const blk of ecBlocks) codewords.push(blk[i]);
    return { version, spec, codewords };
}

function buildMatrix(version, spec, codewords) {
    const n = spec.size;
    const grid = Array.from({ length: n }, () => new Int8Array(n)); // 0=空 1=黑 -1=白
    const fixed = Array.from({ length: n }, () => new Uint8Array(n));
    const set = (r, c, dark, isFixed = true) => {
        if (r < 0 || c < 0 || r >= n || c >= n) return;
        grid[r][c] = dark ? 1 : -1;
        if (isFixed) fixed[r][c] = 1;
    };

    // 三个定位符与空白分隔区
    const finder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
            const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
            set(r0 + dr, c0 + dc, dark, true);
        }
    };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);

    // 校正图形（V2 起）
    for (const r of spec.align) for (const c of spec.align) {
        if (fixed[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
            set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
        }
    }

    // 定时图形与固定黑块
    for (let i = 8; i < n - 8; i++) {
        if (!fixed[6][i]) set(6, i, i % 2 === 0, true);
        if (!fixed[i][6]) set(i, 6, i % 2 === 0, true);
    }
    set(4 * version + 9, 8, true, true);

    // 预留格式信息区
    for (let i = 0; i < 9; i++) {
        if (i !== 6) { fixed[8][i] = 1; fixed[i][8] = 1; }
    }
    for (let i = 0; i < 8; i++) {
        fixed[8][n - 1 - i] = 1;
        if (i < 7) fixed[n - 1 - i][8] = 1;
    }

    // 蛇形填充数据位
    let bitIndex = 0;
    const totalBits = codewords.length * 8;
    for (let col = n - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        const upward = ((n - 1 - col) >> 1) % 2 === 0;
        for (let step = 0; step < n; step++) {
            const r = upward ? n - 1 - step : step;
            for (let dx = 0; dx < 2; dx++) {
                const c = col - dx;
                if (fixed[r][c]) continue;
                const dark = bitIndex < totalBits ? Boolean((codewords[bitIndex >> 3] >> (7 - (bitIndex & 7))) & 1) : false;
                grid[r][c] = dark ? 1 : -1;
                bitIndex++;
            }
        }
    }

    // 选择罚分最低的标准掩码（0–7）
    const maskFn = [
        (r, c) => (r + c) % 2 === 0,
        r => r % 2 === 0,
        (_, c) => c % 3 === 0,
        (r, c) => (r + c) % 3 === 0,
        (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0,
        (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
        (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
        (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    let bestMask = 0, bestPenalty = Infinity, bestGrid = null;
    for (let m = 0; m < 8; m++) {
        const trial = grid.map((row, r) => row.map((v, c) => (!fixed[r][c] && maskFn[m](r, c)) ? -v : v));
        applyFormat(trial, n, formatBits(m));
        const score = penalty(trial, n);
        if (score < bestPenalty) { bestPenalty = score; bestMask = m; bestGrid = trial; }
    }
    return { size: n, mask: bestMask, grid: bestGrid };
}

function applyFormat(grid, n, bits) {
    const bit = k => ((bits >> k) & 1) ? 1 : -1;
    // 左上角副本与左下/右上分裂副本（ISO 18004 Figure 25）
    const c1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    const c2 = [[n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8], [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1]];
    for (let i = 0; i < 15; i++) {
        const v = bit(14 - i);
        grid[c1[i][0]][c1[i][1]] = v;
        grid[c2[i][0]][c2[i][1]] = v;
    }
}

function penalty(grid, n) {
    let p = 0;
    for (let r = 0; r < n; r++) {
        let runR = 1, runC = 1;
        for (let c = 1; c < n; c++) {
            if (grid[r][c] === grid[r][c - 1]) { runR++; if (runR === 5) p += 3; else if (runR > 5) p += 1; } else runR = 1;
            if (grid[c][r] === grid[c - 1][r]) { runC++; if (runC === 5) p += 3; else if (runC > 5) p += 1; } else runC = 1;
        }
    }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) p += 3;
    }
    return p;
}

export function qrMatrix(text) {
    const encoded = encodeBytes(String(text || ''));
    if (!encoded) return null;
    return buildMatrix(encoded.version, encoded.spec, encoded.codewords);
}

export function qrSvg(text, label = '扫码加入课堂') {
    const res = qrMatrix(text);
    if (!res) return '';
    const quiet = 3, dim = res.size + quiet * 2;
    let d = '';
    for (let r = 0; r < res.size; r++) for (let c = 0; c < res.size; c++) {
        if (res.grid[r][c] === 1) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
    return `<svg class="qr-svg" viewBox="0 0 ${dim} ${dim}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#fffef8"/><path d="${d}" fill="#1d352c"/></svg>`;
}

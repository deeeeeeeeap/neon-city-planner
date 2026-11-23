// 3D 纸模几何场景构建：兼容五套分析图层与本轮草稿角标，保持遮挡关系严格真实
import { WIDTH as W, HEIGHT as H, LAND } from '../../model/catalog.mjs';
import { spatial } from '../../model/simulation.mjs';
import { architecture } from './architecture.mjs';
import { parcel } from './solids.mjs';

const street = t => t === 'station' || t === 'road';
const WATER = -.105, BOTTOM = -.43;
const pasture = ['#dce2b7', '#d9dfb1', '#e1e5bd', '#d7deae'];
const swatches = { home: '#ddd0aa', midrise: '#d4c3a7', market: '#ddd0a3', service: '#c9d4bd', green: '#b8c894', works: '#c6c5b9', station: '#cfc8ac', road: '#d8d3b8' };

function rim(m, side, top, bottom, color) {
    const ends = [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]][side];
    const [a, b] = ends;
    m.face([[...a, bottom], [...b, bottom], [...b, top], [...a, top]], color);
}

function crossroads(m, links, active) {
    const pavement = active ? '#88958a' : '#a3a491', stripe = '#eee8c9';
    const road = (a, b, c, d) => m.floor(a, b, c, d, .009, pavement);
    m.floor(.226, .226, .774, .774, .004, '#f1e6ca'); road(.27, .27, .73, .73);
    links.forEach((on, k) => {
        if (!on) return;
        const curb = [[.23, 0, .77, .5], [.50, .23, 1, .77], [.23, .5, .77, 1], [0, .23, .5, .77]][k];
        const run = [[.27, 0, .73, .52], [.48, .27, 1, .73], [.27, .48, .73, 1], [0, .27, .52, .73]][k];
        m.floor(...curb, .005, '#eee4c9'); road(...run);
        const dash = [[.492, .036, .508, .196], [.804, .492, .964, .508], [.492, .804, .508, .964], [.036, .492, .196, .508]][k];
        m.floor(...dash, .012, stripe);
    });
    if (links.filter(Boolean).length >= 3) {
        for (let j = 0; j < 4; j++) m.floor(.31 + j * .10, .20, .36 + j * .10, .247, .013, '#fff1d1');
    } else if (!links.some(Boolean)) {
        for (let j = 0; j < 3; j++) m.floor(.36 + j * .095, .40, .387 + j * .095, .60, .013, stripe);
    }
}

function frameBand(m, ink, z = .016) {
    for (const [a, b, d, e] of [[.02, .02, .98, .105], [.02, .895, .98, .98], [.02, .105, .105, .895], [.895, .105, .98, .895]])
        m.floor(a, b, d, e, z, ink);
}

function ground(m, t, i, x, y, around, c, active, layer, pop) {
    const wet = t === 'water', z = wet ? WATER : 0;
    const tide = ['#76b9b3', '#72b6b1', '#70b4b0'];
    m.floor(0, 0, 1, 1, z, wet ? tide[(i + Math.floor(i / W)) % 3] : '#b7c39e');
    if (!wet) m.floor(.013, .013, .987, .987, .002, swatches[t] || pasture[(i * 7) % 4]);
    around.forEach((other, k) => {
        if (other === undefined) {
            rim(m, k, -.33, BOTTOM, '#a99575'); rim(m, k, -.29, -.33, '#eee2b9');
            rim(m, k, z, -.29, wet ? '#65999a' : '#d2bf94');
        } else if (!wet && other === 'water') {
            rim(m, k, 0, WATER, '#e1c99b');
            const edge = [[0, 0, 1, .05], [.95, 0, 1, 1], [0, .95, 1, 1], [0, 0, .05, 1]][k];
            m.floor(...edge, .003, '#f0dfaf');
        }
    });
    if (wet) {
        around.forEach((other, k) => {
            if (other === undefined || other === 'water') return;
            const foam = [[.10, .045, .76, .065], [.934, .13, .957, .84], [.18, .935, .83, .956], [.044, .18, .064, .79]][k];
            m.floor(...foam, z + .002, '#dae3c7');
        });
        for (let j = 0; j < 2; j++) {
            const dx = .08 + ((i * 11 + j * 17) % 31) / 100, dy = .26 + j * .37 + ((i * 3) % 9) / 100;
            m.face([[dx, dy, z + .001], [dx + .135, dy - .04, z + .001], [dx + .30, dy - .02, z + .001],
                [dx + .135, dy - .022, z + .001]], '#b8dacc');
        }
        return;
    }
    if (t === 'empty') {
        const pos = .18 + (i % 3) * .17;
        m.floor(pos, .65, pos + .10, .661, .004, '#b8c69c');
        m.floor(pos + .044, .61, pos + .055, .704, .004, '#b8c69c');
        if (i % 6 === 1 || i % 8 === 2) for (let j = 0; j < 3; j++) {
            const a = .17 + j * .12;
            m.face([[a, .24, .004], [a + .19, .35, .004], [a + .20, .35, .004], [a + .01, .24, .004]], '#becc9f');
        }
    }
    if (t === 'road') crossroads(m, around.map(street), active);
    if (layer === 'walk' || (layer === 'flood' && c.coastal)) {
        const pass = layer === 'walk' ? c.served : c.protected, ink = pass ? '#559267' : layer === 'flood' ? '#d68752' : '#9a9280';
        frameBand(m, ink);
        if (!pass) { for (let j = 0; j < 4; j++) m.floor(.14 + j * .19, .904, .18 + j * .19, .97, .018, '#f2e1bc'); }
        else m.floor(.16, .921, .58, .946, .018, '#dcefc2');
    } else if (layer === 'occupancy' && LAND[t].capacity) {
        const ratio = (pop ?? 0) / LAND[t].capacity;
        const ink = ratio >= 0.8 ? '#3d7d52' : ratio >= 0.5 ? '#c09c3b' : '#c96840';
        frameBand(m, ink);
        m.floor(.14, .908, .14 + Math.max(.08, Math.min(.72, ratio * .72)), .962, .018, '#fff7dc');
    } else if (layer === 'nuisance') {
        if (t === 'works') {
            frameBand(m, '#6b5582');
        } else if (c.nuisance) {
            frameBand(m, LAND[t].capacity ? '#c6462b' : '#b57b63');
            if (LAND[t].capacity) { for (let j = 0; j < 4; j++) m.floor(.14 + j * .19, .904, .18 + j * .19, .97, .018, '#ffe3c4'); }
        }
    }
}

// 拟建支路与本轮草稿地块的地面几何（置于地面层，保证仍被前排建筑真实遮挡）
export function routeFaces(roads) {
    const faces = [];
    for (const i of roads) {
        const m = parcel(faces, i, i % W, Math.floor(i / W)), z = .021;
        for (const [r, d, ink] of [[.29, 0, '#724a17'], [.22, .001, '#fff5c6']])
            m.face([[.5, .5 - r, z + d], [.5 + r, .5, z + d], [.5, .5 + r, z + d], [.5 - r, .5, z + d]], ink);
        m.floor(.39, .475, .61, .525, z + .002, '#724a17');
    }
    return faces;
}

export function draftFaces(draftIndices = []) {
    const faces = [];
    for (const i of draftIndices) {
        if (!Number.isInteger(i) || i < 0 || i >= W * H) continue;
        const m = parcel(faces, i, i % W, Math.floor(i / W)), z = .020;
        for (const [cx, cy] of [[.08, .08], [.92, .08], [.08, .92], [.92, .92]]) {
            const dx = cx < .5 ? 1 : -1, dy = cy < .5 ? 1 : -1;
            for (const [len, w] of [[.18, .048], [.048, .18]]) {
                m.floor(Math.min(cx, cx + len * dx), Math.min(cy, cy + w * dy), Math.max(cx, cx + len * dx), Math.max(cy, cy + w * dy), z, '#2c7754');
            }
        }
    }
    return faces;
}

export function selectionFaces(board, selected) {
    if (!Number.isInteger(selected) || selected < 0 || selected >= board.length) return [];
    const faces = [], m = parcel(faces, selected, selected % W, Math.floor(selected / W));
    const z = (board[selected] === 'water' ? WATER : 0) + .024;
    for (const [a, b, c, d] of [[.035, .035, .965, .083], [.035, .917, .965, .965], [.035, .083, .083, .917], [.917, .083, .965, .917]])
        m.floor(a, b, c, d, z, '#825023');
    for (const [cx, cy] of [[.055, .055], [.945, .055], [.055, .945], [.945, .945]]) {
        const dx = cx < .5 ? 1 : -1, dy = cy < .5 ? 1 : -1;
        for (const [len, w] of [[.245, .069], [.069, .245]]) {
            m.floor(Math.min(cx, cx + len * dx), Math.min(cy, cy + w * dy), Math.max(cx, cx + len * dx), Math.max(cy, cy + w * dy), z + .001, '#ffd67a');
        }
    }
    return faces;
}

export function buildScene(board, layer, people = null) {
    const faces = [], { network, cells } = spatial(board);
    board.forEach((t, i) => {
        const x = i % W, y = Math.floor(i / W), m = parcel(faces, i, x, y);
        const around = [board[i - W], x < W - 1 ? board[i + 1] : undefined, board[i + W], x ? board[i - 1] : undefined];
        ground(m, t, i, x, y, around, cells[i], network.has(i), layer, people?.[i] ?? 0);
        const start = faces.length;
        if (architecture[t]) {
            const next = [i - W, i + 1, i + W, i - 1];
            const streets = [2, 1, 0, 3].filter(k => street(around[k]));
            const front = streets.find(k => network.has(next[k])) ?? streets[0] ?? 2;
            const turn = t === 'station' ? 0 : (front + 2) % 4;
            architecture[t](parcel(faces, i, x, y, turn), i);
        }
        for (let j = start; j < faces.length; j++) faces[j].building = true;
    });
    return faces;
}

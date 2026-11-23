// 2D 建筑总平面图渲染：支持五套诊断图层（用地/步行/洪涝/入住/邻避）、草稿与变动高亮及多图 ID 隔离
import { WIDTH as W, HEIGHT as H, LAND, coordinate } from '../model/catalog.mjs';
import { spatial } from '../model/simulation.mjs';
import { planSymbols, symbolName } from './plan-symbols.mjs';

const S = 48, width = W * S, height = H * S, ox = 22, oy = 20;
const street = t => t === 'road' || t === 'station';
const sides = i => [i >= W ? i - W : -1, i % W < W - 1 ? i + 1 : -1, i < W * (H - 1) ? i + W : -1, i % W ? i - 1 : -1];
const rotate = (angle, art) => `<g transform="rotate(${angle} 24 24)">${art}</g>`;
const path = (d, stroke, weight, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${weight}" ${more}/>`;
const edges = ['M0 0h48', 'M48 0v48', 'M0 48h48', 'M0 0v48'];

// 建筑立面主入口优先朝向连通支路；模拟器仍按四向邻接计算可达性
function frontage(i, board, network, cells) {
    const ns = sides(i), choices = [2, 1, 0, 3].filter(d => street(board[ns[d]]));
    choices.sort((a, b) => Number(network.has(ns[b])) - Number(network.has(ns[a])) || cells[ns[a]].steps - cells[ns[b]].steps);
    return choices[0] ?? -1;
}

export function frontageNote(board, i, { network, cells }) {
    if (!planSymbols[board[i]]) return '';
    const face = frontage(i, board, network, cells);
    if (face < 0) return board[i] === 'green' ? '四周没有道路；花园保护不依赖接路。' : '四周没有道路入口。';
    const adjacent = sides(i)[face], side = ['北', '东', '南', '西'][face];
    return (board[i] === 'station' ? '站前广场' : board[i] === 'green' ? '游径入口' : '主入口') + '朝' + side + '，临 ' + coordinate(adjacent) + ' ' + LAND[board[adjacent]].name + '。';
}

function roadNetwork(board, network, fronts) {
    const groups = [{ runs: [], nodes: [], ink: [] }, { runs: [], nodes: [], ink: [] }], drives = [];
    board.forEach((t, i) => {
        if (t !== 'road') return;
        const x = i % W * S, y = Math.floor(i / W) * S, cx = x + 24, cy = y + 24, ns = sides(i);
        const links = ns.map((n, d) => street(board[n]) ? d : -1).filter(d => d >= 0);
        const group = groups[Number(network.has(i))];
        group.nodes.push([cx, cy]);
        for (const d of links) {
            const n = ns[d], station = board[n] === 'station';
            // 同段相邻道路只绘一次连续路径，避免缩放接缝
            if (!station && n < i) continue;
            const length = station ? 25 : S, dx = [0, 1, 0, -1][d], dy = [-1, 0, 1, 0][d];
            group.runs.push(`M${cx} ${cy}l${dx * length} ${dy * length}`);
        }
        const straight = links.length === 2 && links[1] - links[0] === 2;
        const marks = straight ? rotate(links[0] * 90, path('M24 0v48', 'currentColor', 1.3, 'stroke-dasharray="5 3"')) :
            links.map(n => rotate(n * 90, path(links.length > 2 ? 'M24 0v5m0 4v4' : 'M24 0v5m0 4v6m0 4v3', 'currentColor', 1.3))).join('');
        group.ink.push(`<g transform="translate(${x} ${y})">${marks || path('M21 24h6', 'currentColor', 1.4)}</g>`);
        ns.forEach((n, d) => {
            if (n < 0 || street(board[n]) || fronts[n] !== (d + 2) % 4) return;
            drives.push(`<g transform="translate(${x} ${y})">${rotate(d * 90, path('M24 0v17', '#c5beac', 5) + path('M24 0v17', '#eee5cf', 3.4))}</g>`);
        });
    });
    return drives.join('') + groups.map(({ runs, nodes, ink }, active) => {
        const bed = (color, w) => path(runs.join(''), color, w) + nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${w / 2}" fill="${color}"/>`).join('');
        return bed('#b4b4a0', 21) + bed('#dedcc9', 19.6) + bed(active ? '#83887f' : '#aaa99b', 13.7) + `<g color="${active ? '#fcf1cf' : '#eee6d5'}">${ink.join('')}</g>`;
    }).join('');
}

function terminus(links, angle, prefix) {
    const mouths = links.map(n => rotate(n * 90,
        path('M24 0v5', '#bbb8a6', 21) + path('M24 0v5', '#868b80', 14) +
        path('M19 2v2m2.5-2v2m2.5-2v2m2.5-2v2m2.5-2v2', '#faf0d5', 1.25))).join('');
    return mouths + rotate(angle, `<use href="#${prefix}-station"/>`);
}

// 空间诊断底纹：步行、洪涝、入住率、邻避影响四套分析图层
function relief(layer, t, c, pop, prefix) {
    if (layer === 'land') return '';
    if (layer === 'walk') {
        const fill = c.served ? '#c0d8b7' : `url(#${prefix}-gap)`;
        return `<rect width="48" height="48" fill="${fill}"/>`;
    }
    if (layer === 'flood') {
        if (!c.coastal) return '';
        const fill = c.protected ? '#c0d8b7' : `url(#${prefix}-risk)`;
        return `<rect width="48" height="48" fill="${fill}"/>`;
    }
    if (layer === 'occupancy') {
        const cap = LAND[t].capacity;
        if (!cap) return '';
        const ratio = pop / cap;
        const fill = ratio >= 0.8 ? '#a8cfa0' : ratio >= 0.5 ? '#e4de9f' : '#f1c69e';
        return `<rect width="48" height="48" fill="${fill}"/>`;
    }
    if (layer === 'nuisance') {
        if (t === 'works') return '<rect width="48" height="48" fill="#c6bdd4"/>';
        if (c.nuisance) return `<rect width="48" height="48" fill="url(#${prefix}-nuisance)"/>`;
        return '';
    }
    return '';
}

function layerMark(layer, t, c, pop) {
    if (layer === 'land') return '';
    if (layer === 'walk' || (layer === 'flood' && c.coastal)) {
        const good = layer === 'walk' ? c.served : c.protected, ink = good ? '#347454' : layer === 'walk' ? '#80775e' : '#a95a30';
        return path('M2 12V2h10', ink, 2.4, good ? '' : 'stroke-dasharray="3 1.5"');
    }
    if (layer === 'occupancy' && LAND[t].capacity) {
        const cap = LAND[t].capacity, ratio = pop / cap;
        const bg = ratio >= 0.8 ? '#27593d' : ratio >= 0.5 ? '#6e5c1f' : '#9c4321';
        return `<g pointer-events="none"><rect x="3" y="33" width="42" height="12" rx="2" fill="${bg}" opacity=".92"/><text x="24" y="42" text-anchor="middle" fill="#fffef4" font-family="Consolas,monospace" font-size="8.5" font-weight="700">${pop}/${cap}</text></g>`;
    }
    if (layer === 'nuisance') {
        if (t === 'works') return '<rect x="2" y="2" width="44" height="44" fill="none" stroke="#5c4775" stroke-width="2.2"/>';
        if (c.nuisance && LAND[t].capacity) return '<rect x="2" y="2" width="44" height="44" fill="none" stroke="#b53d22" stroke-width="2.5" stroke-dasharray="5 2.5"/><circle cx="39" cy="9" r="6" fill="#b53d22"/><text x="39" y="12" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">!</text>';
        if (c.nuisance) return path('M2 12V2h10', '#8d4c3b', 2, 'stroke-dasharray="3 1.5"');
    }
    return '';
}

function surface(board, type) {
    return board.map((t, i) => (t === 'water') === type ? `M${i % W * S} ${Math.floor(i / W) * S}h48v48h-48Z` : '').join('');
}

const planned = path('M24 13l11 11-11 11-11-11Z', '#6f4a25', 1.6).replace('fill="none"', 'fill="#fff1ba"') + path('M18 24h12', '#765427', 2, 'stroke-dasharray="3 1.5"');
const selection = path('M2 13V2h11m22 0h11v11M2 35v11h11m22 0h11V35', '#fff8dd', 3.8) + path('M2 13V2h11m22 0h11v11M2 35v11h11m22 0h11V35', '#945b1e', 2);
// 本轮未结算草稿或回放当轮新增/修改地块的醒目角标
const draftMark = '<rect x="3" y="3" width="42" height="42" fill="none" stroke="#225f45" stroke-width="2" stroke-dasharray="4 3"/><circle cx="40" cy="8" r="4.5" fill="#225f45" stroke="#fffef4" stroke-width="1.2"/>';
const changedMark = '<rect x="2.5" y="2.5" width="43" height="43" fill="none" stroke="#b86b18" stroke-width="2.4" stroke-dasharray="5 2.5"/><path d="M36 4h8v8z" fill="#b86b18"/>';

const layerNames = { land: '用地总图', walk: '步行服务', flood: '洪涝暴露', occupancy: '入住满载', nuisance: '工坊邻避' };

export function drawMap(city, { layer = 'land', selected = -1, interactive = true, roads = [], draft = [], changed = [], prefix = '' } = {}) {
    const { board, people = [] } = city, { network, cells } = spatial(board);
    const idPrefix = prefix || (interactive ? 'site-plan' : 'replay-plan');
    const draftSet = new Set(draft);
    const changedSet = new Set(changed);
    const fronts = board.map((t, i) => planSymbols[t] ? frontage(i, board, network, cells) : -1);
    const defs = Object.entries(planSymbols).map(([key, art]) => `<g id="${idPrefix}-${key}">${art}</g>`).join('');
    const underlays = [];
    const lots = board.map((t, i) => {
        const x = i % W * S, y = Math.floor(i / W) * S, c = cells[i], ns = sides(i), face = fronts[i];
        const links = ns.map((n, d) => street(board[n]) ? d : -1).filter(d => d >= 0);
        const angle = face < 0 ? 0 : (face - 2) * 90;
        let art = '';
        if (t === 'station') {
            art = terminus(links, angle, idPrefix);
        } else if (planSymbols[t]) {
            const stem = face >= 0 ? path('M24 39v9', '#c6bda6', 5.5) + path('M24 39v9', '#f2e8d0', 3.8) : '';
            art = rotate(angle, `<use href="#${idPrefix}-${symbolName(t, i)}"/>` + stem);
        } else if (t === 'empty' && i % 5 === 1) {
            art = path('M12 32h4m-2-2v4', '#b8bdab', .7);
        }
        const grid = t === 'water' ? '' : path('M48 0H0V48', '#b8bfad', .6, 'stroke-dasharray="2 1.3"');
        const analysis = t === 'water' ? '' : relief(layer, t, c, people[i] || 0, idPrefix);
        underlays.push(`<g transform="translate(${x} ${y})">${analysis}${grid}</g>`);
        const attrs = interactive ? `data-cell="${i}" role="button" tabindex="${i === selected ? 0 : -1}" aria-pressed="${i === selected}" aria-label="${coordinate(i)} ${LAND[t].name}"` : '';
        const detail = i === selected && interactive ? ` id="${idPrefix}-detail"` : '';
        return `<g transform="translate(${x} ${y})" ${attrs}><g clip-path="url(#${idPrefix}-parcel)" pointer-events="none"><g${detail}>${art}</g>${t === 'water' ? '' : layerMark(layer, t, c, people[i] || 0)}${draftSet.has(i) ? draftMark : ''}${changedSet.has(i) ? changedMark : ''}${roads.includes(i) ? planned : ''}${i === selected ? selection : ''}</g>${interactive ? '<rect class="plan-hit" width="48" height="48" fill="transparent" pointer-events="all"/><rect class="cell-hit" x="2" y="2" width="44" height="44" rx="1" fill="none" pointer-events="none"/><path class="plan-hover" d="M37 3h8v8" fill="none" stroke="#59765d" stroke-width="1.6" pointer-events="none"/>' : ''}</g>`;
    }).join('');
    const coast = board.flatMap((t, i) => t === 'water' ? [] : sides(i).flatMap((n, d) => board[n] === 'water' ? [`<path transform="translate(${i % W * S} ${Math.floor(i / W) * S})" d="${edges[d]}"/>`] : [])).join('');
    const water = surface(board, true), land = surface(board, false);
    const cols = Array.from({ length: W }, (_, i) => `<text x="${i * S + 24}" y="-6">${String.fromCharCode(65 + i)}</text>`).join('');
    const rows = Array.from({ length: H }, (_, i) => `<text x="-10" y="${i * S + 27}">${i + 1}</text>`).join('');
    const contours = Array.from({ length: 5 }, (_, n) => `M0 ${55 + n * 6}Q90 ${13 + n * 6} 188 ${39 + n * 6}T365 ${49 + n * 5}T576 ${32 + n * 5}M0 ${349 + n * 6}Q83 ${314 + n * 7} 194 ${344 + n * 6}T434 ${360 + n * 4}T576 ${338 + n * 5}`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" class="map-svg plan-sheet" viewBox="0 0 612 480" role="${interactive ? 'group' : 'img'}" aria-label="河湾十二列九行总平面图"><defs>${defs}
    <clipPath id="${idPrefix}-parcel"><rect width="48" height="48"/></clipPath><clipPath id="${idPrefix}-land"><path d="${land}"/></clipPath><clipPath id="${idPrefix}-water"><path d="${water}"/></clipPath>
    <pattern id="${idPrefix}-waves" width="46" height="25" patternUnits="userSpaceOnUse"><path d="M4 10q4-1.8 9 0m15 9q3-1 6 0" stroke="#d7e7d8" fill="none" stroke-width=".9"/></pattern>
    <pattern id="${idPrefix}-gap" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#eae6d8"/>${path('M-1 1l2-2M0 7l7-7m-1 8 2-2', '#c4baa3', .9)}</pattern>
    <pattern id="${idPrefix}-risk" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f4d4b4"/>${path('M-1 1l2-2M0 6l6-6m-1 7 2-2', '#c28659', 1.2)}</pattern>
    <pattern id="${idPrefix}-nuisance" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#f3ddd4"/>${path('M-1 1l2-2M0 7l7-7m-1 8 2-2', '#b35c47', 1.15)}</pattern>
    </defs><rect width="612" height="480" fill="#f6f3e7"/><g transform="translate(${ox} ${oy})">
    <g pointer-events="none"><rect width="${width}" height="${height}" fill="#9abeb8"/><path d="${water}" fill="url(#${idPrefix}-waves)"/><path d="${land}" fill="#e8eadb"/>
    <g clip-path="url(#${idPrefix}-land)">${path(contours, '#c6cbb5', .65)}</g>
    ${underlays.join('')}<g fill="none" stroke="#67958d" stroke-width="5">${coast}</g><g fill="none" stroke="#ede0bd" stroke-width="2.8">${coast}</g>${roadNetwork(board, network, fronts)}</g>
    ${lots}<g pointer-events="none" fill="#4a706a" clip-path="url(#${idPrefix}-water)"><text x="550" y="179" writing-mode="vertical-rl" font-size="11" font-family="serif" letter-spacing="3">西湾水道</text></g>
    <rect width="${width}" height="${height}" fill="none" stroke="#9aa995" stroke-width=".85" pointer-events="none"/><g class="axis" pointer-events="none">${cols}${rows}</g>
    </g><g class="plan-imprint" pointer-events="none" fill="#526455" font-family="Consolas,monospace" font-size="8">
    <text x="22" y="470">${layerNames[layer] || '用地总图'}　/　${coordinate(0)}–${coordinate(W * H - 1)}</text>
    <g transform="translate(442 462)"><path d="M0 0h48v3H0z" fill="#56695e"/><path d="M48 0h48v3H48z" fill="none" stroke="#56695e" stroke-width=".7"/><text x="0" y="11">0</text><text x="96" text-anchor="end" y="11">2 格</text></g>
    <path d="M571 471l3.8-12 3.8 12-3.8-3Z" fill="#476356"/><text x="582" y="469">N</text></g></svg>`;
}

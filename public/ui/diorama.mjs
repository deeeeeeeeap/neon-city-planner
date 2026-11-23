// 可旋转立体纸模组件：支持五图层分析、草稿标示与可选 3D 坐标标尺
import { WIDTH as W, HEIGHT as H, LAND, coordinate } from '../model/catalog.mjs';
import { buildScene, selectionFaces, routeFaces, draftFaces } from './paper/scene.mjs';
import { camera, FRAME, renderScene, shadowMap } from './paper/render.mjs';

export function revealPaperLot(scroll, index, rotation) {
    const canvas = scroll?.querySelector('.paper-canvas');
    if (!canvas || scroll.clientWidth >= scroll.scrollWidth) return;
    const [x] = camera(rotation)([index % W + .5, Math.floor(index / W) + .5, 0]);
    const left = x / FRAME[0] * canvas.clientWidth, pad = canvas.clientWidth * .055;
    if (left - pad < scroll.scrollLeft || left + pad > scroll.scrollLeft + scroll.clientWidth)
        scroll.scrollLeft = left - scroll.clientWidth / 2;
}

const directions = ['东南', '东北', '西北', '西南'];
const layers = { land: '用地模型', walk: '步行分析', flood: '洪涝分析', occupancy: '入住满载', nuisance: '工坊邻避' };
let observer, cached;
const frames = new WeakMap();

function compass(rotation) {
    const proj = camera(rotation), a = proj([5, 4, 0]), b = proj([5, 3, 0]);
    const angle = Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI;
    return `<svg class="paper-compass" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/><g transform="rotate(${angle} 22 22)"><path d="M22 7l-4 21 4-4 4 4z" fill="#ead89f"/><path d="M22 37l-3-10 3-3 3 3z" fill="#85a297"/></g></svg>`;
}

// 沿当前旋转视角两条无遮挡的前缘（最大 u 与最大 v）投影 A–L 与 1–9 标尺，方便课堂口头报坐标定位
export function coordinateRuler(rotation) {
    const p = camera(rotation);
    const colY = rotation === 0 || rotation === 3 ? H + 0.45 : -0.45;
    const rowX = rotation === 0 || rotation === 1 ? W + 0.45 : -0.45;
    const cols = Array.from({ length: W }, (_, c) => {
        const [x, y] = p([c + 0.5, colY, -.30]);
        return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${String.fromCharCode(65 + c)}</text>`;
    }).join('');
    const rows = Array.from({ length: H }, (_, r) => {
        const [x, y] = p([rowX, r + 0.5, -.30]);
        return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${r + 1}</text>`;
    }).join('');
    return `<svg class="paper-coords" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">${cols}${rows}</svg>`;
}

export function diorama(city, { selected, layer, rotation = 0, labels = true }) {
    const t = city.board[selected], p = camera(rotation), coords = [[0, 0], [W, 0], [W, H], [0, H]];
    const ground = coords.map(([x, y]) => { const [a, b] = p([x, y, -.43]); return (a + 5) + ',' + (b + 14); }).join(' ');
    return `<section class="paper-model model-svg" role="group" aria-label="可旋转的河湾街区纸模">
    <svg class="paper-underlay" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="desk-shadow" x="-30%" y="-50%" width="160%" height="200%"><feGaussianBlur stdDeviation="9"/></filter></defs><polygon points="${ground}" fill="#101f1d" opacity=".48" filter="url(#desk-shadow)"/></svg>
    <canvas class="paper-canvas" aria-hidden="true"></canvas>
    ${labels ? coordinateRuler(rotation) : ''}
    <button type="button" class="paper-key" data-cell="${selected}" aria-label="${coordinate(selected)} ${LAND[t].name}，方向键选择相邻地块">${coordinate(selected)}</button>
    <div class="paper-plate" aria-hidden="true"><i></i><div><small>FIELD MODEL &nbsp; / &nbsp; ${String(rotation * 90).padStart(3, '0')}°</small><b>${layers[layer] || '用地模型'}</b></div></div>
    <div class="paper-bearing" aria-hidden="true">${compass(rotation)}<small>指北针</small></div>
    <div class="paper-readout" aria-hidden="true"><i></i><span>选中 ${coordinate(selected)} · ${LAND[t].name}</span></div>
    <small class="paper-angle" aria-hidden="true">自${directions[rotation]}观察</small>
    </section>`;
}

export function hitPaper(canvas, clientX, clientY) {
    const frame = frames.get(canvas); if (!frame) return -1;
    const r = canvas.getBoundingClientRect(), x = Math.floor((clientX - r.left) * frame.width / r.width), y = Math.floor((clientY - r.top) * frame.height / r.height);
    return x < 0 || y < 0 || x >= frame.width || y >= frame.height ? -1 : frame.ids[y * frame.width + x] - 1;
}

export function mountPaper(canvas, city, ui, roads = [], draftCells = []) {
    observer?.disconnect();
    if (!canvas) return;
    const { board, people } = city, { selected, rotation, layer } = ui;
    if (cached?.board !== board || cached.layer !== layer || (layer === 'occupancy' && cached.people !== people)) {
        const faces = buildScene(board, layer, people);
        cached = { board, layer, people, faces, shadow: shadowMap(faces) };
    }
    const scene = cached, faces = scene.faces.concat(draftFaces(draftCells), routeFaces(roads), selectionFaces(board, selected));
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) { canvas.closest('.paper-model').innerHTML = '<p class="paper-fallback">当前浏览器无法绘制纸模，可切换图纸继续。</p>'; return; }
    let lastWidth = 0, lastHeight = 0;
    function draw() {
        const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
        const ratio = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
        const w = Math.round(r.width * ratio), h = Math.round(r.height * ratio);
        if (lastWidth === w && lastHeight === h) return;
        lastWidth = w; lastHeight = h;
        const frame = renderScene(faces, scene.shadow, rotation, w, h, selected);
        canvas.width = w; canvas.height = h;
        ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.pixels.buffer), w, h), 0, 0);
        frames.set(canvas, { width: w, height: h, ids: frame.ids });
    }
    draw();
    observer = new ResizeObserver(draw); observer.observe(canvas);
    const tag = canvas.parentElement.querySelector('.paper-readout span');
    canvas.addEventListener('pointermove', e => {
        const i = hitPaper(canvas, e.clientX, e.clientY);
        canvas.style.cursor = i < 0 ? 'default' : 'pointer';
        tag.textContent = i < 0 ? '选中 ' + coordinate(selected) + ' · ' + LAND[board[selected]].name : '指向 ' + coordinate(i) + ' · ' + LAND[board[i]].name;
    });
    canvas.addEventListener('pointerleave', () => { tag.textContent = '选中 ' + coordinate(selected) + ' · ' + LAND[board[selected]].name; });
}

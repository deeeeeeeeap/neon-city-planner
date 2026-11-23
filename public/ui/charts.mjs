// 课堂展板内置双轴权衡散点图（纯 SVG，含零建设基准、目标达标区、V1->V2 修订箭头与点击回放）
import { ALL_METRICS, METRICS, isV3, scenarioSpec } from '../model/catalog.mjs';
import { esc, fmt } from './common.mjs';

function niceBounds(values) {
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { min = Math.max(0, min - 10); max += 10; }
    const pad = Math.max(4, (max - min) * 0.14);
    return [Math.max(0, Math.floor(min - pad)), Math.ceil(max + pad)];
}

export function availableAxes(version) {
    return Object.entries(isV3(version) ? ALL_METRICS : METRICS);
}

// 在当前散点双轴上自动挑选差异最显著的两组方案（归一化欧氏距离最大），便于教师一键开启辩论对比
export function pickContrastingPair(plans, xKey, yKey) {
    if (!Array.isArray(plans) || plans.length < 2) return [];
    const xs = plans.map(p => p.metrics?.[xKey] ?? 0), ys = plans.map(p => p.metrics?.[yKey] ?? 0);
    const rx = Math.max(1, Math.max(...xs) - Math.min(...xs));
    const ry = Math.max(1, Math.max(...ys) - Math.min(...ys));
    let best = [plans[0].id, plans[1].id], bestDist = -1;
    for (let i = 0; i < plans.length; i++) {
        for (let j = i + 1; j < plans.length; j++) {
            const dx = (xs[i] - xs[j]) / rx, dy = (ys[i] - ys[j]) / ry;
            const d = dx * dx + dy * dy;
            if (d > bestDist) { bestDist = d; best = [plans[i].id, plans[j].id]; }
        }
    }
    return best;
}

export function tradeoffChart({ scenario, version, plans, baseline, xKey, yKey, compareIds = [] }) {
    const spec = scenarioSpec(scenario, version);
    const xm = ALL_METRICS[xKey] || METRICS.population;
    const ym = ALL_METRICS[yKey] || METRICS.access;
    const xGoal = spec.goals.find(g => g[0] === xKey);
    const yGoal = spec.goals.find(g => g[0] === yKey);

    const xs = [baseline[xKey] ?? 0, ...plans.map(p => p.metrics[xKey] ?? 0)];
    const ys = [baseline[yKey] ?? 0, ...plans.map(p => p.metrics[yKey] ?? 0)];
    if (xGoal) xs.push(xGoal[1]);
    if (yGoal) ys.push(yGoal[1]);
    const [xMin, xMax] = niceBounds(xs);
    const [yMin, yMax] = niceBounds(ys);

    const W = 640, H = 310, padL = 58, padR = 26, padT = 22, padB = 46;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const px = v => padL + ((v - xMin) / Math.max(1, xMax - xMin)) * plotW;
    const py = v => padT + plotH - ((v - yMin) / Math.max(1, yMax - yMin)) * plotH;

    // 网格与刻度
    const ticks = 4;
    let grid = '';
    for (let i = 0; i <= ticks; i++) {
        const xv = Math.round(xMin + (xMax - xMin) * i / ticks);
        const yv = Math.round(yMin + (yMax - yMin) * i / ticks);
        const gx = px(xv).toFixed(1), gy = py(yv).toFixed(1);
        grid += `<line x1="${gx}" y1="${padT}" x2="${gx}" y2="${padT + plotH}" stroke="#dde1d2" stroke-dasharray="3 3"/>`;
        grid += `<text x="${gx}" y="${padT + plotH + 16}" text-anchor="middle" class="chart-tick">${fmt(xv)}</text>`;
        grid += `<line x1="${padL}" y1="${gy}" x2="${padL + plotW}" y2="${gy}" stroke="#dde1d2" stroke-dasharray="3 3"/>`;
        grid += `<text x="${padL - 8}" y="${Number(gy) + 3.5}" text-anchor="end" class="chart-tick">${fmt(yv)}</text>`;
    }

    // 课题目标达标区域高亮
    let goalZone = '';
    if (xGoal || yGoal) {
        const x1 = xGoal ? (xGoal[2] === 'min' ? px(xGoal[1]) : padL) : padL;
        const x2 = xGoal ? (xGoal[2] === 'min' ? padL + plotW : px(xGoal[1])) : padL + plotW;
        const y1 = yGoal ? (yGoal[2] === 'min' ? padT : py(yGoal[1])) : padT;
        const y2 = yGoal ? (yGoal[2] === 'min' ? py(yGoal[1]) : padT + plotH) : padT + plotH;
        const rw = Math.max(0, x2 - x1), rh = Math.max(0, y2 - y1);
        if (rw > 0 && rh > 0) {
            goalZone += `<rect x="${x1.toFixed(1)}" y="${y1.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="#c8dfb9" opacity=".38"/>`;
        }
        if (xGoal) {
            const gx = px(xGoal[1]).toFixed(1);
            goalZone += `<line x1="${gx}" y1="${padT}" x2="${gx}" y2="${padT + plotH}" stroke="#3e7350" stroke-width="1.3" stroke-dasharray="5 3"/>`;
        }
        if (yGoal) {
            const gy = py(yGoal[1]).toFixed(1);
            goalZone += `<line x1="${padL}" y1="${gy}" x2="${padL + plotW}" y2="${gy}" stroke="#3e7350" stroke-width="1.3" stroke-dasharray="5 3"/>`;
        }
    }

    // 零建设对照基准菱形
    const bx = px(baseline[xKey] ?? 0).toFixed(1), by = py(baseline[yKey] ?? 0).toFixed(1);
    const baseMark = `<g class="chart-base"><line x1="${bx}" y1="${padT}" x2="${bx}" y2="${padT + plotH}" stroke="#9ea693" stroke-width=".8"/><line x1="${padL}" y1="${by}" x2="${padL + plotW}" y2="${by}" stroke="#9ea693" stroke-width=".8"/><path d="M${bx} ${Number(by) - 7}l7 7-7 7-7-7z" fill="#fffef8" stroke="#4f6052" stroke-width="2"/><text x="${Number(bx) + 9}" y="${Number(by) + 4}" class="chart-base-label">零建设基准</text></g>`;

    // V1 -> V2 迭代修订连线箭头
    const byId = new Map(plans.map(p => [p.id, p]));
    const arrows = plans.filter(p => p.parent_id && byId.has(p.parent_id)).map(p => {
        const parent = byId.get(p.parent_id);
        const x1 = px(parent.metrics[xKey] ?? 0).toFixed(1), y1 = py(parent.metrics[yKey] ?? 0).toFixed(1);
        const x2 = px(p.metrics[xKey] ?? 0).toFixed(1), y2 = py(p.metrics[yKey] ?? 0).toFixed(1);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8e6224" stroke-width="1.6" stroke-dasharray="4 2.5" marker-end="url(#rev-arrow)"/>`;
    }).join('');

    // 各小组方案点（含简单标签纵向避让，避免同点位小组名重叠遮挡）
    const selectedSet = new Set(compareIds);
    const placedLabels = [];
    const dots = plans.map(p => {
        const x = px(p.metrics[xKey] ?? 0), y = py(p.metrics[yKey] ?? 0);
        const met = spec.goals.filter(g => (g[2] === 'min' ? (p.metrics[g[0]] ?? 0) >= g[1] : (p.metrics[g[0]] ?? 0) <= g[1])).length;
        const picked = selectedSet.has(p.id);
        const highEvict = (p.metrics.displaced ?? 0) > 16;
        const fill = met === spec.goals.length ? '#2a6b48' : met >= 2 ? '#59858d' : '#a66d4a';
        const label = esc(p.team) + (p.revision > 1 ? ` V${p.revision}` : '');
        const labelAnchor = x > padL + plotW - 70 ? 'end' : 'start';
        const labelDx = labelAnchor === 'end' ? -9 : 9;
        let ly = y + 3.5;
        for (let tries = 0; tries < 5; tries++) {
            if (!placedLabels.some(([ox, oy]) => Math.abs(ox - (x + labelDx)) < 68 && Math.abs(oy - ly) < 12)) break;
            ly += (tries % 2 === 0 ? -13 : 13) * Math.ceil((tries + 1) / 2);
            ly = Math.max(padT + 10, Math.min(padT + plotH - 4, ly));
        }
        placedLabels.push([x + labelDx, ly]);
        return `<g class="chart-point" data-plan="${p.id}" role="button" tabindex="0" aria-label="${label}：${xm.name} ${p.metrics[xKey] ?? 0}${xm.unit}，${ym.name} ${p.metrics[yKey] ?? 0}${ym.unit}"><title>${label}&#10;${xm.name}：${fmt(p.metrics[xKey] ?? 0)}${xm.unit}&#10;${ym.name}：${fmt(p.metrics[yKey] ?? 0)}${ym.unit}&#10;目标达成：${met}/${spec.goals.length}${highEvict ? '&#10;注意：迁出原住民较多（' + p.metrics.displaced + '人）' : ''}</title>${picked ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.5" fill="none" stroke="#c88a28" stroke-width="2.4"/>` : ''}${highEvict ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.2" fill="none" stroke="#c0472b" stroke-width="1.6" stroke-dasharray="2.5 1.5"/>` : ''}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.8" fill="${fill}" stroke="#fffef8" stroke-width="1.5"/><text x="${(x + labelDx).toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${labelAnchor}" class="chart-dot-label">${label}</text></g>`;
    }).join('');

    return `<svg class="tradeoff-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="全班方案双轴权衡散点图：横轴 ${xm.name}，纵轴 ${ym.name}">
    <defs><marker id="rev-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1l7 3-7 3z" fill="#8e6224"/></marker></defs>
    <rect width="${W}" height="${H}" rx="8" fill="#fbfaf2"/>
    ${goalZone}${grid}
    <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#9ea894"/>
    ${baseMark}${arrows}${dots}
    <text x="${padL + plotW / 2}" y="${H - 8}" text-anchor="middle" class="chart-axis-title">${xm.name}（${xm.unit}）</text>
    <text x="16" y="${padT + plotH / 2}" text-anchor="middle" transform="rotate(-90 16 ${padT + plotH / 2})" class="chart-axis-title">${ym.name}（${ym.unit}）</text>
    </svg>`;
}

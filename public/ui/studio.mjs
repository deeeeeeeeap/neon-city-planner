// 规划工作台主视图：五图层空间诊断、防剧透分级预判、事前假设前置与分期拨款/事件公告
import {
    METRICS, EQUITY_METRICS, LAND, TOOLS, TERMS, PROJECTS, ROAD_WORK, POLICY,
    LEGACY_RULESET, FORECAST_MODES, isV3, scenarioSpec, coordinate, goalText, goalMet
} from '../model/catalog.mjs';
import { forecast, routeLabel } from './proposal.mjs';
import { spatial, allowance, upgrade } from '../model/simulation.mjs';
import { diorama } from './diorama.mjs';
import { drawMap, frontageNote } from './map.mjs';
import { clearTool } from './art.mjs';
import { planKey } from './plan-symbols.mjs';
import { icon, metricIcons, fmt, diff, value, esc } from './common.mjs';

export const LAYERS = { land: '用地', walk: '步行', flood: '洪涝', occupancy: '入住', nuisance: '邻避' };

// 提取本轮未结算草稿所涉及的地块编号，在地图上醒目标示
export function draftParcelIds(draft = []) {
    const out = [];
    for (const a of draft) {
        out.push(a.at);
        if (Array.isArray(a.roads)) out.push(...a.roads);
    }
    return out;
}

export function metricsBand(metrics, showEquity = false) {
    const core = '<div class="metrics">' + Object.entries(METRICS).map(([key, m]) =>
        `<div class="metric"><span>${icon(metricIcons[key])}${m.name}</span><strong>${fmt(metrics[key])}<small>${m.unit}</small></strong></div>`).join('') + '</div>';
    if (!showEquity || metrics.displaced === undefined) return core;
    return core + `<div class="equity-strip" aria-label="社会公平与环境代价指标">
        <span class="equity-pill ${metrics.displaced > 0 ? 'warn' : ''}"><b>${EQUITY_METRICS.displaced.name}</b> ${fmt(metrics.displaced)} 人</span>
        <span class="equity-pill ${metrics.nuisance > 24 ? 'warn' : ''}"><b>${EQUITY_METRICS.nuisance.name}</b> ${fmt(metrics.nuisance)} 人</span>
        <span class="equity-note">规划伦理提示：除五项总量外，始终追问代价落在了哪些居民身上</span>
    </div>`;
}

export function goalList(city) {
    const spec = scenarioSpec(city.id, city.version);
    return spec.goals.map(g =>
        `<li><span class="goal-tick ${goalMet(city.metrics, g) ? 'yes' : ''}">${goalMet(city.metrics, g) ? '✓' : '○'}</span><span>${goalText(g)}</span><strong>${value(city.metrics, g[0])}</strong></li>`).join('');
}

function landLegend(plan) {
    const keys = plan
        ? [['home', '低层住宅'], ['midrise', '集合住宅'], ['market', '商业'], ['works', '工坊'], ['service', '社区中心'], ['green', '雨水花园'], ['station', '交通站'], ['road', '支路']]
        : [['home', '住宅'], ['market', '商业'], ['works', '工坊'], ['service', '服务'], ['green', '绿地'], ['road', '道路']];
    return keys.map(([k, name]) => `<span>${plan ? planKey(k) : '<i style="--swatch:' + LAND[k].color + '"></i>'}${name}</span>`).join('');
}

export function layerLegend(layer, isPlan) {
    if (layer === 'land') return landLegend(isPlan);
    if (layer === 'walk') return '<span><i class="cover-key"></i>服务步行圈（≤4段）</span><span><i class="gap-key"></i>服务圈外</span>';
    if (layer === 'flood') return '<span><i class="risk-key"></i>临水未保护</span><span><i class="cover-key"></i>花园保护</span>';
    if (layer === 'occupancy') return '<span><i class="occ-high"></i>高入住（≥80%）</span><span><i class="occ-mid"></i>中等（50–79%）</span><span><i class="occ-low"></i>空置/偏低（&lt;50%）</span>';
    return '<span><i class="nuis-src"></i>工坊源点</span><span><i class="nuis-zone"></i>邻避影响带</span><span><i class="nuis-hit"></i>受扰住宅</span>';
}

// 依据课堂事件披露配置决定公告牌展示内容（提前公开 / 仅预警方向 / 第 3 轮现场触发）
function eventBulletin(c, sc, cfg) {
    const v3 = isV3(c.version);
    const mode = cfg.revealEvent || 'upfront';
    const r = c.round;
    let body = '';
    if (mode === 'surprise' && r < POLICY.eventRound) {
        body = '<p>本课堂采用<b>不确定性韧性挑战</b>：第 3 轮将现场公布外部情景变化。请先读懂现有水岸、服务圈与工坊分布，为不可预知的风险留出预算与空间弹性。</p>';
    } else if (mode === 'hint' && r < POLICY.eventRound) {
        body = `<p><b>情景预警</b>：${sc.eventHint}</p><p class="subtle">精确影响参数将在第 ${POLICY.eventRound} 轮正式生效时公布。</p>`;
    } else {
        const phase1 = `<p><b>第 ${POLICY.eventRound} 轮 · ${sc.event}：</b>${sc.eventText}</p>`;
        const phase2 = v3 && sc.phase2Event
            ? (mode === 'surprise' && r < POLICY.secondEventRound
                ? `<p class="subtle">第 ${POLICY.secondEventRound} 轮仍有二阶段演进情景，届时现场公布。</p>`
                : `<p><b>第 ${POLICY.secondEventRound} 轮 · ${sc.phase2Event}：</b>${sc.phase2Text}</p>`)
            : '';
        body = phase1 + phase2;
    }
    const grantInfo = v3 ? `<p class="grant-note"><b>分期更新拨款：</b>第 2 轮末到账 +${POLICY.grantRounds[2]} 万，第 4 轮末到账 +${POLICY.grantRounds[4]} 万，支持分期滚动调整。</p>` : '';
    const promptLine = cfg.prompt ? `<p class="discussion"><b>本课思考题：</b>${esc(cfg.prompt)}</p>` : `<p class="discussion">${sc.question}</p>`;
    return `<section class="paper brief"><div class="eyebrow">FIELD BULLETIN · 课题情景</div><h2>${icon('flag')} ${mode === 'surprise' && r < POLICY.eventRound ? '中期外部情景（待公布）' : sc.event}</h2>${body}${grantInfo}${promptLine}</section>`;
}

const HYPOTHESIS_STARTERS = [
    ['受益街区', '本轮调整预计让【某地块】的居民获得服务/保护，代价是：'],
    ['控风险', '预计能压低洪涝暴露或邻避受扰，同时不拆迁原住民：'],
    ['看长期', '前期先铺关键支路/补设施，预计第 3 轮事件后回报显现：']
];

export function studio(s, ui, plan, activeConfig) {
    const c = s.city, sc = scenarioSpec(c.id, c.version), done = c.round > TERMS, at = ui.selected, t = c.board[at];
    const geography = spatial(c.board), info = geography.cells[at];
    const front = ui.view === 'plan' ? frontageNote(c.board, at, geography) : '';
    const remaining = allowance(c), old = c.version === LEGACY_RULESET, v3 = isV3(c.version), error = plan?.error;
    const fMode = activeConfig.forecast || (v3 ? 'spatial' : 'full');
    const outlook = plan ? forecast(c, plan, fMode) : null, roads = plan?.action.roads ?? [];
    const draftCells = draftParcelIds(c.draft);
    const infill = plan && upgrade(c, plan.action);
    const draftSummary = c.draft.length
        ? `<p class="draft-summary"><b>本轮待结算：</b>${c.draft.map(a => coordinate(a.at) + ' ' + (a.mode === 'connect' ? '补路' : a.mode === 'infill' ? '加密' : LAND[a.type].name) + (a.roads?.length ? '+' + a.roads.length + '路' : '')).join('、')}</p>`
        : '';
    const horizonIntro = activeConfig.revealEvent === 'surprise' && c.round < POLICY.eventRound
        ? '两种方案都保持现状至第六轮（按当前规则推演）：'
        : '两种方案都保持现状至第六轮，含已知事件：';
    const nextGrant = v3 ? (c.round <= 2 ? `第 2 轮结算后 +${POLICY.grantRounds[2]} 万拨款` : c.round <= 4 ? `第 4 轮结算后 +${POLICY.grantRounds[4]} 万拨款` : '收官阶段无新拨款') : '';
    const lockedBanner = s.room?.locked ? '<p class="notice">教师已锁定本课堂提交，当前仅可本地推演与导出 CSV。</p>' : '';

    return `<section class="page-title"><div><div class="eyebrow"><b>FIELD STUDY ${sc.no}</b><i></i>规划设计实验${s.revision > 1 ? ` · 修订版 V${s.revision}` : ''}</div><h1>${sc.name}<span class="tag">${sc.topic}</span>${activeConfig.noEviction ? '<span class="tag warn-tag">零拆迁红线</span>' : ''}</h1><p>${sc.brief}</p></div><div class="buttons"><button class="outline" data-do="warmup">${icon('bulb')} 5分钟微实验</button><button class="outline" data-do="scenarios">${icon('swap')} 切换课题</button></div></section>
 ${lockedBanner}
 ${metricsBand(c.metrics, v3)}
 <div class="workgrid"><section class="map-panel paper"><header class="panel-head"><div><div class="eyebrow">PLANNING ATLAS</div><h2>${icon(ui.view === 'model' ? 'layers' : 'map')} ${ui.view === 'model' ? '街区纸模' : '总平面图'}</h2></div><div class="map-options"><div class="layer-switch" aria-label="视图方式"><button data-view="plan" aria-pressed="${ui.view === 'plan'}">图纸</button><button data-view="model" aria-pressed="${ui.view === 'model'}">纸模</button></div><div class="layer-switch" aria-label="地图图层">${Object.entries(LAYERS).map(([k, n]) => `<button data-layer="${k}" aria-pressed="${ui.layer === k}">${n}</button>`).join('')}</div></div></header>
 <div class="map-guide"><span>操作指引</span> ${ui.view === 'model' ? '点屋顶或地面选地；旋转模型可查看楼后地块，可开关坐标标尺方便课堂指认。' : '点建筑或地块查看现状；绿色虚框为本轮未结算草稿，菱形为拟建支路。方向键可选地。'}</div>
 <div class="map-scroll ${ui.zoom ? 'zoomed' : ''}">${ui.view === 'model' ? diorama(c, { layer: ui.layer, selected: at, rotation: ui.rotation, labels: ui.labels }) : drawMap(c, { layer: ui.layer, selected: at, roads, draft: draftCells })}</div>
 <div class="map-caption"><div class="legend ${ui.view === 'model' ? 'model-legend' : ''}">${layerLegend(ui.layer, ui.view === 'plan')}</div>${roads.length ? '<span class="route-key">◇ 拟建支路</span>' : ''}${draftCells.length ? '<span class="draft-key">▢ 本轮草稿</span>' : ''}<div class="map-controls">${ui.view === 'model' ? `<button data-do="toggle-labels" aria-pressed="${ui.labels}" title="${ui.labels ? '隐藏坐标标尺' : '显示坐标标尺'}">坐</button><button data-do="rotate-left" aria-label="向左旋转纸模九十度" title="向左旋转">↶</button><button data-do="rotate" aria-label="向右旋转纸模九十度" title="向右旋转">↷</button>` : ''}<button data-do="zoom" aria-label="${ui.zoom ? '缩小地图' : '放大地图'}" title="${ui.zoom ? '缩小地图' : '放大地图'}">${icon(ui.zoom ? 'minus' : 'plus')}</button></div></div>
 <div class="inspect">${front ? '<svg class="plan-detail" viewBox="0 0 48 48" aria-hidden="true"><use href="#site-plan-detail"/></svg>' : ''}<span class="loc">${icon('pin')}${coordinate(at)}</span><div><strong>${LAND[t].name}</strong>${front ? '<p>' + front + '</p>' : ''}<p>${t === 'water' ? '保留水域 · 不可建设' : (info.connected ? '路网已接通' : '未接通西站') + ' · ' + (info.served ? '服务步行 ' + info.steps + ' 段' : '社区服务圈外') + (info.coastal ? ' · ' + (info.protected ? '临水有保护' : '临水未保护') : '') + (info.nuisance ? ' · 紧邻工坊受扰' : '') + (LAND[t].capacity ? ' · 实住 ' + c.people[at] + '/' + LAND[t].capacity + ' 人' : '')}</p></div></div>
 ${done ? '' : `<div class="plot-dock"><label for="quick-tool">当前工具<select id="quick-tool">${TOOLS.map(k => '<option value="' + k + '" ' + (k === ui.tool ? 'selected' : '') + '>' + LAND[k].name + '</option>').join('')}</select></label><div><small>${error || (plan.connectOnly ? '保留原用地' : LAND[ui.tool].name) + (roads.length ? ' · 配套 ' + roads.length + ' 格路' : '')}</small><button data-do="plot-place" class="outline" ${error ? 'disabled' : ''}>${coordinate(at)} · ${error ? '不可施工' : '落图 ' + plan.cost + ' 万'}</button></div><a href="#project-preview">查看选址诊断 ↓</a></div>`}
 </section>
 <aside class="action-panel paper"><div class="turn-block"><div class="eyebrow pale">PLANNING CYCLE <span>${done ? '已完成' : '进行中'}</span></div><div class="turnline"><h2>${done ? '期末复盘' : '第 ' + String(c.round).padStart(2, '0') + ' 轮'}</h2><span>/ 06 轮</span></div><div class="steps">${Array.from({ length: 6 }, (_, i) => '<i class="' + (i < c.turns.length ? 'past' : i + 1 === c.round ? 'now' : '') + '"></i>').join('')}</div><p>${done ? '六轮记录已归档，可导出并参与课堂讲评。' : old ? '旧版课堂 · 本轮剩余 ' + remaining.actions + ' 项行动' : '本轮剩余 <b>' + remaining.projects + ' / ' + PROJECTS + '</b> 项目 · <b>' + remaining.roads + ' / ' + ROAD_WORK + '</b> 格道路'}${!done && nextGrant ? '<span class="grant-pill">' + nextGrant + '</span>' : ''}</p></div>
 ${done ? `<div class="tool-box"><h3>课题目标</h3><ul class="goals">${goalList(c)}</ul><button class="primary wide" data-do="report">打开方案复盘 ${icon('arrow')}</button></div>` : `<div class="tool-box"><div class="row"><h3>用地工具</h3>${!s.room ? `<label class="inline-mode" title="空间诊断模式防剧透，迫使自己读图层推理"><select id="practice-forecast" aria-label="预判显示档位">${Object.entries(FORECAST_MODES).map(([k, label]) => `<option value="${k}" ${k === fMode ? 'selected' : ''}>${label}</option>`).join('')}</select></label>` : `<span class="subtle">${FORECAST_MODES[fMode]}</span>`}</div><div class="tools">${TOOLS.map((k, index) => `<button data-tool="${k}" aria-pressed="${ui.tool === k}">${k === 'clear' ? clearTool : ui.view === 'plan' ? planKey(k) : '<i class="paper-tool" aria-hidden="true" style="--tool-x:' + (index * 100 / (TOOLS.length - 2)) + '%"></i>'}<span>${LAND[k].name}<small>${upgrade(c, { at, type: k }) ? (LAND.midrise.cost - LAND.home.cost) + ' 万加密' : LAND[k].cost + ' 万'}</small></span></button>`).join('')}</div>
 <p class="tool-hint">${ui.tool === 'road' && !old ? '可逐格修路，也可点远处空地连铺。点未接路的既有建筑，只补路、保留原用地。' : LAND[ui.tool].hint}</p>
 ${plan.route?.length ? `<div class="route-choice"><b>${plan.connectOnly ? '为既有用地补路' : '这块地尚未接路'}</b>${plan.connectOnly ? '' : `<div class="layer-switch" role="group" aria-label="施工方式"><button data-do="link-route" aria-pressed="${plan.linked}">配套接路</button><button data-do="single-site" aria-pressed="${!plan.linked}">仅做本格</button></div>`}<small>${plan.linked ? '拟建 ' + roads.length + ' 格：' + routeLabel(plan) + '。' : '不附带铺路，可自行选择路段。'}</small></div>` : plan.route === null ? '<p class="notice">没有可穿过空地的接入线路。可调整选址，或先腾出通道。</p>' : ''}
 <div class="preview" id="project-preview" tabindex="-1"><div><b>${infill ? '原址加密' : fMode === 'spatial' ? '空间诊断（防剧透）' : '方案预判'}</b><span>${coordinate(at)} · ${LAND[ui.tool].name}</span></div>
 ${error ? `<p>${error}</p>` : `<p class="site-finding">${outlook.finding}</p><p class="expense">总支出 ${plan.cost} 万${plan.relocation ? '（含安置费 ' + plan.relocation + ' 万）' : ''}${old ? '' : ' · ' + [plan.projects ? plan.projects + ' 个项目' : '', plan.roads ? plan.roads + ' 格道路' : ''].filter(Boolean).join(' + ')}</p>
 ${fMode === 'spatial'
        ? '<small>课堂防剧透模式已开启：请结合步行/洪涝/邻避图层自行推演指标走势，并在下方先写下本轮假设。</small>'
        : `<p><b>本轮末</b>　${outlook.now}</p><small>与不做此项相比；本轮经营净收入${outlook.net ? ' ' + diff(outlook.net) + ' 万' : '持平'}。</small>${outlook.end ? `<details class="horizon"><summary>如果以后不再建设，期末会怎样？</summary><p>${horizonIntro}${outlook.end}。</p></details>` : ''}`}`}</div>
 <button class="primary wide" data-do="place" ${error ? 'disabled' : ''}>${icon('plus')} ${ui.tool === 'clear' ? '拆除' : infill ? '加密' : plan.connectOnly ? '补接支路' : plan.linked ? '连路落图' : '落图'} · ${coordinate(at)}${error ? '' : ' · ' + plan.cost + ' 万'}</button>
 <div class="hypothesis-box"><div class="row"><b>本轮假设（结算时对照实测）</b><div class="chip-row">${HYPOTHESIS_STARTERS.map(([tag, text]) => `<button type="button" class="chip" data-starter="${esc(text)}">${tag}</button>`).join('')}</div></div>
 <textarea id="hypothesis" maxlength="180" placeholder="落图或结算前写下判断：谁会受益？代价落在哪？结算弹窗将直接与实际结果核对。">${esc(s.notes?.[c.round - 1])}</textarea>
 <details class="role-card"><summary>小组分工质疑清单（制图者 vs 质疑者）</summary><ul><li><b>制图者</b>：指出地块编号与对应图层证据（步行/洪涝/入住/邻避）。</li><li><b>质疑者</b>：这项工程会让谁受损？不拆迁或换临路地块是否更划算？</li></ul></details></div>
 ${draftSummary}
 <div class="action-foot"><button data-do="undo" ${c.draft.length ? '' : 'disabled'}>${icon('undo')} 撤销${c.draft.length ? '（' + c.draft.length + '）' : ''}</button><button class="advance" data-do="advance">${c.round === 6 ? '期末结算' : '结算本轮'} ${icon('arrow')}</button></div></div>`}
 </aside></div>
 <div class="below"><section class="paper brief"><div class="eyebrow">DESIGN BRIEF</div><h2>${icon('target')} 期末验收目标</h2><ul class="goals">${goalList(c)}</ul>${s.parentPlan ? `<p class="subtle">本轮正基于 V${s.parentPlan.revision} 初稿迭代修订，复盘页将自动生成两版对照。</p>` : ''}</section>
 ${eventBulletin(c, sc, activeConfig)}</div>
 ${c.history.length > 1 ? `<button class="outline" data-do="report">${icon('chart')} 查看逐轮记录</button>` : ''}`;
}

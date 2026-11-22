import { SCENARIOS, METRICS, LAND, TOOLS, TERMS, ACTIONS, coordinate, goalText, goalMet } from '../model/catalog.mjs';
import { settle, place, spatial, reason } from '../model/simulation.mjs';
import { diorama } from './diorama.mjs';
import { drawMap } from './map.mjs';
import { miniature } from './art.mjs';
import { icon, metricIcons, fmt, diff, value, esc } from './common.mjs';
const layers = { land: '用地', walk: '步行', flood: '洪涝' };
export function metricsBand(metrics) { return '<div class="metrics">' + Object.entries(METRICS).map(([key, m]) => `<div class="metric"><span>${icon(metricIcons[key])}${m.name}</span><strong>${fmt(metrics[key])}<small>${m.unit}</small></strong></div>`).join('') + '</div>'; }
export function goalList(city) { return SCENARIOS[city.id].goals.map(g => `<li><span class="goal-tick ${goalMet(city.metrics, g) ? 'yes' : ''}">${goalMet(city.metrics, g) ? '✓' : '○'}</span><span>${goalText(g)}</span><strong>${value(city.metrics, g[0])}</strong></li>`).join(''); }
function landLegend() { return [['home', '住宅'], ['market', '商业'], ['works', '工坊'], ['service', '服务'], ['green', '绿地'], ['road', '道路']].map(([t, n]) => `<span><i style="--swatch:${LAND[t].color}"></i>${n}</span>`).join(''); }
export function studio(s, ui) {
    const c = s.city, sc = SCENARIOS[c.id], done = c.round > TERMS, at = ui.selected, t = c.board[at], info = spatial(c.board).cells[at];
    const action = { at, type: ui.tool }, error = reason(c, action);
    const base = done ? null : settle(c);
    const next = error ? null : settle(place(c, action));
    const impact = next ? Object.keys(METRICS).filter(k => k !== 'budget' && next.metrics[k] !== base.metrics[k]).map(k => METRICS[k].name + ' ' + diff(next.metrics[k] - base.metrics[k]) + (k === 'access' ? ' 个百分点' : METRICS[k].unit)).join(' · ') : '';
    return `<section class="page-title"><div><div class="eyebrow"><b>FIELD STUDY ${sc.no}</b><i></i>规划设计实验</div><h1>${sc.name}<span class="tag">${sc.topic}</span></h1><p>${sc.brief}</p></div><button class="outline" data-do="scenarios">${icon('swap')} 切换课题</button></section>
 ${metricsBand(c.metrics)}
 <div class="workgrid"><section class="map-panel paper"><header class="panel-head"><div><div class="eyebrow">PLANNING ATLAS</div><h2>${icon(ui.view==='model'?'layers':'map')} ${ui.view==='model'?'街区纸模':'总平面图'}</h2></div><div class="map-options"><div class="layer-switch" aria-label="视图方式"><button data-view="plan" aria-pressed="${ui.view === 'plan'}">图纸</button><button data-view="model" aria-pressed="${ui.view === 'model'}">纸模</button></div><div class="layer-switch" aria-label="地图图层">${Object.entries(layers).map(([k, n]) => `<button data-layer="${k}" aria-pressed="${ui.layer === k}">${n}</button>`).join('')}</div></div></header>
 <div class="map-guide"><span>操作指引</span> ${ui.view==='model'?'点屋顶或地面选地；旋转模型可查看楼后的地块。方向键也可选地。':'选地块 → 选工具 → 看预判 → 落图。方向键可移动选区。'}</div>
 <div class="map-scroll ${ui.zoom ? 'zoomed' : ''}">${ui.view === 'model' ? diorama(c, { layer: ui.layer, selected: at, rotation: ui.rotation }) : drawMap(c, { layer: ui.layer, selected: at })}</div>
 <div class="map-caption"><div class="legend ${ui.view==='model'?'model-legend':''}">${ui.layer === 'land' ? landLegend() : ui.layer === 'walk' ? '<span><i class="cover-key"></i>服务步行圈</span><span><i class="gap-key"></i>服务圈外</span>' : '<span><i class="risk-key"></i>临水未保护</span><span><i class="cover-key"></i>花园保护</span>'}</div><div class="map-controls">${ui.view === 'model' ? '<button data-do="rotate-left" aria-label="向左旋转纸模九十度" title="向左旋转">↶</button><button data-do="rotate" aria-label="向右旋转纸模九十度" title="向右旋转">↷</button>' : ''}<button data-do="zoom" aria-label="${ui.zoom ? '缩小地图' : '放大地图'}" title="${ui.zoom ? '缩小地图' : '放大地图'}">${icon(ui.zoom ? 'minus' : 'plus')}</button></div></div>
 <div class="inspect"><span class="loc">${icon('pin')}${coordinate(at)}</span><div><strong>${LAND[t].name}</strong><p>${t === 'water' ? '保留水域 · 不可建设' : (info.connected ? '路网已接通' : '未接通西站') + ' · ' + (info.served ? '服务步行 ' + info.steps + ' 段' : '社区服务圈外') + (info.coastal ? ' · ' + (info.protected ? '临水有保护' : '临水未保护') : '') + (LAND[t].capacity ? ' · 实住 ' + c.people[at] + ' 人' : '')}</p></div></div>
 </section>
 <aside class="action-panel paper"><div class="turn-block"><div class="eyebrow pale">PLANNING CYCLE <span>${done ? '已完成' : '进行中'}</span></div><div class="turnline"><h2>${done ? '期末复盘' : '第 ' + String(c.round).padStart(2, '0') + ' 轮'}</h2><span>/ 06 轮</span></div><div class="steps">${Array.from({ length: 6 }, (_, i) => '<i class="' + (i < c.turns.length ? 'past' : i + 1 === c.round ? 'now' : '') + '"></i>').join('')}</div><p>${done ? '六轮记录已归档，可导出并参与课堂讲评。' : '本轮还可安排 <b>' + (ACTIONS - c.draft.length) + '</b> 项行动；空轮也可结算。'}</p></div>
 ${done ? `<div class="tool-box"><h3>课题目标</h3><ul class="goals">${goalList(c)}</ul><button class="primary wide" data-do="report">打开方案复盘 ${icon('arrow')}</button></div>` : `<div class="tool-box"><div class="row"><h3>用地工具</h3><span class="subtle">选择后预判</span></div><div class="tools">${TOOLS.map((k,index) => `<button data-tool="${k}" aria-pressed="${ui.tool === k}">${k==='clear'?miniature(k):'<i class="paper-tool" aria-hidden="true" style="--tool-x:'+(index*100/(TOOLS.length-2))+'%"></i>'}<span>${LAND[k].name}<small>${LAND[k].cost} 万</small></span></button>`).join('')}</div>
 <p class="tool-hint">${LAND[ui.tool].hint}</p><div class="preview"><div><b>方案预判</b><span>${coordinate(at)} · ${LAND[ui.tool].name}</span></div><p>${error || ('与本轮不做此项相比：' + (impact || '下轮非财政指标持平') + '；结算预算 ' + diff(next.metrics.budget - base.metrics.budget) + ' 万。')}</p></div>
 <button class="primary wide" data-do="place" ${error ? 'disabled' : ''}>${icon('plus')} ${ui.tool === 'clear' ? '拆除' : '落图'}至 ${coordinate(at)}</button>
 <details class="prediction"><summary>记录本轮假设（选填）</summary><label>结算前，你预计谁会受益？<textarea id="hypothesis" maxlength="180" placeholder="例如：补一处社区中心后，服务覆盖率会提高。">${esc(s.notes?.[c.round - 1])}</textarea></label></details>
 <div class="action-foot"><button data-do="undo" ${c.draft.length ? '' : 'disabled'}>${icon('undo')} 撤销</button><button class="advance" data-do="advance">${c.round === 6 ? '期末结算' : '结算本轮'} ${icon('arrow')}</button></div></div>`}
 </aside></div>
 <div class="below"><section class="paper brief"><div class="eyebrow">DESIGN BRIEF</div><h2>${icon('target')} 期末验收目标</h2><ul class="goals">${goalList(c)}</ul></section>
 <section class="paper brief"><div class="eyebrow">FIELD BULLETIN · 第 03 轮</div><h2>${icon('flag')} ${sc.event}</h2><p>${sc.eventText}</p><p class="discussion">${sc.question}</p></section></div>
 ${c.history.length > 1 ? `<button class="outline" data-do="report">${icon('chart')} 查看逐轮记录</button>` : ''}`;
}

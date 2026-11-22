import { SCENARIOS, METRICS, LAND, TOOLS, TERMS, PROJECTS, ROAD_WORK, LEGACY_RULESET, coordinate, goalText, goalMet } from '../model/catalog.mjs';
import { forecast, routeLabel } from './proposal.mjs';
import { spatial, allowance, upgrade } from '../model/simulation.mjs';
import { diorama } from './diorama.mjs';
import { drawMap, frontageNote } from './map.mjs';
import { clearTool } from './art.mjs';
import { planKey } from './plan-symbols.mjs';
import { icon, metricIcons, fmt, diff, value, esc } from './common.mjs';
const layers = { land: '用地', walk: '步行', flood: '洪涝' };
export function metricsBand(metrics) { return '<div class="metrics">' + Object.entries(METRICS).map(([key, m]) => `<div class="metric"><span>${icon(metricIcons[key])}${m.name}</span><strong>${fmt(metrics[key])}<small>${m.unit}</small></strong></div>`).join('') + '</div>'; }
export function goalList(city) { return SCENARIOS[city.id].goals.map(g => `<li><span class="goal-tick ${goalMet(city.metrics, g) ? 'yes' : ''}">${goalMet(city.metrics, g) ? '✓' : '○'}</span><span>${goalText(g)}</span><strong>${value(city.metrics, g[0])}</strong></li>`).join(''); }
function landLegend(plan) {
    const keys = plan ? [['home','低层住宅'],['midrise','集合住宅'],['market','商业'],['works','工坊'],['service','社区中心'],['green','雨水花园'],['station','交通站'],['road','支路']] :
        [['home','住宅'],['market','商业'],['works','工坊'],['service','服务'],['green','绿地'],['road','道路']];
    return keys.map(([k,name])=>`<span>${plan?planKey(k):'<i style="--swatch:'+LAND[k].color+'"></i>'}${name}</span>`).join('');
}
export function studio(s, ui, plan) {
    const c = s.city, sc = SCENARIOS[c.id], done = c.round > TERMS, at = ui.selected, t = c.board[at], geography=spatial(c.board), info = geography.cells[at];
    const front=ui.view==='plan'?frontageNote(c.board,at,geography):'';
    const remaining=allowance(c), old=c.version===LEGACY_RULESET, error=plan?.error;
    const outlook=plan?forecast(c,plan):null, roads=plan?.action.roads??[];
    const infill=plan && upgrade(c,plan.action);
    return `<section class="page-title"><div><div class="eyebrow"><b>FIELD STUDY ${sc.no}</b><i></i>规划设计实验</div><h1>${sc.name}<span class="tag">${sc.topic}</span></h1><p>${sc.brief}</p></div><button class="outline" data-do="scenarios">${icon('swap')} 切换课题</button></section>
 ${metricsBand(c.metrics)}
 <div class="workgrid"><section class="map-panel paper"><header class="panel-head"><div><div class="eyebrow">PLANNING ATLAS</div><h2>${icon(ui.view==='model'?'layers':'map')} ${ui.view==='model'?'街区纸模':'总平面图'}</h2></div><div class="map-options"><div class="layer-switch" aria-label="视图方式"><button data-view="plan" aria-pressed="${ui.view === 'plan'}">图纸</button><button data-view="model" aria-pressed="${ui.view === 'model'}">纸模</button></div><div class="layer-switch" aria-label="地图图层">${Object.entries(layers).map(([k, n]) => `<button data-layer="${k}" aria-pressed="${ui.layer === k}">${n}</button>`).join('')}</div></div></header>
 <div class="map-guide"><span>操作指引</span> ${ui.view==='model'?'点屋顶或地面选地；旋转模型可查看楼后的地块。方向键也可选地。':'点建筑或地块查看现状；浅色步道表示临街入口，菱形表示拟建支路。方向键可选地。'}</div>
 <div class="map-scroll ${ui.zoom ? 'zoomed' : ''}">${ui.view === 'model' ? diorama(c, { layer: ui.layer, selected: at, rotation: ui.rotation }) : drawMap(c, { layer: ui.layer, selected: at, roads })}</div>
 <div class="map-caption"><div class="legend ${ui.view==='model'?'model-legend':''}">${ui.layer === 'land' ? landLegend(ui.view==='plan') : ui.layer === 'walk' ? '<span><i class="cover-key"></i>服务步行圈</span><span><i class="gap-key"></i>服务圈外</span>' : '<span><i class="risk-key"></i>临水未保护</span><span><i class="cover-key"></i>花园保护</span>'}</div>${roads.length ? '<span class="route-key">◇ 拟建支路</span>' : ''}<div class="map-controls">${ui.view === 'model' ? '<button data-do="rotate-left" aria-label="向左旋转纸模九十度" title="向左旋转">↶</button><button data-do="rotate" aria-label="向右旋转纸模九十度" title="向右旋转">↷</button>' : ''}<button data-do="zoom" aria-label="${ui.zoom ? '缩小地图' : '放大地图'}" title="${ui.zoom ? '缩小地图' : '放大地图'}">${icon(ui.zoom ? 'minus' : 'plus')}</button></div></div>
 <div class="inspect">${front?'<svg class="plan-detail" viewBox="0 0 48 48" aria-hidden="true"><use href="#site-plan-detail"/></svg>':''}<span class="loc">${icon('pin')}${coordinate(at)}</span><div><strong>${LAND[t].name}</strong>${front?'<p>'+front+'</p>':''}<p>${t === 'water' ? '保留水域 · 不可建设' : (info.connected ? '路网已接通' : '未接通西站') + ' · ' + (info.served ? '服务步行 ' + info.steps + ' 段' : '社区服务圈外') + (info.coastal ? ' · ' + (info.protected ? '临水有保护' : '临水未保护') : '') + (LAND[t].capacity ? ' · 实住 ' + c.people[at] + ' 人' : '')}</p></div></div>
 ${done?'':`<div class="plot-dock"><label for="quick-tool">当前工具<select id="quick-tool">${TOOLS.map(k=>'<option value="'+k+'" '+(k===ui.tool?'selected':'')+'>'+LAND[k].name+'</option>').join('')}</select></label><div><small>${error || (plan.connectOnly?'保留原用地':LAND[ui.tool].name)+(roads.length?' · 配套 '+roads.length+' 格路':'')}</small><button data-do="plot-place" class="outline" ${error?'disabled':''}>${coordinate(at)} · ${error?'不可施工':'落图 '+plan.cost+' 万'}</button></div><a href="#project-preview">查看选址预判 ↓</a></div>`}
 </section>
 <aside class="action-panel paper"><div class="turn-block"><div class="eyebrow pale">PLANNING CYCLE <span>${done ? '已完成' : '进行中'}</span></div><div class="turnline"><h2>${done ? '期末复盘' : '第 ' + String(c.round).padStart(2, '0') + ' 轮'}</h2><span>/ 06 轮</span></div><div class="steps">${Array.from({ length: 6 }, (_, i) => '<i class="' + (i < c.turns.length ? 'past' : i + 1 === c.round ? 'now' : '') + '"></i>').join('')}</div><p>${done ? '六轮记录已归档，可导出并参与课堂讲评。' : old ? '旧版课堂 · 本轮剩余 '+remaining.actions+' 项行动' : '本轮剩余 <b>'+remaining.projects+' / '+PROJECTS+'</b> 项目 · <b>'+remaining.roads+' / '+ROAD_WORK+'</b> 格道路'}</p></div>
 ${done ? `<div class="tool-box"><h3>课题目标</h3><ul class="goals">${goalList(c)}</ul><button class="primary wide" data-do="report">打开方案复盘 ${icon('arrow')}</button></div>` : `<div class="tool-box"><div class="row"><h3>用地工具</h3><span class="subtle">选择后预判</span></div><div class="tools">${TOOLS.map((k,index) => `<button data-tool="${k}" aria-pressed="${ui.tool === k}">${k==='clear'?clearTool:ui.view==='plan'?planKey(k):'<i class="paper-tool" aria-hidden="true" style="--tool-x:'+(index*100/(TOOLS.length-2))+'%"></i>'}<span>${LAND[k].name}<small>${upgrade(c,{at,type:k}) ? (LAND.midrise.cost-LAND.home.cost)+' 万加密' : LAND[k].cost+' 万'}</small></span></button>`).join('')}</div>
 <p class="tool-hint">${ui.tool==='road'&&!old?'可逐格修路，也可点远处空地连铺。点未接路的既有建筑，只补路、保留原用地。':LAND[ui.tool].hint}</p>
 ${plan.route?.length ? `<div class="route-choice"><b>${plan.connectOnly?'为既有用地补路':'这块地尚未接路'}</b>${plan.connectOnly?'':`<div class="layer-switch" role="group" aria-label="施工方式"><button data-do="link-route" aria-pressed="${plan.linked}">配套接路</button><button data-do="single-site" aria-pressed="${!plan.linked}">仅做本格</button></div>`}<small>${plan.linked?'拟建 '+roads.length+' 格：'+routeLabel(plan)+'。':'不附带铺路，可自行选择路段。'}</small></div>` : plan.route===null ? '<p class="notice">没有可穿过空地的接入线路。可调整选址，或先腾出通道。</p>' : ''}
 <div class="preview" id="project-preview" tabindex="-1"><div><b>${infill?'原址加密':'方案预判'}</b><span>${coordinate(at)} · ${LAND[ui.tool].name}</span></div>
 ${error ? `<p>${error}</p>` : `<p class="site-finding">${outlook.finding}</p><p class="expense">建设 ${plan.cost} 万${old?'': ' · '+[plan.projects?plan.projects+' 个项目':'',plan.roads?plan.roads+' 格道路':''].filter(Boolean).join(' + ')}</p>
 <p><b>本轮末</b>　${outlook.now}</p><small>与不做此项相比；本轮经营净收入${outlook.net? ' '+diff(outlook.net)+' 万':'持平'}。</small>
 ${outlook.end?`<details class="horizon"><summary>如果以后不再建设，期末会怎样？</summary><p>两种方案都保持现状至第六轮，含已知事件：${outlook.end}。</p></details>`:''}`}</div>
 <button class="primary wide" data-do="place" ${error ? 'disabled' : ''}>${icon('plus')} ${ui.tool==='clear'?'拆除':infill?'加密':plan.connectOnly?'补接支路':plan.linked?'连路落图':'落图'} · ${coordinate(at)}${error?'':' · '+plan.cost+' 万'}</button>
 <details class="prediction"><summary>记录本轮假设（选填）</summary><label>结算前，你预计谁会受益？<textarea id="hypothesis" maxlength="180" placeholder="例如：补一处社区中心后，服务覆盖率会提高。">${esc(s.notes?.[c.round - 1])}</textarea></label></details>
 <div class="action-foot"><button data-do="undo" ${c.draft.length ? '' : 'disabled'}>${icon('undo')} 撤销</button><button class="advance" data-do="advance">${c.round === 6 ? '期末结算' : '结算本轮'} ${icon('arrow')}</button></div></div>`}
 </aside></div>
 <div class="below"><section class="paper brief"><div class="eyebrow">DESIGN BRIEF</div><h2>${icon('target')} 期末验收目标</h2><ul class="goals">${goalList(c)}</ul></section>
 <section class="paper brief"><div class="eyebrow">FIELD BULLETIN · 第 03 轮</div><h2>${icon('flag')} ${sc.event}</h2><p>${sc.eventText}</p><p class="discussion">${sc.question}</p></section></div>
 ${c.history.length > 1 ? `<button class="outline" data-do="report">${icon('chart')} 查看逐轮记录</button>` : ''}`;
}

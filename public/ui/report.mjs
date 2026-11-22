import { METRICS, LAND, SCENARIOS, TERMS, coordinate, goalMet, goalText } from '../model/catalog.mjs';
import { replay, settle } from '../model/simulation.mjs';
import { goalList, metricsBand } from './studio.mjs';
import { esc, icon, diff, fmt } from './common.mjs';
import { drawMap } from './map.mjs';
export function changes(before, after) {
    return Object.entries(METRICS).map(([k, m]) => `<div><span>${m.name}</span><strong>${fmt(after[k])}<small>${m.unit}</small></strong><em>${diff(after[k] - before[k])}${after[k] === before[k] ? '' : k === 'access' ? ' 个百分点' : m.unit}</em></div>`).join('');
}
export function decisionList(actions) { return actions.map(a => coordinate(a.at) + ' ' + (a.mode==='connect'?'既有用地补路':a.mode==='infill'?'住宅原址加密':LAND[a.type].name) + (a.roads?.length ? '（配套路段：' + a.roads.map(coordinate).join('、') + '）' : '')).join('、') || '保留现状'; }
export function settlement(c) {
    const next = settle(c), l = next.ledger, prior = c.history.at(-1), cost = prior.budget - c.metrics.budget;
    return `<div class="eyebrow">ROUND REVIEW / ${String(c.round).padStart(2, '0')}</div><h2>第 ${c.round} 轮结算预览</h2><p>与上轮末相比，本轮的建设和运营将带来以下变化。确认前仍可回到地图调整。</p>
 <div class="change-grid">${changes(prior, next.metrics)}</div>
 <dl class="ledger"><div><dt>本轮行动</dt><dd>${decisionList(c.draft)}</dd></div><div><dt>建设支出</dt><dd>−${cost} 万</dd></div><div><dt>税收 / 维护 / 应急</dt><dd>+${l.tax} / −${l.maintenance} / −${l.relief} 万</dd></div><div><dt>步行覆盖依据</dt><dd>${l.covered} / ${next.metrics.population} 位居民</dd></div></dl>
 ${c.round === 3 ? `<p class="notice">${SCENARIOS[c.id].event}已纳入本轮计算。</p>` : ''}
 <div class="modal-foot"><button class="outline" data-do="close">返回调整</button><button class="primary" data-do="settle">确认结算 ${icon('arrow')}</button></div>`;
}
export function historyTable(city, notes = []) { return `<div class="table-wrap"><table><caption>从场地基线到最近一次结算</caption><thead><tr><th>轮次</th><th>行动 / 事前假设</th>${Object.values(METRICS).map(m => '<th>' + m.name + '（' + m.unit + '）</th>').join('')}</tr></thead><tbody>${city.history.map((m, i) => `<tr><th>${i ? '第 ' + i + ' 轮' : '基线'}</th><td>${i ? decisionList(city.turns[i - 1]) : '既有街区'}${i && notes[i - 1] ? '<span class="note-line">假设：' + esc(notes[i - 1]) + '</span>' : ''}</td>${Object.keys(METRICS).map(k => '<td>' + fmt(m[k]) + '</td>').join('')}</tr>`).join('')}</tbody></table></div>`; }
export function report(s) {
    const c = s.city, complete = c.round > TERMS;
    const untouched = replay(c.id, c.turns.map(() => []), [], c.version), last = c.history.at(-1);
    const pending = SCENARIOS[c.id].goals.filter(g => !goalMet(last, g));
    return `<section class="page-title"><div><div class="eyebrow">STUDIO DOSSIER <i></i> 方案档案</div><h1>${complete ? '期末方案复盘' : '阶段推演记录'}</h1><p>${SCENARIOS[s.id].name} · 已结算 ${c.turns.length} / 6 轮。记录保留每轮行动与对应结果。</p></div><button class="outline" data-do="studio">返回工作台</button></section>
 ${metricsBand(c.history.at(-1))}
 <section class="paper report-block counterfactual"><div class="eyebrow">CONTROL EXPERIMENT</div><h2>如果一直保留现状</h2><p>同一底图、同一事件、同样经过 ${c.turns.length} 轮，仅移除你们的建设行动。下列数值为本组结果，变化量是相对这条对照线的差。</p><div class="change-grid">${changes(untouched.metrics, last)}</div></section>
 <section class="paper report-block"><div class="row"><div><div class="eyebrow">EVIDENCE LOG</div><h2>逐轮证据</h2></div><button class="outline" data-do="export">导出 CSV</button></div>${historyTable(c, s.notes)}</section>
 <div class="below"><section class="paper brief"><div class="eyebrow">TARGET CHECK</div><h2>${complete ? '期末' : '阶段'}目标 · ${3 - pending.length} / 3</h2><ul class="goals">${goalList({ ...c, metrics: c.history.at(-1) })}</ul><p>${pending.length ? '下一版优先检验：' + pending.map(goalText).join('、') + '。' : '三项委托目标均已达到。比较对照线，找出模型目标没有反映的代价。'}</p><p>${SCENARIOS[s.id].question}</p></section>
 <section class="paper brief"><div class="eyebrow">FIELD NOTES</div><h2>小组复盘</h2><label>小组代号<input id="team" maxlength="24" placeholder="例如：河湾三组" value="${esc(s.team)}" ${s.submitted ? 'readonly' : ''}></label><label>用一轮数据解释一次取舍<textarea id="reflection" maxlength="600" placeholder="我们在第几轮改了哪里？哪个指标改善了，代价是什么？" ${s.submitted ? 'readonly' : ''}>${esc(s.reflection)}</textarea></label><p class="print-reflection">复盘说明：${esc(s.reflection) || '尚未填写'}</p>
 ${s.room ? `<p>提交至：${esc(s.room.title)} · 全班可见，请使用小组代号。</p><button class="primary" data-do="${s.submitted ? 'class' : 'submit'}" ${!complete ? 'disabled' : ''}>${s.submitted ? '已提交 · 查看课堂展板' : complete ? '提交课堂方案' : '六轮完成后可提交'}</button>` : '<p>个人练习保存在本机。需要交作业时，请先从课堂展板进入指定课堂后推演。</p>'}</section></div>
 <div class="row report-actions"><button class="outline" data-do="print">打印本页 / 存为 PDF</button><button class="text-button" data-do="restart">重新推演此课题</button></div>`;
}
export function replayCard(plan, turn) {
    const c = replay(plan.scenario, plan.turns.slice(0, turn), [], plan.version);
    return `<div class="eyebrow">PLAN REPLAY · ${SCENARIOS[c.id].name}</div><h2>${esc(plan.team)}的方案</h2><p>${esc(plan.reflection)}</p>
 <label>查看阶段<select id="replay-turn">${Array.from({ length: 7 }, (_, i) => `<option value="${i}" ${i === turn ? 'selected' : ''}>${i ? '第 ' + i + ' 轮末' : '场地基线'}</option>`).join('')}</select></label>
 ${drawMap(c, { interactive: false })}<p><b>本轮行动：</b>${turn ? decisionList(plan.turns[turn - 1]) : '既有街区'}</p>${turn && plan.notes?.[turn - 1] ? '<p><b>事前假设：</b>' + esc(plan.notes[turn - 1]) + '</p>' : ''}${metricsBand(c.metrics)}`;
}

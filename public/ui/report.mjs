// 回合结算（假设对照+居民听证会）、期末复盘（四步论证+V1/V2迭代）与增强单组/双组评图回放
import { METRICS, ALL_METRICS, LAND, TERMS, POLICY, isV3, scenarioSpec, coordinate, goalMet, goalText } from '../model/catalog.mjs';
import { replay, settle } from '../model/simulation.mjs';
import { goalList, metricsBand, LAYERS, layerLegend } from './studio.mjs';
import { collectHearings } from './hearings.mjs';
import { BRIEFING_KEYS } from './session.mjs';
import { esc, icon, diff, fmt, value } from './common.mjs';
import { drawMap } from './map.mjs';

export function changes(before, after, version) {
    const keys = isV3(version) ? Object.keys(ALL_METRICS) : Object.keys(METRICS);
    return keys.map(k => {
        const m = ALL_METRICS[k], a = after[k] ?? 0, b = before[k] ?? 0;
        return `<div><span>${m.name}</span><strong>${fmt(a)}<small>${m.unit}</small></strong><em>${diff(a - b)}${a === b ? '' : k === 'access' ? ' 个百分点' : m.unit}</em></div>`;
    }).join('');
}

export function decisionList(actions) {
    return actions.map(a => coordinate(a.at) + ' ' + (a.mode === 'connect' ? '既有用地补路' : a.mode === 'infill' ? '住宅原址加密' : LAND[a.type].name) + (a.roads?.length ? '（配套路段：' + a.roads.map(coordinate).join('、') + '）' : '')).join('、') || '保留现状';
}

// 收集某轮行动所涉及的所有地块编号，用于在回放地图上高亮本轮变化
export function turnChangedCells(actions = []) {
    const out = [];
    for (const a of actions) {
        out.push(a.at);
        if (Array.isArray(a.roads)) out.push(...a.roads);
    }
    return out;
}

function hearingCards(items) {
    if (!items.length) return '';
    return `<div class="hearings"><div class="eyebrow">NEIGHBORHOOD HEARING · 街区听证会反馈</div><ul>${items.map(h => `<li class="hearing-${h.tone}"><b>${esc(h.speaker)}：</b><strong>${esc(h.title)}</strong><p>${esc(h.detail)}</p></li>`).join('')}</ul></div>`;
}

// 结算预览弹窗：将本轮事前假设、财政账单与街区听证会反馈并排呈现
export function settlement(c, roundNote = '') {
    const roundStart = replay(c.id, c.turns, [], c.version, c.rules);
    const next = settle(c), l = next.ledger, prior = c.history.at(-1), cost = prior.budget - c.metrics.budget;
    const sc = scenarioSpec(c.id, c.version), v3 = isV3(c.version);
    const items = collectHearings(roundStart, next, c.draft);
    const eventNotice = c.round === POLICY.eventRound
        ? `<p class="notice">第 ${POLICY.eventRound} 轮情景「${sc.event}」已纳入本轮结算。</p>`
        : (v3 && c.round === POLICY.secondEventRound && sc.phase2Event
            ? `<p class="notice">第 ${POLICY.secondEventRound} 轮二阶段演化「${sc.phase2Event}」已纳入本轮结算。</p>`
            : '');

    return `<div class="eyebrow">ROUND REVIEW / ${String(c.round).padStart(2, '0')}</div>
    <h2>第 ${c.round} 轮结算预览</h2>
    <p>先对照你们事前写下的假设与本轮实测变化，确认无误后再推进到下一轮。</p>
    <div class="hypothesis-check"><b>本轮事前假设：</b>${roundNote.trim() ? `<span>${esc(roundNote)}</span>` : '<span class="subtle">尚未填写事前假设（返回工作台可在结算前补记，便于期末论证）。</span>'}</div>
    <div class="change-grid">${changes(prior, next.metrics, c.version)}</div>
    <dl class="ledger">
        <div><dt>本轮行动</dt><dd>${decisionList(c.draft)}</dd></div>
        <div><dt>建设与安置支出</dt><dd>−${cost} 万</dd></div>
        <div><dt>税收${l.grant ? ' / 分期拨款' : ''} / 维护 / 应急</dt><dd>+${l.tax}${l.grant ? ' / +' + l.grant : ''} / −${l.maintenance} / −${l.relief} 万</dd></div>
        <div><dt>步行覆盖依据</dt><dd>${l.covered} / ${next.metrics.population} 位居民</dd></div>
    </dl>
    ${eventNotice}
    ${hearingCards(items)}
    <div class="modal-foot"><button class="outline" data-do="close">返回调整</button><button class="primary" data-do="settle">确认结算 ${icon('arrow')}</button></div>`;
}

export function historyTable(city, notes = []) {
    const keys = isV3(city.version) ? Object.keys(ALL_METRICS) : Object.keys(METRICS);
    return `<div class="table-wrap"><table><caption>从场地基线到最近一次结算</caption><thead><tr><th>轮次</th><th>行动 / 事前假设</th>${keys.map(k => '<th>' + ALL_METRICS[k].name + '（' + ALL_METRICS[k].unit + '）</th>').join('')}</tr></thead><tbody>${city.history.map((m, i) => `<tr><th>${i ? '第 ' + i + ' 轮' : '基线'}</th><td>${i ? decisionList(city.turns[i - 1]) : '既有街区'}${i && notes[i - 1] ? '<span class="note-line">假设：' + esc(notes[i - 1]) + '</span>' : ''}</td>${keys.map(k => '<td>' + fmt(m[k] ?? 0) + '</td>').join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function report(s) {
    const c = s.city, complete = c.round > TERMS, v3 = isV3(c.version);
    const sc = scenarioSpec(c.id, c.version);
    const untouched = replay(c.id, c.turns.map(() => []), [], c.version, c.rules), last = c.history.at(-1);
    const pending = sc.goals.filter(g => !goalMet(last, g));
    const b = s.briefing || {};
    const hasBriefing = BRIEFING_KEYS.some(([k]) => (b[k] || '').trim());

    const parentCompare = s.parentPlan
        ? `<section class="paper report-block revision-compare"><div class="eyebrow">ITERATION DELTA · 讲评后修订对照</div><h2>本组初稿 V${s.parentPlan.revision} → 修订版 V${s.revision}</h2><p>保留初稿成绩作参照线，对比听取课堂批评并修订后的指标变化。</p><div class="change-grid">${changes(s.parentPlan.metrics, last, c.version)}</div></section>`
        : '';

    const reflectionForm = s.submitted
        ? `<div class="submitted-reflection"><p class="print-reflection-always">${esc(s.reflection)}</p></div>`
        : `<div class="briefing-grid">${BRIEFING_KEYS.map(([k, title, placeholder]) => `<label>${title}<textarea data-briefing="${k}" maxlength="180" placeholder="${placeholder}">${esc(b[k] || '')}</textarea></label>`).join('')}</div>
           <details class="raw-reflection" ${!hasBriefing && s.reflection ? 'open' : ''}><summary>查看或直接编辑合并后的复盘全文（<span id="reflection-count">${(s.reflection || '').length}</span>/800 字）</summary><textarea id="reflection" maxlength="800" placeholder="填写上方四步论证会自动汇总到这里，也可直接编辑全文。">${esc(s.reflection)}</textarea></details>`;

    const submitBlock = s.room
        ? (s.submitted
            ? `<p>已提交 V${s.revision} 至：${esc(s.room.title)} · 讲评后可保留本版并开启修订二稿。</p><div class="buttons"><button class="primary" data-do="class">查看课堂展板</button>${!s.room.locked && s.revision < 5 ? `<button class="outline" data-do="revise-plan">基于讲评修订 V${s.revision + 1}</button>` : ''}</div>`
            : `<p>提交${s.parentPlan ? '修订版 V' + s.revision : ''}至：${esc(s.room.title)} · 全班可见，请使用小组代号。${s.room.locked ? '（当前教师已锁房截止提交）' : ''}</p><button class="primary" data-do="submit" ${!complete || s.room.locked ? 'disabled' : ''}>${s.room.locked ? '教师已截止提交' : complete ? (s.parentPlan ? '提交修订版 V' + s.revision : '提交课堂方案') : '六轮完成后可提交'}</button>`)
        : '<p>个人练习保存在本机。需要交作业时，请先从课堂展板进入指定课堂后推演。</p>';

    return `<section class="page-title"><div><div class="eyebrow">STUDIO DOSSIER <i></i> 方案档案${s.revision > 1 ? ` · V${s.revision}` : ''}</div><h1>${complete ? '期末方案复盘' : '阶段推演记录'}</h1><p>${sc.name} · 已结算 ${c.turns.length} / 6 轮。记录保留每轮行动、事前假设与结果证据。</p></div><button class="outline" data-do="studio">返回工作台</button></section>
 ${metricsBand(last, v3)}
 ${parentCompare}
 <section class="paper report-block counterfactual"><div class="eyebrow">CONTROL EXPERIMENT</div><h2>如果一直保留现状</h2><p>同一底图、同一事件、同样经过 ${c.turns.length} 轮，仅移除你们的建设行动。下列数值为本组结果，变化量是相对这条对照线的差。</p><div class="change-grid">${changes(untouched.metrics, last, c.version)}</div></section>
 <section class="paper report-block"><div class="row"><div><div class="eyebrow">EVIDENCE LOG</div><h2>逐轮证据</h2></div><button class="outline" data-do="export">导出 CSV</button></div>${historyTable(c, s.notes)}</section>
 <div class="below"><section class="paper brief"><div class="eyebrow">TARGET CHECK</div><h2>${complete ? '期末' : '阶段'}目标 · ${sc.goals.length - pending.length} / ${sc.goals.length}</h2><ul class="goals">${goalList({ ...c, metrics: last })}</ul><p>${pending.length ? '下一版优先检验：' + pending.map(goalText).join('、') + '。' : '三项委托目标均已达到。请对照零建设线与社会公平指标，追问模型目标没覆盖到的代价。'}</p><p class="discussion">${esc(s.room?.config?.prompt || sc.question)}</p></section>
 <section class="paper brief"><div class="eyebrow">STRUCTURED CRITIQUE · 四步规划论证</div><h2>小组复盘</h2><label>小组代号<input id="team" maxlength="24" placeholder="例如：河湾三组" value="${esc(s.team)}" ${s.submitted ? 'readonly' : ''}></label>
 ${reflectionForm}
 <p class="print-reflection">复盘说明：${esc(s.reflection) || '尚未填写'}</p>
 ${submitBlock}</section></div>
 <div class="row report-actions"><button class="outline" data-do="print">打印本页 / 存为 PDF</button><button class="text-button" data-do="restart">重新推演此课题</button></div>`;
}

// 增强版单组回放弹窗：支持 0–6 轮步进、五图层切换、当轮变动高亮与居民听证会反馈
export function replayCard(plan, turn, layer = 'land') {
    const rules = { noEviction: Boolean(plan.config?.noEviction) };
    const before = turn > 0 ? replay(plan.scenario, plan.turns.slice(0, turn - 1), [], plan.version, rules) : null;
    const c = replay(plan.scenario, plan.turns.slice(0, turn), [], plan.version, rules);
    const sc = scenarioSpec(c.id, c.version);
    const actions = turn > 0 ? (plan.turns[turn - 1] || []) : [];
    const changed = turnChangedCells(actions);
    const items = before ? collectHearings(before, c, actions) : [];

    return `<div class="eyebrow">PLAN REPLAY · ${sc.name}${plan.revision > 1 ? ` · 修订版 V${plan.revision}` : ''}</div>
    <h2>${esc(plan.team)}的方案</h2>
    <p class="replay-reflection">${esc(plan.reflection)}</p>
    <div class="replay-bar">
        <div class="turn-stepper"><button type="button" class="outline step-btn" data-do="replay-prev" ${turn <= 0 ? 'disabled' : ''} aria-label="上一轮">‹</button><label>查看阶段<select id="replay-turn">${Array.from({ length: 7 }, (_, i) => `<option value="${i}" ${i === turn ? 'selected' : ''}>${i ? '第 ' + i + ' 轮末' : '场地基线'}</option>`).join('')}</select></label><button type="button" class="outline step-btn" data-do="replay-next" ${turn >= TERMS ? 'disabled' : ''} aria-label="下一轮">›</button></div>
        <div class="layer-switch" aria-label="回放诊断图层">${Object.entries(LAYERS).map(([k, n]) => `<button type="button" data-replay-layer="${k}" aria-pressed="${layer === k}">${n}</button>`).join('')}</div>
    </div>
    ${drawMap(c, { interactive: false, layer, changed, prefix: 'replay-plan' })}
    <div class="replay-legend">${layerLegend(layer, true)}${changed.length ? '<span class="changed-key">▢ 当轮变动地块</span>' : ''}</div>
    <p class="replay-meta"><b>本轮行动：</b>${turn ? decisionList(actions) : '既有街区'}</p>
    ${turn && plan.notes?.[turn - 1] ? '<p class="replay-meta"><b>事前假设：</b>' + esc(plan.notes[turn - 1]) + '</p>' : ''}
    ${metricsBand(c.metrics, isV3(c.version))}
    ${items.length ? hearingCards(items) : ''}`;
}

// 教师投屏双组并排对比弹窗：同步轮次与五图层切换、独立 SVG ID 前缀、逐项指标差值对照
export function compareCard(planA, planB, turn, layer = 'land') {
    const rulesA = { noEviction: Boolean(planA.config?.noEviction) };
    const rulesB = { noEviction: Boolean(planB.config?.noEviction) };
    const cityA = replay(planA.scenario, planA.turns.slice(0, turn), [], planA.version, rulesA);
    const cityB = replay(planB.scenario, planB.turns.slice(0, turn), [], planB.version, rulesB);
    const sc = scenarioSpec(cityA.id, cityA.version);
    const actA = turn > 0 ? (planA.turns[turn - 1] || []) : [];
    const actB = turn > 0 ? (planB.turns[turn - 1] || []) : [];
    const keys = isV3(cityA.version) ? Object.keys(ALL_METRICS) : Object.keys(METRICS);

    const col = (plan, city, actions, prefix) => `<div class="compare-col">
        <div class="compare-head"><h3>${esc(plan.team)}${plan.revision > 1 ? ` <span class="rev-badge">V${plan.revision}</span>` : ''}</h3><span class="subtle">${sc.goals.filter(g => goalMet(city.metrics, g)).length}/${sc.goals.length} 达标</span></div>
        ${drawMap(city, { interactive: false, layer, changed: turnChangedCells(actions), prefix })}
        <p class="replay-meta"><b>第 ${turn} 轮行动：</b>${turn ? decisionList(actions) : '既有街区'}</p>
        ${turn && plan.notes?.[turn - 1] ? `<p class="replay-meta"><b>事前假设：</b>${esc(plan.notes[turn - 1])}</p>` : ''}
        <details class="compare-note"><summary>复盘论证全文</summary><p class="replay-reflection">${esc(plan.reflection)}</p></details>
    </div>`;

    return `<div class="eyebrow">PIN-UP SIDE-BY-SIDE · 双组并排评图 · ${sc.name}</div>
    <h2>${esc(planA.team)} vs ${esc(planB.team)}</h2>
    <div class="replay-bar">
        <div class="turn-stepper"><button type="button" class="outline step-btn" data-do="compare-prev" ${turn <= 0 ? 'disabled' : ''} aria-label="上一轮">‹</button><label>同步轮次<select id="compare-turn">${Array.from({ length: 7 }, (_, i) => `<option value="${i}" ${i === turn ? 'selected' : ''}>${i ? '第 ' + i + ' 轮末' : '场地基线'}</option>`).join('')}</select></label><button type="button" class="outline step-btn" data-do="compare-next" ${turn >= TERMS ? 'disabled' : ''} aria-label="下一轮">›</button></div>
        <div class="layer-switch" aria-label="同步切换图层">${Object.entries(LAYERS).map(([k, n]) => `<button type="button" data-compare-layer="${k}" aria-pressed="${layer === k}">${n}</button>`).join('')}</div>
    </div>
    <div class="compare-grid">${col(planA, cityA, actA, 'compare-a')}${col(planB, cityB, actB, 'compare-b')}</div>
    <div class="replay-legend">${layerLegend(layer, true)}<span class="changed-key">▢ 当轮变动地块</span></div>
    <div class="table-wrap compare-table"><table><thead><tr><th>对照指标（第 ${turn} 轮末）</th><th>${esc(planA.team)}</th><th>${esc(planB.team)}</th><th>差值（B − A）</th></tr></thead><tbody>${keys.map(k => {
        const va = cityA.metrics[k] ?? 0, vb = cityB.metrics[k] ?? 0;
        return `<tr><th>${ALL_METRICS[k].name}</th><td>${value(cityA.metrics, k)}</td><td>${value(cityB.metrics, k)}</td><td>${diff(vb - va)}${vb === va ? '' : k === 'access' ? ' 个百分点' : ALL_METRICS[k].unit}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

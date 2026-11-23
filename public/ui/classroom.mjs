// 课堂展板与教师评图台：投屏扫码卡片、内置权衡散点图、双组并排对比与教师管房
import {
    SCENARIOS, METRICS, ALL_METRICS, TERMS, FORECAST_MODES, EVENT_MODES,
    isV3, scenarioSpec, goalMet
} from '../model/catalog.mjs';
import { replay } from '../model/simulation.mjs';
import { knownRooms, getAdminToken } from './session.mjs';
import { availableAxes, tradeoffChart } from './charts.mjs';
import { qrSvg } from './qr.mjs';
import { icon, esc, value } from './common.mjs';

const scenarioOptions = selected => Object.entries(SCENARIOS).map(([k, v]) => `<option value="${k}" ${selected === k ? 'selected' : ''}>${v.name}</option>`).join('');

// 投屏加入卡弹窗：超大课堂码 + 一键直达链接 + 本地矢量二维码
export function projectionModal(room, adminToken) {
    const joinUrl = location.origin + '/?room=' + encodeURIComponent(room.code);
    const qr = qrSvg(joinUrl, '扫码加入课堂 ' + room.code);
    const sc = scenarioSpec(room.scenario, room.version);
    return `<div class="eyebrow">CLASSROOM PROJECTOR · 投屏加入</div>
    <h2>${esc(room.title)}</h2>
    <p>${sc.name} · 同题底图与规则版本（${room.version}）</p>
    <div class="projector-card">
        <div class="projector-code">
            <small>八位课堂码</small>
            <strong>${esc(room.code)}</strong>
            <div class="buttons">
                <button class="primary" data-do="copy-join-link">复制直达链接</button>
                <button class="outline" data-do="copy-code">复制课堂码</button>
            </div>
            <p class="join-url">${esc(joinUrl)}</p>
        </div>
        ${qr ? `<div class="projector-qr">${qr}<small>手机或平板扫码直达课堂</small></div>` : ''}
    </div>
    ${adminToken ? `<div class="admin-secret-box"><b>教师管理口令（请妥善留存，勿展示给学生）：</b><code>${esc(adminToken)}</code><button class="outline" data-do="copy-admin-token">复制口令</button></div>` : ''}`;
}

export function classroomPage(s, ui) {
    const r = s.room, data = ui.classData, plans = data?.plans || [];
    const activePlans = plans.filter(p => !p.archived);
    let content = '';
    if (r) {
        const sc = scenarioSpec(r.scenario, r.version);
        const v3 = isV3(r.version);
        const token = getAdminToken(r.code);
        const isAdmin = Boolean(data?.isAdmin);
        const locked = Boolean(data?.locked ?? r.locked);
        const blind = Boolean(data?.blind ?? r.blind);
        const cfg = data?.config || r.config || {};
        const baseline = replay(r.scenario, Array.from({ length: TERMS }, () => []), [], r.version).metrics;
        const axesList = availableAxes(r.version);
        const validKeys = new Set(axesList.map(([k]) => k));
        const xKey = validKeys.has(ui.chartX) ? ui.chartX : (sc.axes?.[0] || 'population');
        const yKey = validKeys.has(ui.chartY) ? ui.chartY : (sc.axes?.[1] || 'access');
        const compareIds = (ui.compareIds || []).filter(id => activePlans.some(p => p.id === id));

        const adminControls = isAdmin
            ? `<section class="paper admin-panel"><div class="row"><div><div class="eyebrow">TEACHER CONSOLE · 教师管理已验证</div><h3>课堂节奏与评图控制</h3></div><span class="subtle">管理口令已保存在本机</span></div>
               <div class="admin-toggles">
                   <button class="${locked ? 'primary' : 'outline'}" data-do="toggle-lock">${icon('lock')} ${locked ? '已截止提交（点击开放）' : '开放提交中（点击锁房）'}</button>
                   <button class="${blind ? 'primary' : 'outline'}" data-do="toggle-blind">${icon('eye')} ${blind ? '盲评投屏已开启（点击恢复实名）' : '实名展板（点击开启盲评）'}</button>
                   ${blind ? `<button class="outline" data-do="toggle-reveal">${ui.revealNames ? '当前已临时揭晓组名（切回匿名）' : '仅教师本屏临时揭晓组名'}</button>` : ''}
                   <button class="outline" data-do="toggle-archived">${ui.showArchived ? '隐藏已归档测试提交' : '查看已归档提交'}</button>
               </div>
               <div class="admin-config-row">
                   <label>学生预判档位<select id="admin-forecast">${Object.entries(FORECAST_MODES).map(([k, label]) => `<option value="${k}" ${cfg.forecast === k ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
                   <label>事件披露策略<select id="admin-event">${Object.entries(EVENT_MODES).map(([k, label]) => `<option value="${k}" ${cfg.revealEvent === k ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
                   <label class="check-inline"><input type="checkbox" id="admin-no-evict" ${cfg.noEviction ? 'checked' : ''}> 开启「零拆迁红线」</label>
                   <button class="outline" data-do="apply-room-config">保存教学设定</button>
               </div>
               <p class="subtle admin-hint">提示：「零拆迁红线」与「事件披露策略」建议在开课前确定，避免中途切换导致已拆迁草稿无法提交。</p></section>`
            : `<details class="paper admin-unlock"><summary>教师管理入口（锁房截止 / 盲评投屏 / 隐藏异常提交）</summary>
               <form id="unlock-admin" class="admin-unlock-form"><label>输入建课时保存的 10 位教师管理口令<input name="token" required minlength="6" maxlength="20" placeholder="例如：A7K9P2M4Q8" value="${esc(token)}" autocapitalize="characters" spellcheck="false"></label><button class="outline">验证教师身份</button></form></details>`;

        const fullMetCount = activePlans.filter(p => sc.goals.every(g => goalMet(p.metrics, g))).length;
        const revisedCount = activePlans.filter(p => (p.revision || 1) > 1).length;
        const zeroEvictCount = v3 ? activePlans.filter(p => (p.metrics.displaced ?? 0) === 0).length : 0;
        const avgAccess = activePlans.length ? Math.round(activePlans.reduce((sum, p) => sum + (p.metrics.access ?? 0), 0) / activePlans.length) : 0;
        const summaryStrip = activePlans.length
            ? `<div class="class-summary" aria-label="全班学情态势概览">
                <div><span>有效提交</span><strong>${activePlans.length} 份</strong><em>含 ${revisedCount} 份 V2+ 修订</em></div>
                <div><span>三项全达标</span><strong>${fullMetCount} / ${activePlans.length}</strong><em>占比 ${Math.round(fullMetCount / activePlans.length * 100)}%</em></div>
                ${v3 ? `<div><span>零拆迁方案</span><strong>${zeroEvictCount} / ${activePlans.length}</strong><em>未迁出原住民</em></div>` : ''}
                <div><span>全班均覆盖率</span><strong>${avgAccess}%</strong><em>零建设基准 ${baseline.access}%</em></div>
              </div>`
            : '';

        const chartBlock = activePlans.length
            ? `${summaryStrip}<div class="chart-card"><div class="row chart-head"><div><b>全班权衡散点图</b><span class="subtle"> · 点击圆点直达回放；浅绿区为目标达标范围；虚线箭头连接同组 V1→V2 修订</span></div>
               <div class="chart-axes"><label>横轴<select id="chart-x">${axesList.map(([k, m]) => `<option value="${k}" ${k === xKey ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
               <label>纵轴<select id="chart-y">${axesList.map(([k, m]) => `<option value="${k}" ${k === yKey ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label></div></div>
               ${tradeoffChart({ scenario: r.scenario, version: r.version, plans: activePlans, baseline, xKey, yKey, compareIds })}
               <div class="chart-legend"><span><i class="dot-pass"></i>全达标</span><span><i class="dot-mid"></i>达标 2 项</span><span><i class="dot-low"></i>待改进</span><span><i class="dot-evict"></i>迁出原住民 &gt; 16 人</span><span>◇ 零建设基准</span></div></div>`
            : '';

        const shownCols = v3 ? Object.keys(ALL_METRICS) : Object.keys(METRICS);
        content = `<section class="room-banner"><div><div class="eyebrow pale">ACTIVE CLASSROOM · ${esc(r.version)} ${locked ? '· 已锁房' : ''} ${blind ? '· 盲评中' : ''}</div><h2>${esc(r.title)}</h2><p>${sc.name} · ${FORECAST_MODES[cfg.forecast] || '标准预判'} · ${EVENT_MODES[cfg.revealEvent] || '公开事件'}${cfg.noEviction ? ' · 零拆迁红线' : ''}</p></div><div class="room-banner-right"><div><small>八位课堂码</small><strong class="room-code">${esc(r.code)}</strong></div><button class="outline light-btn" data-do="projector">${icon('qr')} 投屏二维码</button></div></section>
   ${adminControls}
   <section class="paper report-block"><div class="row"><div><div class="eyebrow">PIN-UP WALL</div><h2>同题方案对照与评图</h2></div><div class="buttons">
       <button class="primary" data-do="compare-selected" ${compareIds.length !== 2 ? 'disabled' : ''}>${icon('compare')} 并排对比（${compareIds.length}/2）</button>
       ${activePlans.length >= 2 ? '<button class="outline" data-do="compare-auto">自动挑差异最大两组</button>' : ''}
       <button class="outline" data-do="refresh-class">刷新</button>
       ${activePlans.length ? '<button class="outline" data-do="export-class">导出摘要 CSV</button><button class="outline" data-do="export-class-full">导出教师评估包 CSV</button>' : ''}
   </div></div>
   ${ui.classError ? `<p class="notice" role="alert">${esc(ui.classError)}</p>` : ''}
   ${chartBlock}
   ${plans.length ? `<div class="table-wrap"><table><caption>勾选任意两组点击「并排对比」投屏讲评；点小组名可单组逐轮回放与切图层。</caption><thead><tr><th>对比</th><th>小组 / 版本</th>${shownCols.map(k => '<th>' + ALL_METRICS[k].name + '</th>').join('')}<th>目标达成</th>${isAdmin ? '<th>管理</th>' : ''}</tr></thead><tbody>${plans.map(p => `<tr class="${p.archived ? 'archived-row' : ''}"><td>${p.archived ? '—' : `<input type="checkbox" class="compare-check" data-compare="${p.id}" ${compareIds.includes(p.id) ? 'checked' : ''} aria-label="选择 ${esc(p.team)} 参与并排对比">`}</td><th><button class="link-btn" data-plan="${p.id}">${esc(p.team)} ↗</button>${p.revision > 1 ? `<span class="rev-badge">V${p.revision}</span>` : ''}${p.archived ? '<span class="rev-badge muted-badge">已归档</span>' : ''}</th>${shownCols.map(k => '<td>' + value(p.metrics, k) + '</td>').join('')}<td>${sc.goals.filter(g => goalMet(p.metrics, g)).length}/${sc.goals.length}</td>${isAdmin ? `<td><button class="text-button small-action" data-archive="${p.id}" data-state="${p.archived ? '0' : '1'}">${p.archived ? '恢复' : '归档'}</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` : `<div class="empty-state">${icon('room')}<strong>${data ? '展板上还没有方案' : ui.classError ? '展板暂不可用' : '正在读取课堂…'}</strong><p>完成六轮后，在复盘页填写小组代号与四步规划论证并提交。</p></div>`}
   <div class="buttons"><button class="primary" data-do="studio">进入本组工作台 ${icon('arrow')}</button><button class="outline" data-do="leave-room">返回个人练习</button></div></section>`;
    }

    const list = knownRooms().filter(item => item.code !== r?.code);
    return `<section class="page-title"><div><div class="eyebrow">CLASSROOM <i></i> 协作讲评</div><h1>课堂展板</h1><p>各组从同一张底图出发，用散点图与并排回放把不同规划取舍摊在台面上讨论。</p></div></section>${content}
 <div class="below class-forms"><form id="join-room" class="paper brief"><div class="eyebrow">STUDENT ENTRY</div><h2>${icon('people')} 加入课堂</h2><label>课堂码<input name="code" required minlength="8" maxlength="8" placeholder="输入教师提供的八位码" autocapitalize="characters" spellcheck="false"></label><p class="subtle">也可直接扫描教师投屏二维码或打开课堂直达链接。</p><button class="primary">加入并打开沙盘 ${icon('arrow')}</button></form>
 <form id="create-room" class="paper brief"><div class="eyebrow">TEACHER DESK</div><h2>${icon('room')} 开设同题课堂</h2>
 <label>课堂名称<input name="title" required maxlength="48" placeholder="例如：周三城市设计 · 第二节"></label>
 <label>指定课题<select name="scenario">${scenarioOptions(s.id)}</select></label>
 <div class="form-two">
     <label>预判防剧透档位<select name="forecast">${Object.entries(FORECAST_MODES).map(([k, label]) => `<option value="${k}" ${k === 'spatial' ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
     <label>事件披露策略<select name="revealEvent">${Object.entries(EVENT_MODES).map(([k, label]) => `<option value="${k}" ${k === 'upfront' ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
 </div>
 <label class="check-inline"><input type="checkbox" name="noEviction" value="1"> 开启「零拆迁红线」（禁止拆除有人居住的住宅）</label>
 <label>本课自定义思考题（选填）<input name="prompt" maxlength="160" placeholder="例如：若必须保留全部滨水老宅，预算应如何分配？"></label>
 <button class="primary">创建课堂并生成投屏二维码</button></form></div>
 ${list.length ? `<section class="paper brief"><h2>本机参加过的课堂</h2><div class="buttons">${list.map(item => `<button class="outline" data-room="${esc(item.code)}">${esc(item.title)} · ${esc(item.code)}</button>`).join('')}</div></section>` : ''}`;
}

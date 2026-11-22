import { SCENARIOS, METRICS, goalMet } from '../model/catalog.mjs';
import { knownRooms } from './session.mjs';
import { icon, esc, value } from './common.mjs';
const scenarioOptions = (selected) => Object.entries(SCENARIOS).map(([k, v]) => `<option value="${k}" ${selected === k ? 'selected' : ''}>${v.name}</option>`).join('');
export function classroomPage(s, ui) {
    const r = s.room, data = ui.classData, plans = data?.plans || [];
    let content = '';
    if (r) {
        content = `<section class="room-banner"><div><div class="eyebrow pale">ACTIVE CLASSROOM</div><h2>${esc(r.title)}</h2><p>${SCENARIOS[r.scenario].name} · 相同底图、预算和规则</p></div><div><small>八位课堂码</small><strong class="room-code">${esc(r.code)}</strong></div></section>
   <section class="paper report-block"><div class="row"><div><div class="eyebrow">PIN-UP WALL</div><h2>同题方案对照</h2></div><div class="buttons"><button class="outline" data-do="refresh-class">刷新</button>${plans.length ? '<button class="outline" data-do="export-class">导出对照表</button>' : ''}</div></div>
   ${ui.classError ? `<p class="notice" role="alert">${esc(ui.classError)}</p>` : ''}
   ${plans.length ? `<div class="table-wrap"><table><caption>按提交顺序展出；点小组名可逐轮回放。各指标保留原单位。</caption><thead><tr><th>小组</th>${Object.values(METRICS).map(m => '<th>' + m.name + '</th>').join('')}<th>目标达成</th></tr></thead><tbody>${plans.map(p => `<tr><th><button class="link-btn" data-plan="${p.id}">${esc(p.team)} ↗</button></th>${Object.keys(METRICS).map(k => '<td>' + value(p.metrics, k) + '</td>').join('')}<td>${SCENARIOS[r.scenario].goals.filter(g => goalMet(p.metrics, g)).length}/3</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty-state">${icon('room')}<strong>${data ? '展板上还没有方案' : ui.classError ? '展板暂不可用' : '正在读取课堂…'}</strong><p>完成六轮后，在复盘页填写小组代号与取舍说明并提交。</p></div>`}
   <div class="buttons"><button class="primary" data-do="studio">进入本组工作台 ${icon('arrow')}</button><button class="outline" data-do="leave-room">返回个人练习</button></div></section>`;
    }
    const list = knownRooms().filter(item => item.code !== r?.code);
    return `<section class="page-title"><div><div class="eyebrow">CLASSROOM <i></i> 协作讲评</div><h1>课堂展板</h1><p>各组从同一张底图出发，把不同选择留在一张对照表上。</p></div></section>${content}
 <div class="below class-forms"><form id="join-room" class="paper brief"><div class="eyebrow">STUDENT ENTRY</div><h2>${icon('people')} 加入课堂</h2><label>课堂码<input name="code" required minlength="8" maxlength="8" placeholder="输入教师提供的八位码" autocapitalize="characters" spellcheck="false"></label><button class="primary">加入并打开沙盘 ${icon('arrow')}</button></form>
 <form id="create-room" class="paper brief"><div class="eyebrow">TEACHER DESK</div><h2>${icon('room')} 开设同题课堂</h2><label>课堂名称<input name="title" required maxlength="48" placeholder="例如：周三城市设计 · 第二节"></label><label>指定课题<select name="scenario">${scenarioOptions(s.id)}</select></label><button class="outline">创建课堂码</button></form></div>
 ${list.length ? `<section class="paper brief"><h2>本机参加过的课堂</h2><div class="buttons">${list.map(r => `<button class="outline" data-room="${esc(r.code)}">${esc(r.title)} · ${esc(r.code)}</button>`).join('')}</div></section>` : ''}`;
}

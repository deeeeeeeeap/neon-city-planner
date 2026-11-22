import { RULESET, supportsRules, SCENARIOS, METRICS, LAND, TERMS, coordinate, goalText } from './model/catalog.mjs';
import { replay, place, settle } from './model/simulation.mjs';
import { logo } from './ui/art.mjs';
import { mountPaper, hitPaper, revealPaperLot } from './ui/diorama.mjs';
import { proposal } from './ui/proposal.mjs';
import { studio } from './ui/studio.mjs';
import { classroomPage } from './ui/classroom.mjs';
import { guide } from './ui/guide.mjs';
import { report, settlement, replayCard, decisionList } from './ui/report.mjs';
import { fresh, openSession, restore, save, storageWarning, api } from './ui/session.mjs';
import { esc, icon, csvDownload } from './ui/common.mjs';
let session = restore(), page = 'studio', modalPlan = null, busy = false, classRequest = 0, toastTimer;
const ui = { layer: 'land', view: new URL(location.href).searchParams.get('view')==='model'?'model':'plan', rotation: 0, selected: 41, tool: 'home', link:true, zoom: false, classData: null, classError: '' };
const nav = document.querySelector('#nav'), main = document.querySelector('main'), dialog = document.querySelector('dialog'), live = document.querySelector('#live');
const navItems = [['studio', 'map', '规划工作台'], ['class', 'room', '课堂展板'], ['guide', 'book', '教学手册']];
function notice(message) { live.textContent = message; live.classList.add('shown'); clearTimeout(toastTimer); toastTimer = setTimeout(() => live.classList.remove('shown'), 4500); }
function paint() {
    const focus = document.activeElement, scroll = main.querySelector('.map-scroll'), offset = [scroll?.scrollLeft || 0, scroll?.scrollTop || 0];
    const keepHorizon = main.querySelector('.horizon')?.open;
    const key = ['cell', 'tool', 'layer', 'view', 'do'].find(k => focus?.dataset?.[k] != null), val = key && focus.dataset[key];
    nav.innerHTML = `<div class="nav-inner"><button class="brand" data-do="studio">${logo}<span><b>河湾规划实习室</b><small>URBAN FIELD LAB</small></span></button><nav aria-label="主导航">${navItems.map(([p, i, n]) => `<button data-do="${p}" ${(page === p || page === 'report' && p === 'studio') ? 'aria-current="page"' : ''}>${icon(i)}<span>${n}</span></button>`).join('')}</nav><span class="local"><i></i>${session.room ? '课堂模式' : '个人沙盘'}</span></div>`;
    const p=page==='studio' && session.city.round<=TERMS ? proposal(session.city,ui) : null;
    main.innerHTML = page === 'studio' ? studio(session, ui, p) : page === 'class' ? classroomPage(session, ui) : page === 'guide' ? guide(session.id,session.city.version) : report(session);
    mountPaper(main.querySelector('.paper-canvas'),session.city,ui,p?.action.roads);
    if(keepHorizon && main.querySelector('.horizon')) main.querySelector('.horizon').open=true;
    const next = main.querySelector('.map-scroll');
    if (next) {
        next.scrollLeft = offset[0];
        next.scrollTop = offset[1];
    }
    if (key && focus !== document.body && !dialog.open) {
        const target = document.querySelector('[data-' + key + '="' + CSS.escape(val) + '"]');
        target?.focus({ preventScroll: true });
    }
    if (storageWarning) {
        const b = document.createElement('p');
        b.className = 'notice';
        b.textContent = storageWarning;
        main.prepend(b);
    }
}
function go(p) { live.classList.remove('shown'); live.textContent = ''; page = p; paint(); window.scrollTo(0, 0); main.focus({ preventScroll: true }); if (p === 'class' && session.room)
    refresh(); }
function show(contents) {
    dialog.innerHTML = '<button class="modal-close" data-do="close" aria-label="关闭窗口">' + icon('close') + '</button>' + contents;
    const h = dialog.querySelector('h2');
    if (h) {
        h.id = 'dialog-title';
        h.tabIndex = -1;
    }
    if (!dialog.open)
        dialog.showModal();
    if (h)
        h.focus({ preventScroll: true });
    dialog.scrollTop = 0;
}
function close() { if (dialog.open)
    dialog.close(); }
function scenarioPicker() {
    show(`<div class="eyebrow">FIELD STUDIES</div><h2>选择个人推演课题</h2><p>每个课题独立保存；切换不会清空当前草稿。课堂作业须从指定课堂进入。</p><div class="scenario-cards">${Object.entries(SCENARIOS).map(([id, s]) => `<button data-scenario="${id}"><b>${s.no}</b><div><small>${s.topic}</small><strong>${s.name}</strong><p>${s.brief}</p><em>${s.goals.map(goalText).join(' · ')}</em></div>${icon('arrow')}</button>`).join('')}</div>`);
}
function changeSession(id, room = null) {
    save(session);
    session = openSession(id, room);
    save(session);
    Object.assign(ui, { selected: 41, layer: 'land', tool: 'home', link:true, zoom: false, classData: null, classError: '' });
    classRequest++;
    close();
}
async function refresh() {
    const code = session.room?.code;
    if (!code)
        return;
    const requestId = ++classRequest;
    try {
        let after = '', data, plans = [];
        do {
            data = await api('rooms/' + code + after);
            if (requestId !== classRequest)
                return;
            plans.push(...data.plans);
            after = data.next ? '?after=' + data.next : '';
        } while (after);
        if (requestId !== classRequest || code !== session.room?.code)
            return;
        ui.classData = { ...data, plans };
        ui.classError = '';
    }
    catch (e) {
        if (requestId !== classRequest)
            return;
        ui.classError = e.message;
    }
    if (page === 'class')
        paint();
}
async function join(code) {
    const r = await api('rooms/' + code.toUpperCase().trim());
    if (!supportsRules(r.version))
        throw Error('课堂规则版本不一致，请刷新后再试。');
    changeSession(r.scenario, { title: r.title, code: r.code, scenario: r.scenario, version: r.version });
    go('studio');
    notice('已加入 ' + r.title + '，本组草稿单独保存。');
}
function progress(text) { save(session); paint(); if (text)
    notice(text); }
function selectCell(i, keyboard = false) {
    ui.selected=i;paint();
    if(keyboard){
        main.querySelector('[data-cell="'+i+'"]')?.focus({preventScroll:true});
        if(ui.zoom&&ui.view==='model')revealPaperLot(main.querySelector('.map-scroll'),i,ui.rotation);
    }
}
async function locked(fn, element) {
    if (busy)
        return;
    busy = true;
    const wasDisabled = element?.disabled;
    if (element)
        element.disabled = true;
    try {
        await fn();
    }
    catch (e) {
        notice(e.message || '操作失败，请重试。');
        if (element?.closest('form')) {
            const form = element.closest('form');
            let err = form.querySelector('.form-error');
            if (!err) {
                err = document.createElement('p');
                err.className = 'notice form-error';
                err.setAttribute('role', 'alert');
                form.append(err);
            }
            err.textContent = e.message;
        }
    }
    finally {
        busy = false;
        if (element?.isConnected)
            element.disabled = wasDisabled;
    }
}
const commands = {
    studio: () => go('studio'), class: () => go('class'), guide: () => go('guide'), report: () => go('report'), scenarios: scenarioPicker, close,
    'rotate-left': () => { ui.rotation = (ui.rotation + 3) % 4; paint(); },
    rotate: () => { ui.rotation = (ui.rotation + 1) % 4; paint(); },
    zoom: () => {
        ui.zoom=!ui.zoom;paint();
        if(!ui.zoom)return;
        if(ui.view==='model')revealPaperLot(main.querySelector('.map-scroll'),ui.selected,ui.rotation);
        else main.querySelector('[aria-pressed="true"][data-cell]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    },
    'link-route': () => { ui.link=true; paint(); },
    'single-site': () => { ui.link=false; paint(); },
    place: () => { const p=proposal(session.city,ui); session.city=place(session.city,p.action); progress(coordinate(ui.selected)+' 已落图，支出 '+p.cost+' 万。'+(p.linked?'配套路段可随项目一起撤销。':'本轮可撤销。')); },
    'plot-place': () => commands.place(),
    undo: () => { const c = session.city; if (!c.draft.length)
        return; session.city = replay(c.id, c.turns, c.draft.slice(0, -1),c.version); progress('已撤销最近一项行动并退回费用。'); },
    advance: () => show(settlement(session.city)),
    settle: () => { session.city = settle(session.city); close(); save(session); if (session.city.round > TERMS)
        go('report');
    else {
        paint();
        notice('第 ' + (session.city.round - 1) + ' 轮已结算。' + (session.city.round === 3 ? SCENARIOS[session.id].event + '即将生效。' : ''));
    } },
    restart: () => show('<div class="eyebrow">NEW STUDY</div><h2>重新推演此课题？</h2><p>本机当前方案将被替换。请先导出需要保留的逐轮记录；已提交的课堂作业仍在展板。</p><div class="modal-foot"><button class="outline" data-do="close">保留当前方案</button><button class="primary" data-do="new-attempt">开始新方案</button></div>'),
    'new-attempt': () => { session = fresh(session); save(session); close(); go('studio'); },
    'leave-room': () => { changeSession(session.id); go('studio'); notice('已回到个人练习，课堂草稿已保留。'); },
    'refresh-class': refresh, print: () => window.print(),
    export: () => {
        const c = session.city;
        csvDownload(SCENARIOS[c.id].name + '-逐轮记录', [
            ['课题', SCENARIOS[c.id].name, '规则', c.version], ['小组', session.team, '反思', session.reflection],
            ['轮次', '行动', '事前假设', ...Object.values(METRICS).map(m => m.name + '（' + m.unit + '）')], ...c.history.map((m, i) => [i, i ? decisionList(c.turns[i - 1]) : '既有街区', i ? session.notes?.[i - 1] || '' : '', ...Object.keys(METRICS).map(k => m[k])])
        ]);
    },
    'export-class': () => csvDownload(session.room.title + '-同题讲评', [['小组', '课题', ...Object.values(METRICS).map(m => m.name + '（' + m.unit + '）'), '复盘说明'], ...ui.classData.plans.map(p => [p.team, SCENARIOS[session.id].name, ...Object.keys(METRICS).map(k => p.metrics[k]), p.reflection])]),
    submit: async () => {
        if (!session.team.trim() || !session.reflection.trim()) {
            notice('请填写小组代号和一条有数据依据的取舍说明。');
            document.getElementById(!session.team.trim() ? 'team' : 'reflection')?.focus();
            return;
        }
        const s = session, response = await api('rooms/' + s.room.code + '/plans', { version: s.city.version, attempt: s.attempt, team: s.team, reflection: s.reflection, notes: Array.from({ length: TERMS }, (_, i) => s.notes?.[i] || ''), turns: s.city.turns });
        if (s === session) {
            s.submitted = response.id;
            save(s);
            go('class');
            notice('方案已由服务器复演并加入课堂展板。');
        }
    }
};
document.addEventListener('click', e => {
    if (!busy && e.target.matches('.paper-canvas')) {
        const cell=hitPaper(e.target,e.clientX,e.clientY);
        if(cell>=0)selectCell(cell,true);
        return;
    }
    const el = e.target.closest('[data-do],[data-cell],[data-layer],[data-tool],[data-view],[data-scenario],[data-room],[data-plan]');
    if (!el || el.disabled || busy)
        return;
    const d = el.dataset;
    if (d.cell !== undefined) {
        selectCell(Number(d.cell));
        return;
    }
    if (d.view) {
        ui.view = d.view;
        paint();
        return;
    }
    if (d.layer) {
        ui.layer = d.layer;
        paint();
        return;
    }
    if (d.tool) {
        ui.tool = d.tool;
        paint();
        return;
    }
    if (d.scenario) {
        changeSession(d.scenario);
        go('studio');
        return;
    }
    if (d.room) {
        locked(() => join(d.room), el);
        return;
    }
    if (d.plan) {
        locked(async () => { modalPlan = await api('rooms/' + session.room.code + '/plans/' + d.plan); show(replayCard(modalPlan, 6)); }, el);
        return;
    }
    if (['submit', 'refresh-class'].includes(d.do)) {
        locked(commands[d.do], el);
        return;
    }
    try {
        commands[d.do]?.();
    }
    catch (err) {
        notice(err.message);
    }
});
document.addEventListener('submit', e => {
    if (!['create-room', 'join-room'].includes(e.target.id))
        return;
    e.preventDefault();
    const form = e.target, fields = new FormData(form);
    locked(async () => { if (form.id === 'join-room')
        return join(fields.get('code')); const room = await api('rooms', { version:RULESET, title: fields.get('title'), scenario: fields.get('scenario') }); changeSession(room.scenario, room); go('class'); notice('课堂已创建，可将八位码写在黑板上。'); }, form.querySelector('button'));
});
document.addEventListener('input', e => { if (e.target.id === 'hypothesis') {
    session.notes[session.city.round - 1] = e.target.value;
    save(session);
    return;
} if (['team', 'reflection'].includes(e.target.id) && !session.submitted) {
    session[e.target.id] = e.target.value;
    if (e.target.id === 'reflection') {
        const print = main.querySelector('.print-reflection');
        if (print)
            print.textContent = '复盘说明：' + e.target.value;
    }
    save(session);
} });
document.addEventListener('change', e => { if(e.target.id==='quick-tool'){ui.tool=e.target.value; paint(); document.getElementById('quick-tool')?.focus({preventScroll:true}); return;} if (e.target.id === 'replay-turn') {
    show(replayCard(modalPlan, Number(e.target.value)));
    dialog.querySelector('select')?.focus();
} });
document.addEventListener('keydown', e => {
    const el = e.target.closest('[data-cell]');
    if (!el)
        return;
    const i = Number(el.dataset.cell), x = i % 12, y = Math.floor(i / 12);
    const targets = { ArrowLeft: y * 12 + Math.max(0, x - 1), ArrowRight: y * 12 + Math.min(11, x + 1), ArrowUp: Math.max(0, y - 1) * 12 + x, ArrowDown: Math.min(8, y + 1) * 12 + x, Home: y * 12, End: y * 12 + 11 };
    if (e.key in targets) {
        e.preventDefault();
        selectCell(targets[e.key], true);
    }
    else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectCell(i, true);
    }
});
paint();
if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('/sw.js').catch(() => { });

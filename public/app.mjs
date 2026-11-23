// 河湾规划实习室前端主控：路由、交互事件、课堂管房、评图并排对比与 URL 直达入班
import { RULESET, supportsRules, SCENARIOS, ALL_METRICS, METRICS, TERMS, isV3, scenarioSpec, normalizeConfig, coordinate, goalText } from './model/catalog.mjs';
import { replay, place, settle } from './model/simulation.mjs';
import { logo } from './ui/art.mjs';
import { mountPaper, hitPaper, revealPaperLot } from './ui/diorama.mjs';
import { proposal } from './ui/proposal.mjs';
import { studio, draftParcelIds } from './ui/studio.mjs';
import { classroomPage, projectionModal } from './ui/classroom.mjs';
import { pickContrastingPair } from './ui/charts.mjs';
import { guide } from './ui/guide.mjs';
import { report, settlement, replayCard, compareCard, decisionList } from './ui/report.mjs';
import { warmupExperiment } from './ui/warmup.mjs';
import {
    fresh, openSession, restore, save, storageWarning, api,
    composeReflection, getAdminToken, saveAdminToken, getPracticeConfig, savePracticeConfig
} from './ui/session.mjs';
import { icon, csvDownload } from './ui/common.mjs';

let session = restore(), page = 'studio', modalPlan = null, modalCompare = null, busy = false, classRequest = 0, toastTimer;
const urlParams = new URL(location.href).searchParams;
const ui = {
    layer: 'land',
    view: urlParams.get('view') === 'model' ? 'model' : 'plan',
    rotation: 0,
    labels: true,
    selected: 41,
    tool: 'home',
    link: true,
    zoom: false,
    classData: null,
    classError: '',
    chartX: '',
    chartY: '',
    compareIds: [],
    replayTurn: 6,
    replayLayer: 'land',
    compareTurn: 6,
    compareLayer: 'land',
    revealNames: false,
    showArchived: false,
    warmupPick: '',
    practiceConfig: getPracticeConfig()
};

const nav = document.querySelector('#nav'), main = document.querySelector('main'), dialog = document.querySelector('dialog'), live = document.querySelector('#live');
const navItems = [['studio', 'map', '规划工作台'], ['class', 'room', '课堂展板'], ['guide', 'book', '教学手册']];

function activeConfig() {
    if (session.room) return normalizeConfig(ui.classData?.config || session.room.config, session.city.version);
    return normalizeConfig(ui.practiceConfig, session.city.version);
}

function adminHeaders(code) {
    const t = getAdminToken(code);
    return t ? { 'X-Admin-Token': t } : {};
}

function notice(message) {
    live.textContent = message;
    live.classList.add('shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => live.classList.remove('shown'), 4500);
}

function paint() {
    const focus = document.activeElement, scroll = main.querySelector('.map-scroll'), offset = [scroll?.scrollLeft || 0, scroll?.scrollTop || 0];
    const keepHorizon = main.querySelector('.horizon')?.open;
    const key = ['cell', 'tool', 'layer', 'view', 'do'].find(k => focus?.dataset?.[k] != null), val = key && focus.dataset[key];
    nav.innerHTML = `<div class="nav-inner"><button class="brand" data-do="studio">${logo}<span><b>河湾规划实习室</b><small>URBAN FIELD LAB</small></span></button><nav aria-label="主导航">${navItems.map(([p, i, n]) => `<button data-do="${p}" ${(page === p || page === 'report' && p === 'studio') ? 'aria-current="page"' : ''}>${icon(i)}<span>${n}</span></button>`).join('')}</nav><span class="local"><i></i>${session.room ? '课堂 · ' + session.room.code : '个人沙盘'}</span></div>`;
    const cfg = activeConfig();
    const p = page === 'studio' && session.city.round <= TERMS ? proposal(session.city, ui) : null;
    main.innerHTML = page === 'studio' ? studio(session, ui, p, cfg) : page === 'class' ? classroomPage(session, ui) : page === 'guide' ? guide(session.id, session.city.version) : report(session);
    mountPaper(main.querySelector('.paper-canvas'), session.city, ui, p?.action.roads, draftParcelIds(session.city.draft));
    if (keepHorizon && main.querySelector('.horizon')) main.querySelector('.horizon').open = true;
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

function go(p) {
    live.classList.remove('shown');
    live.textContent = '';
    page = p;
    paint();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
    if (p === 'class' && session.room) refresh();
}

function show(contents, wide = false) {
    dialog.classList.toggle('wide-dialog', wide);
    dialog.innerHTML = '<button class="modal-close" data-do="close" aria-label="关闭窗口">' + icon('close') + '</button>' + contents;
    const h = dialog.querySelector('h2');
    if (h) { h.id = 'dialog-title'; h.tabIndex = -1; }
    if (!dialog.open) dialog.showModal();
    if (h) h.focus({ preventScroll: true });
    dialog.scrollTop = 0;
}

function close() {
    if (dialog.open) dialog.close();
    dialog.classList.remove('wide-dialog');
}

function scenarioPicker() {
    show(`<div class="eyebrow">FIELD STUDIES · ${RULESET}</div><h2>选择个人推演课题</h2><p>三套课题采用独立差异化底图与两阶段情景演进；切换课题不会清空当前草稿。</p><div class="scenario-cards">${Object.keys(SCENARIOS).map(id => {
        const s = scenarioSpec(id, RULESET);
        return `<button data-scenario="${id}"><b>${s.no}</b><div><small>${s.topic}</small><strong>${s.name}</strong><p>${s.brief}</p><em>${s.goals.map(goalText).join(' · ')}</em></div>${icon('arrow')}</button>`;
    }).join('')}</div>`);
}

function changeSession(id, room = null) {
    save(session);
    session = openSession(id, room);
    save(session);
    Object.assign(ui, {
        selected: 41, layer: 'land', tool: 'home', link: true, zoom: false,
        classData: null, classError: '', compareIds: [], chartX: '', chartY: '',
        revealNames: false, showArchived: false
    });
    classRequest++;
    close();
}

async function refresh() {
    const code = session.room?.code;
    if (!code) return;
    const requestId = ++classRequest;
    const headers = adminHeaders(code);
    const params = [];
    if (ui.revealNames) params.push('reveal=1');
    if (ui.showArchived) params.push('includeArchived=1');
    const baseQuery = params.join('&');
    try {
        let after = '', data, plans = [];
        do {
            const q = [baseQuery, after].filter(Boolean).join('&');
            data = await api('rooms/' + code + (q ? '?' + q : ''), undefined, headers);
            if (requestId !== classRequest) return;
            plans.push(...data.plans);
            after = data.next ? 'after=' + data.next : '';
        } while (after);
        if (requestId !== classRequest || code !== session.room?.code) return;
        ui.classData = { ...data, plans };
        ui.classError = '';
        // 同步最新课堂配置（锁房状态、盲评状态、教学预判档位）到当前会话
        session.room = { ...session.room, config: data.config, locked: data.locked, blind: data.blind };
        session.city.rules = { noEviction: Boolean(data.config?.noEviction) };
        save(session);
    } catch (e) {
        if (requestId !== classRequest) return;
        ui.classError = e.message;
    }
    if (page === 'class') paint();
}

async function join(code) {
    const clean = String(code || '').toUpperCase().trim();
    const r = await api('rooms/' + clean, undefined, adminHeaders(clean));
    if (!supportsRules(r.version))
        throw Error('课堂规则版本不一致，请刷新后再试。');
    changeSession(r.scenario, {
        title: r.title, code: r.code, scenario: r.scenario, version: r.version,
        config: r.config, locked: r.locked, blind: r.blind
    });
    go('studio');
    notice('已加入 ' + r.title + '，本组草稿单独保存。');
}

function progress(text) { save(session); paint(); if (text) notice(text); }

function selectCell(i, keyboard = false) {
    ui.selected = i;
    paint();
    if (keyboard) {
        main.querySelector('[data-cell="' + i + '"]')?.focus({ preventScroll: true });
        if (ui.zoom && ui.view === 'model') revealPaperLot(main.querySelector('.map-scroll'), i, ui.rotation);
    }
}

async function copyText(text, okMsg) {
    try {
        await navigator.clipboard.writeText(text);
        notice(okMsg);
    } catch {
        notice('请手动复制：' + text);
    }
}

async function locked(fn, element) {
    if (busy) return;
    busy = true;
    const wasDisabled = element?.disabled;
    if (element) element.disabled = true;
    try {
        await fn();
    } catch (e) {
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
    } finally {
        busy = false;
        if (element?.isConnected) element.disabled = wasDisabled;
    }
}

async function updateRoomSetting(patch, okMsg) {
    const code = session.room?.code;
    if (!code) return;
    const token = getAdminToken(code);
    const updated = await api('rooms/' + code + '/settings', { ...patch, adminToken: token }, adminHeaders(code));
    session.room = { ...session.room, config: updated.config, locked: updated.locked, blind: updated.blind };
    session.city.rules = { noEviction: Boolean(updated.config?.noEviction) };
    save(session);
    await refresh();
    notice(okMsg);
}

const commands = {
    studio: () => go('studio'), class: () => go('class'), guide: () => go('guide'), report: () => go('report'),
    scenarios: scenarioPicker, close,
    warmup: () => show(warmupExperiment(ui.warmupPick), true),
    'toggle-labels': () => { ui.labels = !ui.labels; paint(); },
    'rotate-left': () => { ui.rotation = (ui.rotation + 3) % 4; paint(); },
    rotate: () => { ui.rotation = (ui.rotation + 1) % 4; paint(); },
    zoom: () => {
        ui.zoom = !ui.zoom; paint();
        if (!ui.zoom) return;
        if (ui.view === 'model') revealPaperLot(main.querySelector('.map-scroll'), ui.selected, ui.rotation);
        else main.querySelector('[aria-pressed="true"][data-cell]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    'link-route': () => { ui.link = true; paint(); },
    'single-site': () => { ui.link = false; paint(); },
    place: () => {
        const p = proposal(session.city, ui);
        session.city = place(session.city, p.action);
        progress(coordinate(ui.selected) + ' 已落图，支出 ' + p.cost + ' 万。' + (p.linked ? '配套路段可随项目一起撤销。' : '本轮可撤销。'));
    },
    'plot-place': () => commands.place(),
    undo: () => {
        const c = session.city;
        if (!c.draft.length) return;
        session.city = replay(c.id, c.turns, c.draft.slice(0, -1), c.version, c.rules);
        progress('已撤销最近一项行动并退回费用。');
    },
    advance: () => show(settlement(session.city, session.notes?.[session.city.round - 1] || '')),
    settle: () => {
        session.city = settle(session.city);
        close();
        save(session);
        if (session.city.round > TERMS) go('report');
        else {
            paint();
            const sc = scenarioSpec(session.id, session.city.version);
            const hint = session.city.round === 3 ? sc.event + '即将生效。' : (isV3(session.city.version) && session.city.round === 5 && sc.phase2Event ? sc.phase2Event + '即将生效。' : '');
            notice('第 ' + (session.city.round - 1) + ' 轮已结算。' + hint);
        }
    },
    restart: () => show('<div class="eyebrow">NEW STUDY</div><h2>重新推演此课题？</h2><p>本机当前方案将被替换。请先导出需要保留的逐轮记录；已提交的课堂作业仍在展板。</p><div class="modal-foot"><button class="outline" data-do="close">保留当前方案</button><button class="primary" data-do="new-attempt">开始新方案</button></div>'),
    'new-attempt': () => { session = fresh(session, false); save(session); close(); go('studio'); },
    'revise-plan': () => {
        session = fresh(session, true);
        save(session);
        go('studio');
        notice(`已开启修订版 V${session.revision}，初稿成绩已保留作对照线。`);
    },
    'leave-room': () => { changeSession(session.id); go('studio'); notice('已回到个人练习，课堂草稿已保留。'); },
    'refresh-class': refresh,
    projector: () => {
        if (!session.room) return;
        show(projectionModal(session.room, getAdminToken(session.room.code)), true);
    },
    'copy-join-link': () => copyText(location.origin + '/?room=' + session.room.code, '课堂直达链接已复制，发给学生点开即入班。'),
    'copy-code': () => copyText(session.room.code, '八位课堂码已复制。'),
    'copy-admin-token': () => copyText(getAdminToken(session.room.code), '教师管理口令已复制，请妥善留存。'),
    'toggle-lock': () => updateRoomSetting({ locked: !ui.classData?.locked }, ui.classData?.locked ? '课堂已重新开放提交。' : '课堂已锁定，停止接收新提交。'),
    'toggle-blind': () => updateRoomSetting({ blind: !ui.classData?.blind }, ui.classData?.blind ? '已关闭盲评，恢复显示小组代号。' : '已开启盲评投屏，小组代号已匿名化。'),
    'toggle-reveal': async () => { ui.revealNames = !ui.revealNames; await refresh(); },
    'toggle-archived': async () => { ui.showArchived = !ui.showArchived; await refresh(); },
    'apply-room-config': () => {
        const forecastVal = document.getElementById('admin-forecast')?.value;
        const eventVal = document.getElementById('admin-event')?.value;
        const noEviction = Boolean(document.getElementById('admin-no-evict')?.checked);
        return updateRoomSetting({ config: { forecast: forecastVal, revealEvent: eventVal, noEviction } }, '本课堂教学设定已更新。');
    },
    'compare-selected': async () => {
        if (ui.compareIds.length !== 2 || !session.room) return;
        const q = ui.revealNames ? '?reveal=1' : '';
        const headers = adminHeaders(session.room.code);
        const [a, b] = await Promise.all(ui.compareIds.map(id => api('rooms/' + session.room.code + '/plans/' + id + q, undefined, headers)));
        modalCompare = [a, b];
        ui.compareTurn = 6;
        ui.compareLayer = 'land';
        show(compareCard(a, b, ui.compareTurn, ui.compareLayer), true);
    },
    'compare-auto': async () => {
        const activePlans = (ui.classData?.plans || []).filter(p => !p.archived);
        if (activePlans.length < 2 || !session.room) return;
        const sc = scenarioSpec(session.room.scenario, session.room.version);
        const xKey = ui.chartX || sc.axes?.[0] || 'population';
        const yKey = ui.chartY || sc.axes?.[1] || 'access';
        ui.compareIds = pickContrastingPair(activePlans, xKey, yKey);
        paint();
        await commands['compare-selected']();
    },
    'replay-prev': () => { if (modalPlan && ui.replayTurn > 0) { ui.replayTurn--; show(replayCard(modalPlan, ui.replayTurn, ui.replayLayer), false); } },
    'replay-next': () => { if (modalPlan && ui.replayTurn < TERMS) { ui.replayTurn++; show(replayCard(modalPlan, ui.replayTurn, ui.replayLayer), false); } },
    'compare-prev': () => { if (modalCompare && ui.compareTurn > 0) { ui.compareTurn--; show(compareCard(modalCompare[0], modalCompare[1], ui.compareTurn, ui.compareLayer), true); } },
    'compare-next': () => { if (modalCompare && ui.compareTurn < TERMS) { ui.compareTurn++; show(compareCard(modalCompare[0], modalCompare[1], ui.compareTurn, ui.compareLayer), true); } },
    print: () => window.print(),
    export: () => {
        const c = session.city;
        const keys = isV3(c.version) ? Object.keys(ALL_METRICS) : Object.keys(METRICS);
        csvDownload(SCENARIOS[c.id].name + '-逐轮记录', [
            ['课题', SCENARIOS[c.id].name, '规则', c.version, '版本', 'V' + (session.revision || 1)],
            ['小组', session.team, '反思', session.reflection],
            ['轮次', '行动', '事前假设', ...keys.map(k => ALL_METRICS[k].name + '（' + ALL_METRICS[k].unit + '）')],
            ...c.history.map((m, i) => [i, i ? decisionList(c.turns[i - 1]) : '既有街区', i ? session.notes?.[i - 1] || '' : '', ...keys.map(k => m[k] ?? 0)])
        ]);
    },
    'export-class': () => {
        const keys = isV3(session.room.version) ? Object.keys(ALL_METRICS) : Object.keys(METRICS);
        const rows = (ui.classData?.plans || []).filter(p => !p.archived);
        csvDownload(session.room.title + '-同题讲评摘要', [
            ['小组', '版本', '课题', ...keys.map(k => ALL_METRICS[k].name + '（' + ALL_METRICS[k].unit + '）'), '复盘说明'],
            ...rows.map(p => [p.team, 'V' + (p.revision || 1), SCENARIOS[session.id].name, ...keys.map(k => p.metrics[k] ?? 0), p.reflection])
        ]);
    },
    'export-class-full': async () => {
        const code = session.room.code;
        const headers = adminHeaders(code);
        const qBase = ['full=1', ui.revealNames ? 'reveal=1' : ''].filter(Boolean).join('&');
        let after = '', data, all = [];
        do {
            const q = [qBase, after].filter(Boolean).join('&');
            data = await api('rooms/' + code + '?' + q, undefined, headers);
            all.push(...data.plans);
            after = data.next ? 'after=' + data.next : '';
        } while (after);
        const keys = isV3(session.room.version) ? Object.keys(ALL_METRICS) : Object.keys(METRICS);
        csvDownload(session.room.title + '-教师完整评估包', [
            ['小组', '版本', '课题', ...keys.map(k => ALL_METRICS[k].name + '（' + ALL_METRICS[k].unit + '）'), '复盘论证', ...Array.from({ length: TERMS }, (_, i) => `第${i + 1}轮行动`), ...Array.from({ length: TERMS }, (_, i) => `第${i + 1}轮假设`)],
            ...all.map(p => [
                p.team, 'V' + (p.revision || 1), SCENARIOS[session.id].name,
                ...keys.map(k => p.metrics[k] ?? 0), p.reflection,
                ...Array.from({ length: TERMS }, (_, i) => decisionList(p.turns?.[i] || [])),
                ...Array.from({ length: TERMS }, (_, i) => p.notes?.[i] || '')
            ])
        ]);
        notice('已导出含逐轮决策与事前假设的完整评估包 CSV。');
    },
    submit: async () => {
        if (!session.team.trim() || !session.reflection.trim()) {
            notice('请填写小组代号和规划复盘论证。');
            const target = !session.team.trim()
                ? document.getElementById('team')
                : (document.querySelector('[data-briefing="decision"]') || document.getElementById('reflection'));
            target?.focus();
            return;
        }
        const s = session;
        const payload = {
            version: s.city.version,
            attempt: s.attempt,
            team: s.team,
            reflection: s.reflection,
            notes: Array.from({ length: TERMS }, (_, i) => s.notes?.[i] || ''),
            turns: s.city.turns,
            ...(s.parentPlan?.id ? { parentId: s.parentPlan.id } : {})
        };
        const response = await api('rooms/' + s.room.code + '/plans', payload);
        if (s === session) {
            s.submitted = response.id;
            s.revision = response.revision || s.revision || 1;
            save(s);
            go('class');
            notice(`方案 V${s.revision} 已由服务器复演并加入课堂展板。`);
        }
    }
};

document.addEventListener('click', e => {
    if (!busy && e.target.matches('.paper-canvas')) {
        const cell = hitPaper(e.target, e.clientX, e.clientY);
        if (cell >= 0) selectCell(cell, true);
        return;
    }
    const el = e.target.closest('[data-do],[data-cell],[data-layer],[data-tool],[data-view],[data-scenario],[data-room],[data-plan],[data-starter],[data-warmup],[data-replay-layer],[data-compare-layer],[data-archive]');
    if (!el || el.disabled || busy) return;
    const d = el.dataset;
    if (d.cell !== undefined) { selectCell(Number(d.cell)); return; }
    if (d.view) { ui.view = d.view; paint(); return; }
    if (d.layer) { ui.layer = d.layer; paint(); return; }
    if (d.tool) { ui.tool = d.tool; paint(); return; }
    if (d.starter) {
        const box = document.getElementById('hypothesis');
        if (box) {
            box.value = d.starter;
            session.notes[session.city.round - 1] = d.starter;
            save(session);
            box.focus();
        }
        return;
    }
    if (d.warmup) {
        ui.warmupPick = d.warmup;
        show(warmupExperiment(ui.warmupPick), true);
        return;
    }
    if (d.replayLayer && modalPlan) {
        ui.replayLayer = d.replayLayer;
        show(replayCard(modalPlan, ui.replayTurn, ui.replayLayer), false);
        return;
    }
    if (d.compareLayer && modalCompare) {
        ui.compareLayer = d.compareLayer;
        show(compareCard(modalCompare[0], modalCompare[1], ui.compareTurn, ui.compareLayer), true);
        return;
    }
    if (d.scenario) { changeSession(d.scenario); go('studio'); return; }
    if (d.room) { locked(() => join(d.room), el); return; }
    if (d.archive) {
        locked(() => updateRoomSetting({ archivePlanId: Number(d.archive), archived: d.state === '1' }, d.state === '1' ? '已将该条提交归档隐藏。' : '已恢复显示该条提交。'), el);
        return;
    }
    if (d.plan) {
        locked(async () => {
            const q = ui.revealNames ? '?reveal=1' : '';
            modalPlan = await api('rooms/' + session.room.code + '/plans/' + d.plan + q, undefined, adminHeaders(session.room.code));
            ui.replayTurn = 6;
            ui.replayLayer = 'land';
            show(replayCard(modalPlan, ui.replayTurn, ui.replayLayer), false);
        }, el);
        return;
    }
    if (['submit', 'refresh-class', 'compare-selected', 'compare-auto', 'toggle-lock', 'toggle-blind', 'toggle-reveal', 'toggle-archived', 'apply-room-config', 'export-class-full'].includes(d.do)) {
        locked(commands[d.do], el);
        return;
    }
    try { commands[d.do]?.(); } catch (err) { notice(err.message); }
});

document.addEventListener('submit', e => {
    if (!['create-room', 'join-room', 'unlock-admin'].includes(e.target.id)) return;
    e.preventDefault();
    const form = e.target, fields = new FormData(form);
    if (form.id === 'unlock-admin') {
        locked(async () => {
            const code = session.room.code, tok = String(fields.get('token') || '').trim().toUpperCase();
            await api('rooms/' + code + '/settings', { adminToken: tok, verifyOnly: true });
            saveAdminToken(code, tok);
            await refresh();
            notice('教师身份已验证，管理面板已解锁。');
        }, form.querySelector('button'));
        return;
    }
    locked(async () => {
        if (form.id === 'join-room') return join(fields.get('code'));
        const config = {
            forecast: fields.get('forecast'),
            revealEvent: fields.get('revealEvent'),
            noEviction: Boolean(fields.get('noEviction')),
            prompt: fields.get('prompt')
        };
        const room = await api('rooms', { version: RULESET, title: fields.get('title'), scenario: fields.get('scenario'), config });
        if (room.adminToken) saveAdminToken(room.code, room.adminToken);
        changeSession(room.scenario, room);
        go('class');
        show(projectionModal(room, room.adminToken), true);
        notice('课堂已创建，投屏二维码已生成，教师管理口令已自动保存。');
    }, form.querySelector('button'));
});

document.addEventListener('input', e => {
    if (e.target.id === 'hypothesis') {
        session.notes[session.city.round - 1] = e.target.value;
        save(session);
        return;
    }
    if (e.target.dataset?.briefing && !session.submitted) {
        session.briefing = session.briefing || {};
        session.briefing[e.target.dataset.briefing] = e.target.value;
        session.reflection = composeReflection(session.briefing);
        const raw = document.getElementById('reflection');
        if (raw) raw.value = session.reflection;
        const count = document.getElementById('reflection-count');
        if (count) count.textContent = String(session.reflection.length);
        const print = main.querySelector('.print-reflection');
        if (print) print.textContent = '复盘说明：' + session.reflection;
        save(session);
        return;
    }
    if (['team', 'reflection'].includes(e.target.id) && !session.submitted) {
        session[e.target.id] = e.target.value;
        if (e.target.id === 'reflection') {
            const count = document.getElementById('reflection-count');
            if (count) count.textContent = String(e.target.value.length);
            const print = main.querySelector('.print-reflection');
            if (print) print.textContent = '复盘说明：' + e.target.value;
        }
        save(session);
    }
});

document.addEventListener('change', e => {
    if (e.target.id === 'quick-tool') {
        ui.tool = e.target.value; paint();
        document.getElementById('quick-tool')?.focus({ preventScroll: true });
        return;
    }
    if (e.target.id === 'practice-forecast') {
        ui.practiceConfig = { ...ui.practiceConfig, forecast: e.target.value };
        savePracticeConfig(ui.practiceConfig);
        paint();
        return;
    }
    if (e.target.id === 'chart-x') { ui.chartX = e.target.value; paint(); return; }
    if (e.target.id === 'chart-y') { ui.chartY = e.target.value; paint(); return; }
    if (e.target.matches('.compare-check')) {
        const id = Number(e.target.dataset.compare);
        if (e.target.checked) {
            ui.compareIds = [...ui.compareIds.filter(x => x !== id), id].slice(-2);
        } else {
            ui.compareIds = ui.compareIds.filter(x => x !== id);
        }
        paint();
        return;
    }
    if (e.target.id === 'replay-turn' && modalPlan) {
        ui.replayTurn = Number(e.target.value);
        show(replayCard(modalPlan, ui.replayTurn, ui.replayLayer), false);
        dialog.querySelector('#replay-turn')?.focus();
        return;
    }
    if (e.target.id === 'compare-turn' && modalCompare) {
        ui.compareTurn = Number(e.target.value);
        show(compareCard(modalCompare[0], modalCompare[1], ui.compareTurn, ui.compareLayer), true);
        dialog.querySelector('#compare-turn')?.focus();
    }
});

document.addEventListener('keydown', e => {
    // 散点图键盘回车/空格打开方案回放
    const dot = e.target.closest('.chart-point[data-plan]');
    if (dot && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        dot.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return;
    }
    const el = e.target.closest('[data-cell]');
    if (!el) return;
    const i = Number(el.dataset.cell), x = i % 12, y = Math.floor(i / 12);
    const targets = { ArrowLeft: y * 12 + Math.max(0, x - 1), ArrowRight: y * 12 + Math.min(11, x + 1), ArrowUp: Math.max(0, y - 1) * 12 + x, ArrowDown: Math.min(8, y + 1) * 12 + x, Home: y * 12, End: y * 12 + 11 };
    if (e.key in targets) {
        e.preventDefault();
        selectCell(targets[e.key], true);
    } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectCell(i, true);
    }
});

paint();

// 支持扫描教师投屏二维码或点击直达链接（/?room=XXXXXXXX）自动加入课堂
const autoRoom = urlParams.get('room');
if (autoRoom && /^[A-Z2-9]{8}$/i.test(autoRoom.trim())) {
    const cleanCode = autoRoom.trim().toUpperCase();
    history.replaceState(null, '', location.pathname);
    if (session.room?.code !== cleanCode) {
        locked(() => join(cleanCode));
    }
}

if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('/sw.js').catch(() => {});

// 选址提案与分级预判：支持空间诊断（防剧透）、本轮末与完整六轮三种教学档位
import { LAND, ALL_METRICS, LEGACY_RULESET, TERMS, isV3, coordinate } from '../model/catalog.mjs';
import { accessRoute, canLink, place, quote, reason, settle, spatial, tieIn, upgrade } from '../model/simulation.mjs';
import { diff } from './common.mjs';

export function proposal(city, { selected: at, tool: type, link = true }) {
    const single = { at, type };
    const connectOnly = tieIn(city, single);
    const eligible = city.version !== LEGACY_RULESET && canLink(type) && (city.board[at] === 'empty' || upgrade(city, single) || connectOnly);
    const route = eligible ? accessRoute(city.board, at) : [];
    const action = (link || connectOnly) && route?.length ? { ...single, roads: route } : single;
    return { action, route, connectOnly, linked: Boolean(action.roads), error: reason(city, action), ...quote(city, action) };
}

// 空间因果定性诊断：告诉学生空间机理，而非直接剧透最优分值
function siteFinding(c, built, a, q) {
    const before = spatial(c.board).cells, after = spatial(built.board).cells, site = after[a.at];
    const homes = built.board.map((t, i) => LAND[t].capacity ? i : -1).filter(i => i >= 0);
    if (a.type === 'green') {
        const gained = homes.filter(i => after[i].coastal && !before[i].protected && after[i].protected);
        const residents = gained.reduce((n, i) => n + c.people[i], 0);
        return gained.length ? '新增保护 ' + gained.length + ' 处临水住宅，现住 ' + residents + ' 人。' : '没有临水住宅新增保护；花园仍要付维护费。';
    }
    if (a.type === 'service') {
        const gained = homes.filter(i => !before[i].served && after[i].served);
        return !site.connected ? '中心未接通西站，服务无法送达任何住宅。' : '新增覆盖 ' + gained.length + ' 处现有住宅，现住 ' + gained.reduce((n, i) => n + c.people[i], 0) + ' 人。' + (!gained.length ? '现有住宅未从这次选址扩大覆盖。' : '');
    }
    if (a.type === 'works' || a.type === 'market') {
        const affected = homes.filter(i => !before[i].nuisance && after[i].nuisance);
        const affectedPeople = affected.reduce((n, i) => n + c.people[i], 0);
        return (site.connected ? '已接路，可提供岗位和税收。' : '未接入西站：这处设施的岗位和营业税收均为零。') +
            (a.type === 'works' ? '新增 ' + affected.length + ' 处住宅（现住 ' + affectedPeople + ' 人）受相邻工坊影响。' : '');
    }
    if (LAND[a.type].capacity) return (upgrade(c, a) ? '原址加密，保留 ' + c.people[a.at] + ' 位现住居民。' : '新房从空置开始，居民按轮入住。') +
        (site.served ? '在社区服务圈内。' : site.connected ? '已接路，仍在社区服务圈外。' : '未接路，入住意愿较低。') +
        (site.coastal && !site.protected ? '临水且缺少花园保护。' : '') +
        (site.nuisance ? '紧邻生产工坊，居民将承受邻避干扰。' : '');
    if (a.type === 'road') {
        const newly = built.board.filter((t, i) => !['empty', 'water', 'road', 'station', 'green'].includes(t) && !before[i].connected && after[i].connected).length;
        return site.connected ? '支路接入西站，本次新接通 ' + newly + ' 处既有建筑。' : '这段路仍是断头孤段；与西站连通后才为沿线建筑提供接入。';
    }
    if (c.board[a.at] === 'road') {
        const cut = built.board.filter((t, i) => !['empty', 'water', 'road', 'station', 'green'].includes(t) && before[i].connected && !after[i].connected).length;
        return '拆路后，' + cut + ' 处既有建筑失去路网接入。';
    }
    if (LAND[c.board[a.at]].capacity) {
        const reloc = q.relocation ? '，需另付安置补偿 ' + q.relocation + ' 万' : '';
        return '拆除会让 ' + c.people[a.at] + ' 位现住居民立即迁出' + reloc + '（注意：迁出不等于改善原住民境况）。';
    }
    if (c.board[a.at] === 'works') {
        const relieved = homes.filter(i => before[i].nuisance && !after[i].nuisance);
        return '拆除工坊后岗位与税收减少，但 ' + relieved.length + ' 处相邻住宅解除邻避影响。';
    }
    return '拆除后，该地块可重新安排用途。';
}

function differences(base, next, version) {
    const keys = isV3(version) ? Object.keys(ALL_METRICS) : ['budget', 'population', 'access', 'jobs', 'risk'];
    const changes = keys
        .filter(k => (next[k] ?? 0) !== (base[k] ?? 0))
        .map(k => ALL_METRICS[k].name + ' ' + diff((next[k] ?? 0) - (base[k] ?? 0)) + (k === 'access' ? ' 个百分点' : ALL_METRICS[k].unit));
    return changes.join(' · ') || '各项指标均持平';
}

function terminal(city) {
    while (city.round <= TERMS) city = settle(city);
    return city;
}

// mode: 'spatial'（仅空间诊断，防剧透）| 'round'（含本轮末）| 'full'（含本轮末与期末对照）
export function forecast(c, p, mode = 'full') {
    if (p.error) return { error: p.error };
    const built = place(c, p.action);
    const finding = siteFinding(c, built, p.action, p);
    if (mode === 'spatial') {
        return { mode, finding, now: null, net: null, end: null };
    }
    const base = settle(c), next = settle(built);
    return {
        mode,
        finding,
        now: differences(base.metrics, next.metrics, c.version),
        net: next.ledger.net - base.ledger.net,
        end: mode === 'full' && c.round < TERMS ? differences(terminal(base).metrics, terminal(next).metrics, c.version) : null
    };
}

export function routeLabel(p) { return p.action.roads?.map(coordinate).join('、') || ''; }

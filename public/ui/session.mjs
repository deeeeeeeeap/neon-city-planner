// 本地草稿隔离存储、教师管理口令缓存、V1->V2 修订状态与后端 API 客户端
import { RULESET, V2_RULESET, LEGACY_RULESET, SCENARIOS, supportsRules, normalizeConfig } from '../model/catalog.mjs';
import { replay, start } from '../model/simulation.mjs';
import { uuid } from './common.mjs';

const prefix = 'fieldlab:' + RULESET + ':';
const legacyPrefixes = ['fieldlab:' + V2_RULESET + ':', 'fieldlab:' + LEGACY_RULESET + ':'];
export let storageWarning = '';

function read(key, allowLegacy = true) {
    try {
        const direct = localStorage.getItem(prefix + key);
        if (direct !== null) return JSON.parse(direct);
        if (allowLegacy) {
            for (const p of legacyPrefixes) {
                const old = localStorage.getItem(p + key);
                if (old !== null) return JSON.parse(old);
            }
        }
        return null;
    } catch {
        storageWarning = '无法读取本机草稿';
        return null;
    }
}

function write(key, obj) {
    try {
        localStorage.setItem(prefix + key, JSON.stringify(obj));
    } catch {
        storageWarning = '本机保存失败，请在离开前导出记录';
    }
}

const slot = (id, room) => id + ':' + (room?.code || 'practice');

function validRoom(r) {
    return r && typeof r.title === 'string' && /^[A-Z2-9]{8}$/.test(r.code) && Object.hasOwn(SCENARIOS, r.scenario) && supportsRules(r.version);
}

// 4 段式结构化规划论证组装与解析，兼容旧版纯文本 reflection
export const BRIEFING_KEYS = [
    ['decision', '1. 关键空间决策', '第几轮在哪些地块做了什么调整？为何优先选那里？'],
    ['benefit', '2. 受益居民与数据证据', '与零建设对照线相比，哪项指标改善最多？惠及了多少人？'],
    ['cost', '3. 代价与承担者', '预算、拆迁原住民、邻避干扰或洪涝风险分别落在了哪里？'],
    ['limit', '4. 模型盲区反思', '现实规划中，有哪些模型没算到的因素可能改变你们的结论？']
];

export function composeReflection(briefing) {
    if (!briefing || typeof briefing !== 'object') return '';
    return BRIEFING_KEYS
        .map(([k, label]) => {
            const v = String(briefing[k] || '').trim();
            return v ? `【${label.slice(3)}】${v}` : '';
        })
        .filter(Boolean)
        .join('\n')
        .slice(0, 800);
}

export function emptyBriefing() {
    return { decision: '', benefit: '', cost: '', limit: '' };
}

export function getAdminToken(code) {
    if (!code) return '';
    const map = read('admin-tokens', false) || {};
    return typeof map[code] === 'string' ? map[code] : '';
}

export function saveAdminToken(code, token) {
    if (!code) return;
    const map = read('admin-tokens', false) || {};
    if (token) map[code] = token.trim().toUpperCase();
    else delete map[code];
    write('admin-tokens', map);
}

export function getPracticeConfig() {
    return normalizeConfig(read('practice-config', false), RULESET);
}

export function savePracticeConfig(cfg) {
    write('practice-config', normalizeConfig(cfg, RULESET));
}

export function openSession(id, room = null) {
    if (!Object.hasOwn(SCENARIOS, id)) id = 'station';
    if (!validRoom(room) || room.scenario !== id) room = null;
    if (room) room = { ...room, config: normalizeConfig(room.config, room.version) };
    const version = room?.version || RULESET;
    const rules = room ? { noEviction: Boolean(room.config?.noEviction) } : { noEviction: Boolean(getPracticeConfig().noEviction) };
    // 个人沙盘仅读取当前规则版本草稿，避免把旧版底图坐标误套进 estuary-3 新底图
    let data = read(slot(id, room), Boolean(room));
    try {
        if (data) {
            const savedVersion = data.version || version;
            if (savedVersion === version) {
                const city = replay(id, data.turns, data.draft, version, rules);
                if (typeof data.attempt !== 'string') throw Error();
                return {
                    ...data,
                    version,
                    notes: Array.isArray(data.notes) ? data.notes : [],
                    briefing: data.briefing && typeof data.briefing === 'object' ? { ...emptyBriefing(), ...data.briefing } : emptyBriefing(),
                    parentPlan: data.parentPlan || null,
                    revision: data.revision || 1,
                    city, room, id
                };
            }
        }
    } catch {
        storageWarning = '旧草稿未能恢复，已打开新推演';
    }
    return {
        city: start(id, version, rules),
        version,
        room,
        id,
        notes: [],
        team: '',
        reflection: '',
        briefing: emptyBriefing(),
        parentPlan: null,
        revision: 1,
        attempt: uuid(),
        submitted: null
    };
}

export function restore() {
    const ctx = read('active');
    return openSession(ctx?.id, ctx?.room);
}

export function save(s) {
    const { id, room, attempt, team, reflection, briefing, notes, submitted, parentPlan, revision, city } = s;
    write(slot(id, room), {
        version: city.version,
        turns: city.turns,
        draft: city.draft,
        attempt,
        team,
        reflection,
        briefing,
        notes,
        submitted,
        parentPlan,
        revision
    });
    write('active', { id, room });
    if (room) {
        const list = knownRooms();
        write('rooms', [room, ...list.filter(r => r.code !== room.code)]);
    }
}

export function knownRooms() {
    const list = read('rooms');
    return Array.isArray(list) ? list.filter(validRoom) : [];
}

export function fresh(s, keepParent = false) {
    const version = s.room?.version || RULESET;
    const rules = s.room ? { noEviction: Boolean(s.room.config?.noEviction) } : { noEviction: Boolean(getPracticeConfig().noEviction) };
    const parentPlan = keepParent && s.submitted
        ? { id: s.submitted, revision: s.revision || 1, metrics: s.city.history.at(-1), reflection: s.reflection }
        : (keepParent ? s.parentPlan : null);
    return {
        ...s,
        version,
        city: start(s.id, version, rules),
        notes: [],
        team: s.team,
        reflection: '',
        briefing: emptyBriefing(),
        parentPlan,
        revision: parentPlan ? (parentPlan.revision || 1) + 1 : 1,
        attempt: uuid(),
        submitted: null
    };
}

export async function api(path, body, extraHeaders = {}) {
    let r;
    const headers = { ...extraHeaders };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    try {
        r = await fetch('/api/' + path, {
            ...(body !== undefined ? { method: 'POST', body: JSON.stringify(body) } : {}),
            headers,
            signal: AbortSignal.timeout(12000)
        });
    } catch {
        throw Error('未能连接课堂。草稿仍在本机，可稍后重试。');
    }
    if (!r.headers.get('content-type')?.includes('application/json'))
        throw Error('未连接教学 Worker。个人推演仍可使用。');
    const payload = await r.json();
    if (!r.ok)
        throw Error(payload.error || '请求失败，请稍后重试。');
    return payload;
}

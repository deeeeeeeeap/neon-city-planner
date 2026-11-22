import { RULESET, LEGACY_RULESET, SCENARIOS, supportsRules } from '../model/catalog.mjs';
import { replay, start } from '../model/simulation.mjs';
import { uuid } from './common.mjs';
const prefix = 'fieldlab:' + RULESET + ':';
export let storageWarning = '';
function read(key) { try {
    return JSON.parse(localStorage.getItem(prefix + key) ?? localStorage.getItem('fieldlab:' + LEGACY_RULESET + ':' + key));
}
catch {
    storageWarning = '无法读取本机草稿';
    return null;
} }
function write(key, obj) { try {
    localStorage.setItem(prefix + key, JSON.stringify(obj));
}
catch {
    storageWarning = '本机保存失败，请在离开前导出记录';
} }
const slot = (id, room) => id + ':' + (room?.code || 'practice');
function validRoom(r) { return r && typeof r.title === 'string' && /^[A-Z2-9]{8}$/.test(r.code) && Object.hasOwn(SCENARIOS, r.scenario) && supportsRules(r.version); }
export function openSession(id, room = null) {
    if (!Object.hasOwn(SCENARIOS, id))
        id = 'station';
    if (!validRoom(room) || room.scenario !== id)
        room = null;
    let data = read(slot(id, room));
    try {
        if (data) {
            const city = replay(id, data.turns, data.draft, room?.version);
            if (typeof data.attempt !== 'string')
                throw Error();
            return { ...data, notes: Array.isArray(data.notes) ? data.notes : [], city, room, id };
        }
    }
    catch {
        storageWarning = '旧草稿未能恢复，已打开新推演';
    }
    return { city: start(id, room?.version), room, id, notes: [], team: '', reflection: '', attempt: uuid(), submitted: null };
}
export function restore() { const ctx = read('active'); return openSession(ctx?.id, ctx?.room); }
export function save(s) {
    const { id, room, attempt, team, reflection, notes, submitted, city } = s;
    write(slot(id, room), { turns: city.turns, draft: city.draft, attempt, team, reflection, notes, submitted });
    write('active', { id, room });
    if (room) {
        const list = knownRooms();
        write('rooms', [room, ...list.filter(r => r.code !== room.code)]);
    }
}
export function knownRooms() { const list = read('rooms'); return Array.isArray(list) ? list.filter(validRoom) : []; }
export function fresh(s) { return { ...s, city: start(s.id, s.room?.version), notes: [], team: s.team, reflection: '', attempt: uuid(), submitted: null }; }
export async function api(path, body) {
    let r;
    try {
        r = await fetch('/api/' + path, { ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(12000) });
    }
    catch {
        throw Error('未能连接课堂。草稿仍在本机，可稍后重试。');
    }
    if (!r.headers.get('content-type')?.includes('application/json'))
        throw Error('未连接教学 Worker。个人推演仍可使用。');
    const payload = await r.json();
    if (!r.ok)
        throw Error(payload.error || '请求失败，请稍后重试。');
    return payload;
}

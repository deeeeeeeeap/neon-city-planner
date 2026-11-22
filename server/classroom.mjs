import { SCENARIOS, LEGACY_RULESET, TERMS, supportsRules } from '../public/model/catalog.mjs';
import { replay } from '../public/model/simulation.mjs';
import { json, field, reject, readBody } from './http.mjs';
const roomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), v => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join('');
const summary = row => ({ id: row.id, team: row.team, reflection: row.reflection, metrics: JSON.parse(row.metrics), created_at: row.created_at });
export async function classroom(req, db, url) {
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
        const body = await readBody(req), title = field(body.title, 1, 48, '课堂名称');
        if (typeof body.scenario !== 'string' || !Object.hasOwn(SCENARIOS, body.scenario))
            reject(400, '请选择已有课题。');
        // Cached v1 clients omit version and cannot open rooms created under the new rules.
        const version = body.version ?? LEGACY_RULESET;
        if (!supportsRules(version)) reject(409, '此教学版本暂不支持，请刷新工作台。');
        const code = roomCode();
        await db.prepare('INSERT INTO studio_rooms(code,title,scenario,version) VALUES(?,?,?,?)').bind(code, title, body.scenario, version).run();
        return json({ code, title, scenario: body.scenario, version }, 201);
    }
    const match = /^\/api\/rooms\/([A-Z2-9]{8})(?:\/(plans)(?:\/(\d+))?)?$/.exec(url.pathname);
    if (!match)
        reject(404, '未找到这个课堂，请核对八位课堂码。');
    const [, code, plans, id] = match;
    const room = await db.prepare('SELECT code,title,scenario,version FROM studio_rooms WHERE code=?').bind(code).first();
    if (!room)
        reject(404, '未找到这个课堂，请核对课堂码。');
    if (!plans && req.method === 'GET') {
        const after = Number(url.searchParams.get('after') || 0);
        if (!Number.isSafeInteger(after) || after < 0)
            reject(400, '分页位置无效。');
        const { results } = await db.prepare('SELECT id,team,reflection,metrics,created_at FROM studio_plans WHERE room=? AND id>? ORDER BY id LIMIT 41').bind(code, after).all();
        const page = results.slice(0, 40).map(summary);
        return json({ ...room, plans: page, next: results.length > 40 ? page.at(-1).id : null });
    }
    if (id && req.method === 'GET') {
        const row = await db.prepare('SELECT id,team,reflection,metrics,turns,notes,created_at FROM studio_plans WHERE room=? AND id=?').bind(code, Number(id)).first();
        if (!row)
            reject(404, '这个课堂中没有该方案。');
        return json({ ...summary(row), version: room.version, scenario: room.scenario, turns: JSON.parse(row.turns), notes: JSON.parse(row.notes) });
    }
    if (plans && !id && req.method === 'POST') {
        const b = await readBody(req);
        if (b.version !== room.version || !supportsRules(room.version))
            reject(409, '规则版本不一致，请使用同一版本的课堂。');
        if (typeof b.attempt !== 'string' || !/^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(b.attempt))
            reject(400, '方案标识无效，请重新打开工作台。');
        const team = field(b.team, 1, 24, '小组名'), reflection = field(b.reflection, 1, 600, '复盘说明');
        if (!Array.isArray(b.turns) || b.turns.length !== TERMS)
            reject(400, '请先完成全部六轮。');
        let city;
        try {
            city = replay(room.scenario, b.turns, [], room.version);
        }
        catch (e) {
            reject(400, e.message);
        }
        const fieldNotes = b.notes ?? [];
        if (!Array.isArray(fieldNotes) || fieldNotes.length > TERMS || fieldNotes.some(n => typeof n !== 'string' || n.length > 180))
            reject(400, '每轮假设限 180 字。');
        const notes = JSON.stringify(fieldNotes), turns = JSON.stringify(city.turns), metrics = JSON.stringify(city.metrics);
        const inserted = await db.prepare('INSERT INTO studio_plans(room,attempt,team,reflection,turns,metrics,notes) VALUES(?,?,?,?,?,?,?) ON CONFLICT(room,attempt) DO NOTHING RETURNING id').bind(code, b.attempt, team, reflection, turns, metrics, notes).first();
        if (inserted)
            return json({ id: inserted.id, metrics: city.metrics }, 201);
        const prior = await db.prepare('SELECT id,team,reflection,turns,notes FROM studio_plans WHERE room=? AND attempt=?').bind(code, b.attempt).first();
        if (!prior || prior.team !== team || prior.reflection !== reflection || prior.turns !== turns || prior.notes !== notes)
            reject(409, '这个方案已经提交；新方案请重新开始推演。');
        return json({ id: prior.id, metrics: city.metrics });
    }
    reject(405, '请求方法不适用。');
}

// 课堂建课、方案服务端复演、教师管理（锁房/盲评/归档）与 V1->V2 修订追踪接口
import { SCENARIOS, LEGACY_RULESET, TERMS, supportsRules, normalizeConfig } from '../public/model/catalog.mjs';
import { replay } from '../public/model/simulation.mjs';
import { json, field, reject, readBody } from './http.mjs';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomToken = length => Array.from(crypto.getRandomValues(new Uint8Array(length)), v => ALPHABET[v % 32]).join('');
const roomCode = () => randomToken(8);
const adminSecret = () => randomToken(10);

async function sha256Hex(text) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

function parseJson(raw, fallback) {
    try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

// 校验教师管理口令（仅比对 SHA-256 哈希，不落库明文）
async function verifyAdmin(room, token) {
    if (!room.admin_hash || typeof token !== 'string' || !token.trim()) return false;
    const hashed = await sha256Hex(token.trim().toUpperCase());
    return hashed === room.admin_hash;
}

// 构建方案父子索引映射，将任意修订层级（V1->V2->V3...）追溯到同一个根方案 ID
function buildRootResolver(rows) {
    const parentOf = new Map(rows.map(r => [r.id, r.parent_id ?? null]));
    return id => {
        let cur = id, guard = 0;
        while (parentOf.get(cur) && guard++ < 10) cur = parentOf.get(cur);
        return cur;
    };
}

// 盲评模式下按根方案稳定编号匿名化小组代号，同时保留多轮修订关联
function blindLabel(row, rootIndexMap, resolveRoot) {
    const rootId = resolveRoot ? resolveRoot(row.id) : (row.parent_id || row.id);
    if (!rootIndexMap.has(rootId)) rootIndexMap.set(rootId, rootIndexMap.size + 1);
    const num = String(rootIndexMap.get(rootId)).padStart(2, '0');
    return '方案 ' + num;
}

function formatSummary(row, maskName) {
    return {
        id: row.id,
        team: maskName ?? row.team,
        reflection: row.reflection,
        metrics: parseJson(row.metrics, {}),
        revision: row.revision ?? 1,
        parent_id: row.parent_id ?? null,
        archived: Boolean(row.archived),
        created_at: row.created_at
    };
}

export async function classroom(req, db, url) {
    // 教师开设同题课堂
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
        const body = await readBody(req), title = field(body.title, 1, 48, '课堂名称');
        if (typeof body.scenario !== 'string' || !Object.hasOwn(SCENARIOS, body.scenario))
            reject(400, '请选择已有课题。');
        // 兼容未传 version 的旧缓存客户端，回退到历史规则
        const version = body.version ?? LEGACY_RULESET;
        if (!supportsRules(version)) reject(409, '此教学版本暂不支持，请刷新工作台。');
        const config = normalizeConfig(body.config, version);
        const code = roomCode();
        const adminToken = adminSecret();
        const adminHash = await sha256Hex(adminToken);
        await db.prepare('INSERT INTO studio_rooms(code,title,scenario,version,config,locked,blind,admin_hash) VALUES(?,?,?,?,?,0,0,?)')
            .bind(code, title, body.scenario, version, JSON.stringify(config), adminHash).run();
        return json({ code, title, scenario: body.scenario, version, config, locked: false, blind: false, adminToken }, 201);
    }

    const match = /^\/api\/rooms\/([A-Z2-9]{8})(?:\/(plans|settings)(?:\/(\d+))?)?$/.exec(url.pathname);
    if (!match)
        reject(404, '未找到这个课堂，请核对八位课堂码。');
    const [, code, sub, id] = match;
    const room = await db.prepare('SELECT code,title,scenario,version,config,locked,blind,admin_hash FROM studio_rooms WHERE code=?').bind(code).first();
    if (!room)
        reject(404, '未找到这个课堂，请核对课堂码。');

    const roomConfig = normalizeConfig(parseJson(room.config, {}), room.version);
    const headerToken = req.headers.get('x-admin-token') || '';
    const isAdmin = await verifyAdmin(room, headerToken);
    const revealNames = isAdmin && url.searchParams.get('reveal') === '1';
    const roomMeta = {
        code: room.code, title: room.title, scenario: room.scenario, version: room.version,
        config: roomConfig, locked: Boolean(room.locked), blind: Boolean(room.blind), isAdmin
    };

    // 教师课堂管理接口：验证口令、锁房/解锁、盲评开关、更新教学配置、归档/恢复异常提交
    if (sub === 'settings' && !id && req.method === 'POST') {
        const b = await readBody(req);
        const authorized = await verifyAdmin(room, b.adminToken || headerToken);
        if (!authorized) reject(403, '教师管理口令无效，请核对建课时生成的管理口令。');
        if (b.verifyOnly) return json({ ...roomMeta, isAdmin: true });

        let nextLocked = Boolean(room.locked);
        let nextBlind = Boolean(room.blind);
        let nextConfig = roomConfig;
        if (typeof b.locked === 'boolean') nextLocked = b.locked;
        if (typeof b.blind === 'boolean') nextBlind = b.blind;
        if (b.config && typeof b.config === 'object') nextConfig = normalizeConfig({ ...roomConfig, ...b.config }, room.version);

        await db.prepare('UPDATE studio_rooms SET locked=?, blind=?, config=? WHERE code=?')
            .bind(nextLocked ? 1 : 0, nextBlind ? 1 : 0, JSON.stringify(nextConfig), code).run();

        if (Number.isInteger(b.archivePlanId) && b.archivePlanId > 0 && typeof b.archived === 'boolean') {
            await db.prepare('UPDATE studio_plans SET archived=? WHERE room=? AND id=?')
                .bind(b.archived ? 1 : 0, code, b.archivePlanId).run();
        }
        return json({ ...roomMeta, config: nextConfig, locked: nextLocked, blind: nextBlind, isAdmin: true });
    }

    // 获取课堂信息与同题方案列表
    if (!sub && req.method === 'GET') {
        const after = Number(url.searchParams.get('after') || 0);
        if (!Number.isSafeInteger(after) || after < 0)
            reject(400, '分页位置无效。');
        const includeArchived = isAdmin && url.searchParams.get('includeArchived') === '1';
        const full = url.searchParams.get('full') === '1';
        const cols = full
            ? 'id,team,reflection,metrics,turns,notes,revision,parent_id,archived,created_at'
            : 'id,team,reflection,metrics,revision,parent_id,archived,created_at';
        const filterSql = includeArchived ? '' : ' AND archived=0';
        const { results } = await db.prepare(`SELECT ${cols} FROM studio_plans WHERE room=?${filterSql} AND id>? ORDER BY id LIMIT 41`)
            .bind(code, after).all();
        const rootMap = new Map();
        let resolveRoot = null;
        if (room.blind && !revealNames) {
            const { results: allIds } = await db.prepare('SELECT id,parent_id FROM studio_plans WHERE room=? ORDER BY id').bind(code).all();
            resolveRoot = buildRootResolver(allIds);
            for (const item of allIds) blindLabel(item, rootMap, resolveRoot);
        }
        const page = results.slice(0, 40).map(row => {
            const mask = room.blind && !revealNames ? blindLabel(row, rootMap, resolveRoot) : null;
            const item = formatSummary(row, mask);
            if (full) {
                item.turns = parseJson(row.turns, []);
                item.notes = parseJson(row.notes, []);
            }
            return item;
        });
        return json({ ...roomMeta, plans: page, next: results.length > 40 ? page.at(-1).id : null });
    }

    // 获取单个方案详情用于逐轮回放与双组对比
    if (sub === 'plans' && id && req.method === 'GET') {
        const row = await db.prepare('SELECT id,team,reflection,metrics,turns,notes,revision,parent_id,archived,created_at FROM studio_plans WHERE room=? AND id=?')
            .bind(code, Number(id)).first();
        if (!row || (row.archived && !isAdmin))
            reject(404, '这个课堂中没有该方案。');
        let mask = null;
        if (room.blind && !revealNames) {
            const { results: allIds } = await db.prepare('SELECT id,parent_id FROM studio_plans WHERE room=? ORDER BY id').bind(code).all();
            const resolveRoot = buildRootResolver(allIds);
            const rootMap = new Map();
            for (const item of allIds) blindLabel(item, rootMap, resolveRoot);
            mask = blindLabel(row, rootMap, resolveRoot);
        }
        return json({
            ...formatSummary(row, mask),
            version: room.version,
            scenario: room.scenario,
            config: roomConfig,
            turns: parseJson(row.turns, []),
            notes: parseJson(row.notes, [])
        });
    }

    // 提交六轮方案（支持初稿 V1 与讲评后修订版 V2+）
    if (sub === 'plans' && !id && req.method === 'POST') {
        if (room.locked)
            reject(403, '教师已锁定本课堂，当前暂不可提交新方案。');
        const b = await readBody(req);
        if (b.version !== room.version || !supportsRules(room.version))
            reject(409, '规则版本不一致，请使用同一版本的课堂。');
        if (typeof b.attempt !== 'string' || !/^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(b.attempt))
            reject(400, '方案标识无效，请重新打开工作台。');
        const team = field(b.team, 1, 24, '小组名'), reflection = field(b.reflection, 1, 800, '复盘说明');
        if (!Array.isArray(b.turns) || b.turns.length !== TERMS)
            reject(400, '请先完成全部六轮。');

        let parentId = null, revision = 1;
        if (b.parentId !== undefined && b.parentId !== null) {
            if (!Number.isInteger(b.parentId) || b.parentId <= 0)
                reject(400, '参照初稿标识无效。');
            const parent = await db.prepare('SELECT id,revision FROM studio_plans WHERE room=? AND id=?').bind(code, b.parentId).first();
            if (!parent)
                reject(400, '未找到对应的初稿方案。');
            if ((parent.revision || 1) >= 5)
                reject(400, '同一方案最多提交 5 个修订版本。');
            parentId = parent.id;
            revision = (parent.revision || 1) + 1;
        }

        let city;
        try {
            city = replay(room.scenario, b.turns, [], room.version, { noEviction: roomConfig.noEviction });
        } catch (e) {
            reject(400, e.message);
        }

        const fieldNotes = b.notes ?? [];
        if (!Array.isArray(fieldNotes) || fieldNotes.length > TERMS || fieldNotes.some(n => typeof n !== 'string' || n.length > 180))
            reject(400, '每轮假设限 180 字。');
        const notes = JSON.stringify(fieldNotes), turns = JSON.stringify(city.turns), metrics = JSON.stringify(city.metrics);
        const inserted = await db.prepare('INSERT INTO studio_plans(room,attempt,team,reflection,turns,metrics,notes,revision,parent_id,archived) VALUES(?,?,?,?,?,?,?,?,?,0) ON CONFLICT(room,attempt) DO NOTHING RETURNING id')
            .bind(code, b.attempt, team, reflection, turns, metrics, notes, revision, parentId).first();
        if (inserted)
            return json({ id: inserted.id, revision, parent_id: parentId, metrics: city.metrics }, 201);
        const prior = await db.prepare('SELECT id,team,reflection,turns,notes,revision,parent_id FROM studio_plans WHERE room=? AND attempt=?').bind(code, b.attempt).first();
        if (!prior || prior.team !== team || prior.reflection !== reflection || prior.turns !== turns || prior.notes !== notes || (prior.parent_id ?? null) !== parentId)
            reject(409, '这个方案已经提交；新方案请重新开始推演。');
        return json({ id: prior.id, revision: prior.revision ?? 1, parent_id: prior.parent_id ?? null, metrics: city.metrics });
    }

    reject(405, '请求方法不适用。');
}

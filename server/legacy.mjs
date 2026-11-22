import { json, field, readBody, reject } from './http.mjs';
// Kept separate: historic clients submit their own score; studio plans never do.
export async function leaderboard(req, db, url) {
    if (req.method === 'GET') {
        const n = parseInt(url.searchParams.get('limit') ?? '10', 10), limit = n > 0 ? Math.min(100, n) : 10;
        const { results } = await db.prepare('SELECT id,name,score,population,happiness,pollution,created_at FROM leaderboard ORDER BY score DESC,created_at ASC LIMIT ?').bind(limit).all();
        return json({ success: true, data: results });
    }
    if (req.method === 'POST') {
        const b = await readBody(req), name = field(b.name, 2, 20, '玩家名称');
        const values = ['score', 'population', 'happiness', 'pollution'].map(k => {
            if (!Number.isFinite(b[k]) || b[k] < 0 || b[k] > 1000000)
                reject(400, '指标超出允许范围。');
            return Math.floor(b[k]);
        });
        await db.prepare('INSERT INTO leaderboard(name,score,population,happiness,pollution) VALUES(?,?,?,?,?)').bind(name, ...values).run();
        return json({ success: true });
    }
    reject(405, '请求方法不适用。');
}

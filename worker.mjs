import { classroom } from './server/classroom.mjs';
import { leaderboard } from './server/legacy.mjs';
import { json, Problem, reject } from './server/http.mjs';
export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (!url.pathname.startsWith('/api/'))
            return env.ASSETS.fetch(request);
        try {
            if (url.pathname === '/api/leaderboard')
                return await leaderboard(request, env.DB, url);
            if (url.pathname === '/api/rooms' || url.pathname.startsWith('/api/rooms/'))
                return await classroom(request, env.DB, url);
            reject(404, '接口不存在。');
        }
        catch (e) {
            if (e instanceof Problem)
                return json({ success: false, error: e.message }, e.status);
            return json({ success: false, error: '课堂存储暂不可用。请稍后重试；首次运行请由教师检查 D1 迁移。' }, 503);
        }
    }
};

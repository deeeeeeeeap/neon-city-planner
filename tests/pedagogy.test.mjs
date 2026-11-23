// 课程深度优化全链路测试：estuary-3 三题差异底图、公平指标、防剧透预判、听证会、五图层、散点图、QR码、双组对比与教师管房
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../worker.mjs';
import { RULESET, ROAD_WORK, TERMS, POLICY, scenarioSpec, goalMet } from '../public/model/catalog.mjs';
import { start, place, settle, replay, spatial, accessRoute } from '../public/model/simulation.mjs';
import { proposal, forecast } from '../public/ui/proposal.mjs';
import { collectHearings } from '../public/ui/hearings.mjs';
import { drawMap } from '../public/ui/map.mjs';
import { compareCard, settlement } from '../public/ui/report.mjs';
import { tradeoffChart, pickContrastingPair } from '../public/ui/charts.mjs';
import { qrMatrix, qrSvg } from '../public/ui/qr.mjs';
import { warmupExperiment } from '../public/ui/warmup.mjs';
import { coordinateRuler } from '../public/ui/diorama.mjs';
import { buildScene, draftFaces } from '../public/ui/paper/scene.mjs';
import { renderScene, shadowMap } from '../public/ui/paper/render.mjs';

const act = (at, type, extra = {}) => ({ at, type, ...extra });

test('estuary-3 三套课题底图显著差异化，且所有空地均能在一轮道路额度内接入西站', () => {
    const boards = ['station', 'sponge', 'renewal'].map(id => start(id, RULESET).board);
    assert.notDeepEqual(boards[0], boards[1]);
    assert.notDeepEqual(boards[1], boards[2]);
    assert.notDeepEqual(boards[0], boards[2]);
    for (const id of ['station', 'sponge', 'renewal']) {
        const c = start(id, RULESET);
        for (const [at, t] of c.board.entries()) {
            if (t !== 'empty') continue;
            const route = accessRoute(c.board, at);
            assert.ok(Array.isArray(route) && route.length <= ROAD_WORK, `${id} 地块 ${at} 需铺路 ${route?.length} 格`);
            const built = place(c, { at, type: 'home', ...(route.length ? { roads: route } : {}) });
            assert.equal(spatial(built.board).cells[at].connected, true);
        }
    }
});

test('estuary-3 三套课题零干预不能全达标，但存在分期可达标方案，且分期拨款与二阶段事件准确生效', () => {
    const v3Plans = {
        // 第 1 轮补社区中心+原址加密，第 2 轮加密+商铺，第 3/4 轮用分期拨款盘活东北孤立旧路并增建住房
        station: [
            [act(41, 'service'), act(38, 'midrise'), act(40, 'midrise')],
            [act(42, 'midrise'), act(62, 'midrise'), act(28, 'market')],
            [act(19, 'road'), act(44, 'midrise'), act(67, 'midrise')],
            [act(37, 'midrise')],
            [],
            []
        ],
        // 第 1 轮先布三座雨水花园护住 5 处临水老宅（0 拆迁！），第 2/3 轮用分期拨款补社区服务与原址加密
        sponge: [
            [act(19, 'green'), act(68, 'green'), act(77, 'green')],
            [act(38, 'midrise'), act(40, 'midrise'), act(41, 'service')],
            [act(62, 'midrise'), act(65, 'midrise')],
            [],
            [],
            []
        ],
        // 第 1 轮打通东侧工业支线 H5 并建新工坊 + 拆冲突老工坊 E6，第 2/3 轮补工坊与住宅加密
        renewal: [
            [act(55, 'road'), act(64, 'clear'), act(67, 'works'), act(57, 'works')],
            [act(25, 'clear'), act(79, 'works'), act(39, 'midrise')],
            [act(40, 'midrise'), act(63, 'midrise')],
            [act(42, 'service')],
            [],
            []
        ]
    };

    for (const [id, turns] of Object.entries(v3Plans)) {
        const spec = scenarioSpec(id, RULESET);
        const none = replay(id, Array.from({ length: TERMS }, () => []), [], RULESET);
        assert.equal(spec.goals.every(g => goalMet(none.metrics, g)), false, `${id} 零建设不应全达标`);
        const run = replay(id, turns, [], RULESET);
        assert.equal(spec.goals.every(g => goalMet(run.metrics, g)), true, `${id} 未达标: ${JSON.stringify(run.metrics)}`);
    }

    // 验证第 2、4 轮末分期拨款
    const r1 = settle(start('station', RULESET));
    assert.equal(r1.ledger.grant, 0);
    const r2 = settle(r1);
    assert.equal(r2.ledger.grant, POLICY.grantRounds[2]);
    const r4 = settle(settle(r2));
    assert.equal(r4.ledger.grant, POLICY.grantRounds[4]);

    // 验证海绵课题第 5 轮极端高潮位应急费用从 14 升至 22 万/处
    const s3 = settle(settle(settle(start('sponge', RULESET))));
    const s5 = settle(settle(s3));
    assert.ok(s5.ledger.relief > s3.ledger.relief, '第 5 轮高潮位未保护临水住宅应急费应显著上升');
});

test('estuary-3 反拆迁刷分机制：拆迁计入原住民迁出与安置费；零拆迁红线拒绝拆除有人住宅', () => {
    const base = start('sponge', RULESET);
    // 拆除 H3（索引 31，现住 16 人）需支付 30 + 16*2 = 62 万，累计迁出 16 人
    const dem1 = place(base, act(31, 'clear'));
    assert.equal(base.metrics.budget - dem1.metrics.budget, 62);
    assert.equal(dem1.metrics.displaced, 16);
    // 再拆 H4（索引 43）累计迁出 32 人，违反海绵课题 displaced <= 16 目标
    const dem2 = place(dem1, act(43, 'clear'));
    assert.equal(dem2.metrics.displaced, 32);
    const spec = scenarioSpec('sponge', RULESET);
    const dispGoal = spec.goals.find(g => g[0] === 'displaced');
    assert.equal(goalMet(dem2.metrics, dispGoal), false);

    // 零拆迁红线：拒绝拆除有人住宅，允许拆除工坊和原址加密
    const guarded = start('renewal', RULESET, { noEviction: true });
    assert.throws(() => place(guarded, act(37, 'clear')), /零拆迁红线/);
    assert.doesNotThrow(() => place(guarded, act(25, 'clear')));
    assert.doesNotThrow(() => place(guarded, act(37, 'midrise')));
});

test('防剧透预判模式与街区听证会反馈严格反映真实空间因果', () => {
    const base = start('station', RULESET);
    const p = proposal(base, { selected: 0, tool: 'market', link: true });
    const spatialOnly = forecast(base, p, 'spatial');
    assert.match(spatialOnly.finding, /已接路/);
    assert.equal(spatialOnly.now, null);
    assert.equal(spatialOnly.end, null);

    const roundOnly = forecast(base, p, 'round');
    assert.ok(typeof roundOnly.now === 'string');
    assert.equal(roundOnly.end, null);

    const full = forecast(base, p, 'full');
    assert.ok(typeof full.end === 'string');

    // 听证会：拆迁 + 孤立商铺同时被捕捉并点出坐标；结算弹窗正确对照本轮起点与事前假设
    const drafted = place(place(base, act(38, 'clear')), act(0, 'market'));
    const next = settle(drafted);
    const items = collectHearings(base, next, drafted.draft);
    assert.ok(items.some(h => h.title.includes('C4') && h.title.includes('迁出')));
    assert.ok(items.some(h => h.title.includes('A1') && h.title.includes('尚未连通')));
    const modalHtml = settlement(drafted, '检验拆迁与孤立商铺的影响');
    assert.match(modalHtml, /检验拆迁与孤立商铺的影响/);
    assert.match(modalHtml, /C4 拆除导致 16 位原住民迁出/);
    assert.match(modalHtml, /A1 街区商业 尚未连通/);
});

test('五图层图纸、双组并排对比 ID 绝对隔离、3D 新图层与本地二维码/散点图/微实验正常产出', () => {
    const c = start('renewal', RULESET);
    const occSvg = drawMap(c, { layer: 'occupancy' });
    assert.match(occSvg, /16\/28/);
    const nuisSvg = drawMap(c, { layer: 'nuisance' });
    assert.match(nuisSvg, /nuisance/);

    // 双组并排对比弹窗：左右 SVG prefix 彻底隔离无 ID 冲突
    const emptyTurns = Array.from({ length: TERMS }, () => []);
    const planA = { id: 1, team: '甲组', revision: 1, scenario: 'renewal', version: RULESET, config: {}, reflection: '甲组反思', turns: emptyTurns, notes: [] };
    const planB = { id: 2, team: '乙组', revision: 2, scenario: 'renewal', version: RULESET, config: {}, reflection: '乙组反思', turns: [[act(55, 'road')], [], [], [], [], []], notes: ['先通支路'] };
    const html = compareCard(planA, planB, 1, 'nuisance');
    const allIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(allIds.length, new Set(allIds).size, '双组并排对比的 SVG ID 存在重复冲突');

    // 3D 纸模入住与邻避图层 + 草稿角标正常光栅化
    for (const layer of ['occupancy', 'nuisance']) {
        const faces = buildScene(c.board, layer, c.people).concat(draftFaces([55, 64]));
        const frame = renderScene(faces, shadowMap(faces), 0, 320, 192, 55);
        assert.equal(frame.pixels.length, 320 * 192);
    }

    // 零依赖标准 QR 码
    const qr = qrMatrix('https://fieldlab.example/?room=ABCD2345');
    assert.ok(qr && qr.size >= 25);
    assert.equal(qr.grid[0][0], 1);
    assert.equal(qr.grid[0][qr.size - 1], 1);
    assert.equal(qr.grid[qr.size - 1][0], 1);
    assert.match(qrSvg('https://fieldlab.example/?room=ABCD2345'), /<svg class="qr-svg"/);

    // 权衡散点图含基准、目标线与 V1->V2 箭头
    const baseline = replay('renewal', emptyTurns, [], RULESET).metrics;
    const svgChart = tradeoffChart({
        scenario: 'renewal', version: RULESET, baseline, xKey: 'jobs', yKey: 'nuisance',
        plans: [
            { id: 1, team: '一组', revision: 1, parent_id: null, metrics: { ...baseline, jobs: 140, nuisance: 32, displaced: 0 } },
            { id: 2, team: '一组', revision: 2, parent_id: 1, metrics: { ...baseline, jobs: 210, nuisance: 16, displaced: 0 } }
        ]
    });
    assert.match(svgChart, /零建设基准/);
    assert.match(svgChart, /marker-end="url\(#rev-arrow\)"/);

    // 5 分钟热身微实验
    const warm = warmupExperiment('e3-road');
    assert.match(warm, /判断准确/);
    assert.match(warm, /A1 仅建商铺/);
});

test('Worker 教师课堂治理（口令验证/锁房/盲评/归档/全量导出）与 V1->V2 修订提交', async () => {
    const db = new DatabaseSync(':memory:');
    for (const name of ['0001_init', '0002_classroom', '0003_field_notes', '0004_pedagogy'])
        db.exec(readFileSync(new URL('../migrations/' + name + '.sql', import.meta.url), 'utf8'));
    const DB = {
        prepare(sql) {
            const st = db.prepare(sql);
            const bind = (...values) => ({ first: () => st.get(...values), all: () => ({ results: st.all(...values) }), run: () => st.run(...values) });
            return { ...bind(), bind };
        }
    };
    async function call(path, body, headers = {}) {
        const init = body === undefined
            ? { headers }
            : { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) };
        const res = await worker.fetch(new Request('https://studio.test/api/' + path, init), { DB });
        return [res.status, await res.json()];
    }

    // 1. 建课返回一次性 adminToken，数据库仅存哈希
    const [st, room] = await call('rooms', {
        title: '高阶规划工作室', scenario: 'sponge', version: RULESET,
        config: { forecast: 'spatial', revealEvent: 'hint', noEviction: true, prompt: '如何零拆迁守住水岸？' }
    });
    assert.equal(st, 201);
    assert.ok(room.adminToken && room.adminToken.length === 10);
    const dbRow = db.prepare('SELECT admin_hash FROM studio_rooms WHERE code=?').get(room.code);
    assert.notEqual(dbRow.admin_hash, room.adminToken);
    assert.equal(dbRow.admin_hash.length, 64);

    // 2. 开启零拆迁红线的课堂拒绝含拆迁有人住宅的提交
    const empty6 = Array.from({ length: TERMS }, () => []);
    const badDemolish = await call(`rooms/${room.code}/plans`, {
        version: RULESET, attempt: crypto.randomUUID(), team: '拆迁组',
        reflection: '拆了老宅', turns: [[act(31, 'clear')], [], [], [], [], []]
    });
    assert.equal(badDemolish[0], 400);
    assert.match(badDemolish[1].error, /零拆迁红线/);

    // 3. 提交 V1 初稿，并基于 parentId 提交 V2 修订版
    const [s1, v1] = await call(`rooms/${room.code}/plans`, {
        version: RULESET, attempt: crypto.randomUUID(), team: '海绵一组',
        reflection: '初稿只建了一座花园', notes: ['先保北岸'], turns: [[act(19, 'green')], [], [], [], [], []]
    });
    assert.equal(s1, 201);
    assert.equal(v1.revision, 1);

    const [s2, v2] = await call(`rooms/${room.code}/plans`, {
        version: RULESET, attempt: crypto.randomUUID(), team: '海绵一组', parentId: v1.id,
        reflection: '评图后增补两座花园实现零暴露', notes: ['补全三座花园'],
        turns: [[act(19, 'green'), act(68, 'green'), act(77, 'green')], [], [], [], [], []]
    });
    assert.equal(s2, 201);
    assert.equal(v2.revision, 2);
    assert.equal(v2.parent_id, v1.id);

    // 4. 错误教师口令被拒；正确口令开启盲评与锁房
    assert.equal((await call(`rooms/${room.code}/settings`, { adminToken: 'WRONGT0KEN', locked: true }))[0], 403);
    const [okSet, updated] = await call(`rooms/${room.code}/settings`, { adminToken: room.adminToken, locked: true, blind: true });
    assert.equal(okSet, 200);
    assert.equal(updated.locked, true);
    assert.equal(updated.blind, true);

    // 锁房后禁止提交
    assert.equal((await call(`rooms/${room.code}/plans`, {
        version: RULESET, attempt: crypto.randomUUID(), team: '迟交组', reflection: '补交', turns: empty6
    }))[0], 403);

    // 盲评时普通请求匿名化且保留同一小组映射，管理员带 reveal=1 可揭晓实名
    const [, anonList] = await call(`rooms/${room.code}`);
    assert.equal(anonList.plans[0].team, '方案 01');
    assert.equal(anonList.plans[1].team, '方案 01');
    const [, anonDetail] = await call(`rooms/${room.code}/plans/${v2.id}`);
    assert.equal(anonDetail.team, '方案 01');
    const [, revealed] = await call(`rooms/${room.code}?reveal=1&full=1`, undefined, { 'X-Admin-Token': room.adminToken });
    assert.equal(revealed.plans[1].team, '海绵一组');
    assert.equal(revealed.plans[1].turns.length, 6);
    assert.equal(revealed.plans[1].notes[0], '补全三座花园');

    // 教师归档 v1 后默认列表仅剩 v2，管理员 includeArchived=1 可找回
    await call(`rooms/${room.code}/settings`, { adminToken: room.adminToken, archivePlanId: v1.id, archived: true });
    assert.equal((await call(`rooms/${room.code}`))[1].plans.length, 1);
    assert.equal((await call(`rooms/${room.code}?includeArchived=1`, undefined, { 'X-Admin-Token': room.adminToken }))[1].plans.length, 2);

    // 解锁后提交 V3（链式 V1->V2->V3），验证盲评编号仍归属同一组「方案 01」，且同 attempt 改 parentId 返回 409
    await call(`rooms/${room.code}/settings`, { adminToken: room.adminToken, locked: false });
    const v3Attempt = crypto.randomUUID();
    const [s3, v3] = await call(`rooms/${room.code}/plans`, {
        version: RULESET, attempt: v3Attempt, team: '海绵一组', parentId: v2.id,
        reflection: '第三版继续优化预算', turns: [[act(19, 'green'), act(68, 'green'), act(77, 'green')], [], [], [], [], []]
    });
    assert.equal(s3, 201);
    assert.equal(v3.revision, 3);
    const [, blindV3] = await call(`rooms/${room.code}/plans/${v3.id}`);
    assert.equal(blindV3.team, '方案 01');
    const [conflict] = await call(`rooms/${room.code}/plans`, {
        version: RULESET, attempt: v3Attempt, team: '海绵一组', parentId: v1.id,
        reflection: '第三版继续优化预算', turns: [[act(19, 'green'), act(68, 'green'), act(77, 'green')], [], [], [], [], []]
    });
    assert.equal(conflict, 409);
});

test('深度 Review 回归：3D 坐标标尺四视角界内投影、散点同位避让与自动挑对比组', () => {
    for (let angle = 0; angle < 4; angle++) {
        const svg = coordinateRuler(angle);
        const coords = [...svg.matchAll(/x="([\d.-]+)" y="([\d.-]+)"/g)].map(([, x, y]) => [Number(x), Number(y)]);
        assert.equal(coords.length, 21);
        for (const [x, y] of coords) {
            assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 600, `视角 ${angle * 90}° 标尺越界: (${x},${y})`);
        }
    }
    const baseline = { population: 140, access: 50, risk: 60, jobs: 85, budget: 400, displaced: 0, nuisance: 0 };
    const sameSpot = [
        { id: 10, team: '甲组', revision: 1, parent_id: null, metrics: { ...baseline, population: 280, access: 90 } },
        { id: 11, team: '乙组', revision: 1, parent_id: null, metrics: { ...baseline, population: 280, access: 90 } },
        { id: 12, team: '丙组', revision: 1, parent_id: null, metrics: { ...baseline, population: 160, access: 40 } }
    ];
    const pair = pickContrastingPair(sameSpot, 'population', 'access');
    assert.ok(pair.includes(12) && (pair.includes(10) || pair.includes(11)));
    const svg = tradeoffChart({ scenario: 'station', version: RULESET, baseline, xKey: 'population', yKey: 'access', plans: sameSpot.slice(0, 2) });
    const labelYs = [...svg.matchAll(/class="chart-dot-label"/g)].length;
    assert.equal(labelYs, 2);
    const ys = [...svg.matchAll(/y="([\d.]+)" text-anchor="[^"]+" class="chart-dot-label"/g)].map(m => Number(m[1]));
    assert.notEqual(ys[0], ys[1], '同坐标两组的散点标签应自动纵向错开');
});

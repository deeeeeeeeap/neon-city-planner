// 河湾规划实习室前后端同源纯函数模拟器（兼容 estuary-1 / estuary-2 / estuary-3）
import { WIDTH as W, HEIGHT as H, TERMS, PROJECTS, ROAD_WORK, RULESET, LEGACY_RULESET, supportsRules, isV3, WALK, POLICY, LAND, SCENARIOS, TOOLS, scenarioSpec } from './catalog.mjs';

const shoreLegacy = [10, 10, 10, 11, 11, 10, 9, 9, 8];
const fixturesLegacy = {
    road: [27, 39, 31, 43, 49, 50, 51, 52, 53, 54, 55, 56, 63, 75], station: [48],
    home: [38, 40, 42, 44, 62, 65, 67], market: [64], service: [26], green: [74], works: [76]
};

// estuary-3 三套课题差异化底图：各自呈现鲜明的空间结构与核心规划矛盾
const boardsV3 = {
    station: {
        shore: [10, 10, 10, 11, 11, 10, 10, 9, 9],
        fixtures: {
            station: [48],
            // 主站街 + 南北支路 + 东北孤立待接旧路（I2、J2）
            road: [49, 50, 51, 52, 53, 54, 55, 56, 39, 27, 43, 31, 63, 75, 20, 21],
            home: [38, 40, 42, 44, 62, 64, 67, 74],
            market: [65], service: [26], works: [76], green: [86]
        }
    },
    sponge: {
        // 弯曲深凹河湾水岸线，形成大片滨水低洼住区
        shore: [9, 9, 8, 8, 9, 9, 8, 7, 7],
        fixtures: {
            station: [48],
            // 沿湾支路含东岸码头尽端路 I5（56），确保全图空地均可在一轮内接通
            road: [49, 50, 51, 52, 53, 54, 55, 56, 39, 27, 42, 30, 63, 75, 66, 78],
            // 4 处内陆住宅 + 5 处直面河湾的未受保护临水住宅
            home: [38, 40, 62, 65, 31, 43, 67, 79, 90],
            market: [64], service: [26], works: [74], green: [16]
        }
    },
    renewal: {
        // 老城紧凑格网混杂两处老工坊，东侧留有 1 格即通的工业支线
        shore: [10, 10, 10, 10, 10, 10, 10, 9, 9],
        fixtures: {
            station: [48],
            road: [49, 50, 51, 52, 53, 54, 38, 26, 27, 28, 29, 41, 62, 74, 75, 76, 65, 44, 56, 68, 80],
            home: [37, 39, 40, 15, 61, 63, 88, 17],
            // 两处紧贴住宅的现状老工坊（B3 邻 B4，E6 邻 D6）
            works: [25, 64],
            market: [86], service: [14], green: [73]
        }
    }
};

// 按课题与规则版本生成确定性初始底图，保证同班同题起点严格一致
function baseBoard(id, version) {
    if (isV3(version)) {
        const spec = boardsV3[id];
        const b = Array.from({ length: W * H }, (_, i) => i % W >= spec.shore[Math.floor(i / W)] ? 'water' : 'empty');
        for (const [type, sites] of Object.entries(spec.fixtures))
            for (const i of sites) b[i] = type;
        return b;
    }
    const b = Array.from({ length: W * H }, (_, i) => i % W >= shoreLegacy[Math.floor(i / W)] ? 'water' : 'empty');
    for (const [type, sites] of Object.entries(fixturesLegacy))
        for (const i of sites) b[i] = type;
    if (id === 'sponge') {
        b[69] = 'home';
        b[80] = 'home';
        b[68] = 'road';
        b[44] = 'green';
        b[56] = 'road';
    }
    if (id === 'renewal') {
        b[64] = 'home';
        b[76] = 'market';
        b[77] = 'works';
        b[66] = 'road';
    }
    return b;
}

const neighbors = Array.from({ length: W * H }, (_, i) => [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W].filter(n => n >= 0 && n < W * H));
const dist = (a, b) => Math.abs(a % W - b % W) + Math.abs(Math.floor(a / W) - Math.floor(b / W));
const isRoad = t => t === 'road' || t === 'station';
const sum = a => a.reduce((v, n) => v + n, 0);

// 空间分析：识别连通西湾交通站的有效路网、步行服务圈、滨水保护与工坊邻避影响
export function spatial(board) {
    const gateway = board.indexOf('station'), network = new Set([gateway]), queue = [gateway];
    for (let j = 0; j < queue.length; j++)
        for (const n of neighbors[queue[j]])
            if (isRoad(board[n]) && !network.has(n)) {
                network.add(n);
                queue.push(n);
            }
    const walk = new Map(), seeds = [];
    const parks = [], water = [];
    board.forEach((t, i) => {
        if (t === 'green') parks.push(i);
        if (t === 'water') water.push(i);
        if (t === 'service')
            for (const n of neighbors[i])
                if (network.has(n) && !walk.has(n)) {
                    walk.set(n, 0);
                    seeds.push(n);
                }
    });
    for (let j = 0; j < seeds.length; j++) {
        const i = seeds[j], d = walk.get(i);
        if (d >= WALK) continue;
        for (const n of neighbors[i])
            if (network.has(n) && !walk.has(n)) {
                walk.set(n, d + 1);
                seeds.push(n);
            }
    }
    const cells = board.map((t, i) => {
        const entries = isRoad(t) ? [i] : neighbors[i];
        const steps = Math.min(...entries.map(n => walk.get(n) ?? Infinity));
        return {
            connected: entries.some(n => network.has(n)),
            steps,
            served: steps <= WALK,
            coastal: t !== 'water' && water.some(n => dist(n, i) <= POLICY.coastDepth),
            protected: parks.some(n => dist(n, i) <= POLICY.gardenRadius),
            nuisance: neighbors[i].some(n => board[n] === 'works')
        };
    });
    return { network, cells };
}

// 评估单轮人口演进、经济收支、洪涝暴露及社会公平指标
function evaluate(id, version, board, pop, budget, round, grow, displaced = 0) {
    const { cells } = spatial(board);
    const v3 = isV3(version);
    const pressure = round >= POLICY.eventRound;
    const phase2 = v3 && round >= POLICY.secondEventRound;
    let jobs = 0, tax = 0, maintenance = 0, relief = 0, covered = 0, risk = 0, nuisance = 0;

    const people = board.map((t, i) => {
        const c = cells[i], cap = LAND[t].capacity;
        maintenance += LAND[t].upkeep ?? 0;
        if (c.connected) {
            jobs += LAND[t].jobs ?? 0;
            tax += LAND[t].tax ?? 0;
            if (t === 'works' && id === 'renewal' && pressure) {
                jobs += v3 ? POLICY.renewalOrderJobsV3 : POLICY.orderJobs;
                tax += v3 ? POLICY.renewalOrderTaxV3 : POLICY.orderTax;
            }
        }
        if (!cap) return 0;
        const exposed = c.coastal && !c.protected;
        const storm = exposed && pressure && id === 'sponge';
        const demandBonus = c.served && pressure && id === 'station' ? (v3 ? POLICY.stationDemandV3 : POLICY.demandBoost) : 0;
        const gapPenalty = !c.served && phase2 && id === 'station' ? POLICY.stationGapLossV3 : 0;
        const nuisancePenalty = c.nuisance ? (phase2 && id === 'renewal' ? POLICY.renewalNuisanceV3 : POLICY.nuisanceLoss) : 0;
        const rainLoss = storm ? (v3 ? POLICY.spongeRainLossV3 : POLICY.rainLoss) : 0;
        if (storm) relief += phase2 ? POLICY.spongeTyphoonCostV3 : (v3 ? POLICY.spongeStormCostV3 : POLICY.emergencyCost);

        const target = Math.max(POLICY.minimumResidents, Math.min(cap,
            Math.round(cap * (c.connected ? POLICY.connectedRate : POLICY.isolatedRate))
            + (c.served ? POLICY.serviceBonus : 0) - nuisancePenalty - rainLoss + demandBonus - gapPenalty));
        const p = grow ? pop[i] + Math.sign(target - pop[i]) * Math.min(POLICY.changePerRound, Math.abs(target - pop[i])) : pop[i];
        if (c.served) covered += p;
        if (exposed) risk += p;
        if (c.nuisance) nuisance += p;
        return p;
    });

    const population = sum(people);
    tax += Math.floor(population / POLICY.residentsPerTax);
    // estuary-3 第 2、4 轮结算后下发分期专项财政拨款，避免前期花光后期空转
    const grant = v3 && grow ? (POLICY.grantRounds[round] ?? 0) : 0;
    const net = tax + grant - maintenance - relief;
    const baseMetrics = {
        population,
        access: population ? Math.round(covered / population * 100) : 0,
        risk,
        jobs,
        budget: budget + (grow ? net : 0)
    };
    const metrics = v3 ? { ...baseMetrics, displaced, nuisance } : baseMetrics;
    const ledger = v3
        ? { tax, grant, maintenance, relief, net, covered, displaced, nuisance }
        : { tax, maintenance, relief, net, covered };
    return { people, metrics, ledger };
}

export function start(id, version = RULESET, rules = {}) {
    if (typeof id !== 'string' || !Object.hasOwn(SCENARIOS, id))
        throw Error('课题不存在');
    if (!supportsRules(version)) throw Error('不支持此课堂的规则版本。');
    const spec = scenarioSpec(id, version);
    const board = baseBoard(id, version), budget = spec.budget;
    const noEviction = Boolean(rules?.noEviction);
    const initial = evaluate(id, version, board, board.map(t => LAND[t].capacity ? 16 : 0), budget, 0, false, 0);
    return {
        id, version, rules: { noEviction }, round: 1, board, ...initial,
        displaced: 0, draft: [], work: { projects: 0, roads: 0 }, turns: [], history: [initial.metrics]
    };
}

// 优先最小化新增铺路格数，其次最短步行距离；已有孤立旧路可免费复用
export function accessRoute(board, at) {
    const { network } = spatial(board);
    const queue = [...network], price = new Map(queue.map(i => [i, 0])), parent = new Map();
    const entrances = new Set(neighbors[at]);
    while (queue.length) {
        queue.sort((a, b) => price.get(a) - price.get(b));
        const i = queue.shift();
        if (entrances.has(i)) {
            const route = [];
            for (let j = i; parent.has(j); j = parent.get(j))
                if (board[j] === 'empty') route.push(j);
            return route.reverse();
        }
        for (const n of neighbors[i]) {
            if (n === at || (board[n] !== 'empty' && board[n] !== 'road')) continue;
            // 简单路径长度必小于棋盘格数，因此新增一格路的权重永远高于路径长度微调
            const cost = price.get(i) + 1 + (board[n] === 'empty' ? board.length : 0);
            if (cost >= (price.get(n) ?? Infinity)) continue;
            price.set(n, cost); parent.set(n, i);
            if (!queue.includes(n)) queue.push(n);
        }
    }
    return null;
}

export function allowance(city) {
    if (city.version === LEGACY_RULESET) return { actions: PROJECTS - city.draft.length };
    return { projects: PROJECTS - city.work.projects, roads: ROAD_WORK - city.work.roads };
}

export const upgrade = (city, { at, type }) => city.version !== LEGACY_RULESET && type === 'midrise' && city.board[at] === 'home';
export const canLink = type => ['home', 'midrise', 'works', 'market', 'service', 'road'].includes(type);
export const tieIn = (city, { at, type }) => city.version !== LEGACY_RULESET && type === 'road' && canLink(city.board[at]);

// 计算某次落图行动的工程费、安置补偿费与额度占用
export function quote(city, action) {
    const { at, type, roads } = action;
    const roadOnly = type === 'road' || (type === 'clear' && city.board[at] === 'road');
    const connectOnly = tieIn(city, action);
    const base = connectOnly ? 0 : LAND[type].cost - (upgrade(city, action) ? LAND.home.cost : 0);
    const evicted = type === 'clear' && LAND[city.board[at]]?.capacity ? (city.people[at] || 0) : 0;
    const relocation = isV3(city.version) ? evicted * POLICY.relocationPerResident : 0;
    return {
        cost: base + relocation + (roads?.length ?? 0) * LAND.road.cost,
        relocation,
        evicted,
        projects: roadOnly ? 0 : 1,
        roads: (roadOnly && !connectOnly ? 1 : 0) + (roads?.length ?? 0)
    };
}

export function reason(city, action) {
    const { at, type, roads } = action;
    if (city.round > TERMS)
        return '推演已结束，请查看复盘。';
    if (!Number.isInteger(at) || at < 0 || at >= W * H || !TOOLS.includes(type))
        return '请选择图内地块和有效工具。';
    if (city.board[at] === 'water' || city.board[at] === 'station')
        return '水域与交通站为保留用地，请另选地块。';
    if (type === 'clear' && city.board[at] === 'empty')
        return '这里是空地，无需拆除。';
    if (type === 'clear' && city.rules?.noEviction && LAND[city.board[at]]?.capacity && (city.people[at] || 0) > 0)
        return '本课堂已开启「零拆迁红线」，不能拆除有人居住的住宅。可改用原址加密或另选空地。';
    const connectOnly = tieIn(city, action);
    if (connectOnly && !roads?.length) {
        if (spatial(city.board).cells[at].connected) return '这里已接通西站，无需重复铺路。';
        return '无法直接接入，请查看线路或另选空地分段修路。';
    }
    if (type !== 'clear' && city.board[at] !== 'empty' && !upgrade(city, action) && !connectOnly)
        return city.board[at] === 'home' && city.version !== LEGACY_RULESET ? '已有低层住宅。可选集合住宅原址加密，或另选空地。' : '地块已有用途，请选空地或先拆除。';
    if (roads !== undefined) {
        if (city.version === LEGACY_RULESET || !canLink(type) || !Array.isArray(roads) || !roads.length || roads.length > W * H)
            return '配套路段无效，请重新选择接路方案。';
        const expected = accessRoute(city.board, at);
        if (!expected || expected.length !== roads.length || expected.some((v, i) => v !== roads[i]))
            return '配套路段与当前底图不符，请重新选址。';
    }
    const remaining = allowance(city), q = quote(city, action);
    if (city.version === LEGACY_RULESET && remaining.actions === 0) return '旧版课堂每轮至多 3 项行动。可撤销或结算。';
    if (city.version !== LEGACY_RULESET && q.projects > remaining.projects) return '本轮项目名额已用完。可撤销或结算；如有道路额度也可继续修路。';
    if (city.version !== LEGACY_RULESET && q.roads > remaining.roads) return '本项需要 ' + q.roads + ' 格道路施工，本轮仅余 ' + remaining.roads + ' 格。可先分段铺路，再结算续建。';
    if (city.metrics.budget < q.cost)
        return '预算不足：需 ' + q.cost + ' 万' + (q.relocation ? '（含安置费 ' + q.relocation + ' 万）' : '') + '，现有 ' + city.metrics.budget + ' 万。可缩短线路、撤销或结算。';
    return '';
}

export function place(city, action) {
    const error = reason(city, action);
    if (error) throw Error(error);
    const { at, type, roads } = action, board = city.board.slice(), q = quote(city, action);
    for (const i of roads ?? []) board[i] = 'road';
    const connectOnly = tieIn(city, action), infill = upgrade(city, action);
    if (!connectOnly) board[at] = type === 'clear' ? 'empty' : type;
    const pop = city.people.slice();
    if (!infill && !connectOnly) pop[at] = 0;
    const displaced = (city.displaced || 0) + q.evicted;
    // 草拟阶段立即更新地图与费用，当轮事件仅在正式结算时兑现
    const effectiveRound = city.version === LEGACY_RULESET ? city.round : city.round - 1;
    return {
        ...city, board, displaced,
        ...evaluate(city.id, city.version, board, pop, city.metrics.budget - q.cost, effectiveRound, false, displaced),
        work: { projects: city.work.projects + q.projects, roads: city.work.roads + q.roads },
        draft: [...city.draft, { at, type, ...(roads ? { roads: [...roads] } : {}), ...(connectOnly ? { mode: 'connect' } : infill ? { mode: 'infill' } : {}) }]
    };
}

export function settle(city) {
    if (city.round > TERMS) throw Error('六轮已完成。');
    const result = evaluate(city.id, city.version, city.board, city.people, city.metrics.budget, city.round, true, city.displaced || 0);
    return {
        ...city, ...result, round: city.round + 1,
        turns: [...city.turns, city.draft], draft: [],
        work: { projects: 0, roads: 0 },
        history: [...city.history, result.metrics]
    };
}

export function replay(id, turns = [], draft = [], version = RULESET, rules = {}) {
    const max = version === LEGACY_RULESET ? PROJECTS : PROJECTS + ROAD_WORK;
    if (!Array.isArray(turns) || turns.length > TERMS || !Array.isArray(draft) || draft.length > max)
        throw Error('轮次记录无效。');
    let city = start(id, version, rules);
    const apply = actions => {
        if (!Array.isArray(actions) || actions.length > max)
            throw Error('每轮记录超过施工额度。');
        for (const a of actions) {
            if (!a || typeof a !== 'object')
                throw Error('行动记录无效。');
            city = place(city, a);
        }
    };
    for (const actions of turns) {
        apply(actions);
        city = settle(city);
    }
    apply(draft);
    return city;
}

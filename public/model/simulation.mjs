import { WIDTH as W, HEIGHT as H, TERMS, ACTIONS, WALK, POLICY, LAND, SCENARIOS, TOOLS } from './catalog.mjs';
const shore = [10, 10, 10, 11, 11, 10, 9, 9, 8];
const fixtures = {
    road: [27, 39, 31, 43, 49, 50, 51, 52, 53, 54, 55, 56, 63, 75], station: [48],
    home: [38, 40, 42, 44, 62, 65, 67], market: [64], service: [26], green: [74], works: [76]
};
// Each list describes the same geography for every group assigned to this brief.
function baseBoard(id) {
    const b = Array.from({ length: W * H }, (_, i) => i % W >= shore[Math.floor(i / W)] ? 'water' : 'empty');
    for (const [type, sites] of Object.entries(fixtures))
        for (const i of sites)
            b[i] = type;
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
        if (t === 'green')
            parks.push(i);
        if (t === 'water')
            water.push(i);
        if (t === 'service')
            for (const n of neighbors[i])
                if (network.has(n) && !walk.has(n)) {
                    walk.set(n, 0);
                    seeds.push(n);
                }
    });
    for (let j = 0; j < seeds.length; j++) {
        const i = seeds[j], d = walk.get(i);
        if (d >= WALK)
            continue;
        for (const n of neighbors[i])
            if (network.has(n) && !walk.has(n)) {
                walk.set(n, d + 1);
                seeds.push(n);
            }
    }
    const cells = board.map((t, i) => {
        const entries = isRoad(t) ? [i] : neighbors[i];
        const steps = Math.min(...entries.map(n => walk.get(n) ?? Infinity));
        return { connected: entries.some(n => network.has(n)), steps, served: steps <= WALK,
            coastal: t !== 'water' && water.some(n => dist(n, i) <= POLICY.coastDepth), protected: parks.some(n => dist(n, i) <= POLICY.gardenRadius),
            nuisance: neighbors[i].some(n => board[n] === 'works') };
    });
    return { network, cells };
}
function evaluate(id, board, pop, budget, round, grow) {
    const { cells } = spatial(board);
    const pressure = round >= POLICY.eventRound;
    let jobs = 0, tax = 0, maintenance = 0, relief = 0, covered = 0, risk = 0;
    const people = board.map((t, i) => {
        const c = cells[i], cap = LAND[t].capacity;
        maintenance += LAND[t].upkeep ?? 0;
        if (c.connected) {
            jobs += LAND[t].jobs ?? 0;
            tax += LAND[t].tax ?? 0;
            if (t === 'works' && id === 'renewal' && pressure) {
                jobs += POLICY.orderJobs;
                tax += POLICY.orderTax;
            }
        }
        if (!cap)
            return 0;
        const exposed = c.coastal && !c.protected;
        const storm = exposed && pressure && id === 'sponge';
        const bonus = c.served && pressure && id === 'station' ? POLICY.demandBoost : 0;
        if (storm)
            relief += POLICY.emergencyCost;
        const target = Math.max(POLICY.minimumResidents, Math.min(cap,
            Math.round(cap * (c.connected ? POLICY.connectedRate : POLICY.isolatedRate))
            + (c.served ? POLICY.serviceBonus : 0) - (c.nuisance ? POLICY.nuisanceLoss : 0)
            - (storm ? POLICY.rainLoss : 0) + bonus));
        const p = grow ? pop[i] + Math.sign(target - pop[i]) * Math.min(POLICY.changePerRound, Math.abs(target - pop[i])) : pop[i];
        if (c.served)
            covered += p;
        if (exposed)
            risk += p;
        return p;
    });
    const population = sum(people);
    tax += Math.floor(population / POLICY.residentsPerTax);
    const net = tax - maintenance - relief;
    return { people, metrics: { population, access: population ? Math.round(covered / population * 100) : 0, risk, jobs, budget: budget + (grow ? net : 0) }, ledger: { tax, maintenance, relief, net, covered } };
}
export function start(id) {
    if (typeof id !== 'string' || !Object.hasOwn(SCENARIOS, id))
        throw Error('课题不存在');
    const board = baseBoard(id), budget = SCENARIOS[id].budget;
    const initial = evaluate(id, board, board.map(t => LAND[t].capacity ? 16 : 0), budget, 0, false);
    return { id, round: 1, board, ...initial, draft: [], turns: [], history: [initial.metrics] };
}
export function reason(city, { at, type }) {
    if (city.round > TERMS)
        return '推演已结束，请查看复盘。';
    if (!Number.isInteger(at) || at < 0 || at >= W * H || !TOOLS.includes(type))
        return '请选择图内地块和有效工具。';
    if (city.draft.length >= ACTIONS)
        return '本轮 3 项行动已用完。可撤销或结算。';
    if (city.board[at] === 'water' || city.board[at] === 'station')
        return '水域与交通站为保留用地，请另选地块。';
    if (type === 'clear' && city.board[at] === 'empty')
        return '这里是空地，无需拆除。';
    if (type !== 'clear' && city.board[at] !== 'empty')
        return '地块已有用途，请选空地或先拆除。';
    if (city.metrics.budget < LAND[type].cost)
        return '预算不足。可撤销草案，或结算经营收支。';
    return '';
}
export function place(city, action) {
    const error = reason(city, action);
    if (error)
        throw Error(error);
    const { at, type } = action, board = city.board.slice();
    board[at] = type === 'clear' ? 'empty' : type;
    const pop = city.people.slice();
    pop[at] = 0;
    return { ...city, board, ...evaluate(city.id, board, pop, city.metrics.budget - LAND[type].cost, city.round, false), draft: [...city.draft, { at, type }] };
}
export function settle(city) {
    if (city.round > TERMS)
        throw Error('六轮已完成。');
    const result = evaluate(city.id, city.board, city.people, city.metrics.budget, city.round, true);
    return { ...city, ...result, round: city.round + 1, turns: [...city.turns, city.draft], draft: [], history: [...city.history, result.metrics] };
}
export function replay(id, turns = [], draft = []) {
    if (!Array.isArray(turns) || turns.length > TERMS || !Array.isArray(draft) || draft.length > ACTIONS)
        throw Error('轮次记录无效。');
    let city = start(id);
    const apply = (actions) => {
        if (!Array.isArray(actions) || actions.length > ACTIONS)
            throw Error('每轮至多 3 项行动。');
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

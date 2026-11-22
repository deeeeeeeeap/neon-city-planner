import { WIDTH as W, HEIGHT as H, TERMS, PROJECTS, ROAD_WORK, RULESET, LEGACY_RULESET, supportsRules, WALK, POLICY, LAND, SCENARIOS, TOOLS } from './catalog.mjs';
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
export function start(id, version = RULESET) {
    if (typeof id !== 'string' || !Object.hasOwn(SCENARIOS, id))
        throw Error('课题不存在');
    if (!supportsRules(version)) throw Error('不支持此课堂的规则版本。');
    const board = baseBoard(id), budget = SCENARIOS[id].budget;
    const initial = evaluate(id, board, board.map(t => LAND[t].capacity ? 16 : 0), budget, 0, false);
    return { id, version, round: 1, board, ...initial, draft: [], work: {projects:0,roads:0}, turns: [], history: [initial.metrics] };
}
// Minimize newly paved cells, then walking distance. Existing isolated roads can be reused for free.
export function accessRoute(board, at) {
    const {network}=spatial(board);
    const queue=[...network], price=new Map(queue.map(i=>[i,0])), parent=new Map();
    const entrances=new Set(neighbors[at]);
    while(queue.length){
        queue.sort((a,b)=>price.get(a)-price.get(b));
        const i=queue.shift();
        if(entrances.has(i)){
            const route=[];
            for(let j=i;parent.has(j);j=parent.get(j)) if(board[j]==='empty') route.push(j);
            return route.reverse();
        }
        for(const n of neighbors[i]){
            if(n===at || (board[n]!=='empty' && board[n]!=='road')) continue;
            // A simple path is shorter than the board size; a new tile always outweighs that tie-break.
            const cost=price.get(i)+1+(board[n]==='empty'?board.length:0);
            if(cost >= (price.get(n)??Infinity)) continue;
            price.set(n,cost); parent.set(n,i);
            if(!queue.includes(n)) queue.push(n);
        }
    }
    return null;
}
export function allowance(city) {
    if(city.version===LEGACY_RULESET) return {actions:PROJECTS-city.draft.length};
    return {projects:PROJECTS-city.work.projects,roads:ROAD_WORK-city.work.roads};
}
export const upgrade = (city,{at,type}) => city.version!==LEGACY_RULESET && type==='midrise' && city.board[at]==='home';
export const canLink = type => ['home','midrise','works','market','service','road'].includes(type);
export const tieIn = (city,{at,type}) => city.version===RULESET && type==='road' && canLink(city.board[at]);
export function quote(city, action) {
    const {at,type,roads}=action;
    const roadOnly=type==='road'||(type==='clear' && city.board[at]==='road');
    const connectOnly=tieIn(city,action);
    const base=connectOnly?0:LAND[type].cost-(upgrade(city,action)?LAND.home.cost:0);
    return {cost:base+(roads?.length??0)*LAND.road.cost,projects:roadOnly?0:1,roads:(roadOnly && !connectOnly?1:0)+(roads?.length??0)};
}
export function reason(city, action) {
    const {at,type,roads}=action;
    if (city.round > TERMS)
        return '推演已结束，请查看复盘。';
    if (!Number.isInteger(at) || at < 0 || at >= W * H || !TOOLS.includes(type))
        return '请选择图内地块和有效工具。';
    if (city.board[at] === 'water' || city.board[at] === 'station')
        return '水域与交通站为保留用地，请另选地块。';
    if (type === 'clear' && city.board[at] === 'empty')
        return '这里是空地，无需拆除。';
    const connectOnly=tieIn(city,action);
    if(connectOnly && !roads?.length) {
        if(spatial(city.board).cells[at].connected) return '这里已接通西站，无需重复铺路。';
        return '无法直接接入，请查看线路或另选空地分段修路。';
    }
    if (type !== 'clear' && city.board[at] !== 'empty' && !upgrade(city,action) && !connectOnly)
        return city.board[at]==='home' && city.version!==LEGACY_RULESET ? '已有低层住宅。可选集合住宅原址加密，或另选空地。' : '地块已有用途，请选空地或先拆除。';
    if(roads!==undefined){
        if(city.version===LEGACY_RULESET || !canLink(type) || !Array.isArray(roads) || !roads.length || roads.length>W*H)
            return '配套路段无效，请重新选择接路方案。';
        const expected=accessRoute(city.board,at);
        if(!expected || expected.length!==roads.length || expected.some((v,i)=>v!==roads[i]))
            return '配套路段与当前底图不符，请重新选址。';
    }
    const remaining=allowance(city), q=quote(city,action);
    if (city.version===LEGACY_RULESET && remaining.actions===0) return '旧版课堂每轮至多 3 项行动。可撤销或结算。';
    if(city.version!==LEGACY_RULESET && q.projects>remaining.projects) return '本轮项目名额已用完。可撤销或结算；如有道路额度也可继续修路。';
    if(city.version!==LEGACY_RULESET && q.roads>remaining.roads) return '本项需要 '+q.roads+' 格道路施工，本轮仅余 '+remaining.roads+' 格。可先分段铺路，再结算续建。';
    if (city.metrics.budget < q.cost)
        return '预算不足：需 '+q.cost+' 万，现有 '+city.metrics.budget+' 万。可缩短线路、撤销或结算。';
    return '';
}
export function place(city, action) {
    const error = reason(city, action);
    if (error)
        throw Error(error);
    const { at, type, roads } = action, board = city.board.slice(), q=quote(city,action);
    for(const i of roads??[]) board[i]='road';
    const connectOnly=tieIn(city,action), infill=upgrade(city,action);
    if(!connectOnly) board[at] = type === 'clear' ? 'empty' : type;
    const pop = city.people.slice();
    if(!infill && !connectOnly) pop[at] = 0;
    // Drafts change the map immediately. The next event only enters the public totals at settlement.
    const effectiveRound = city.version===LEGACY_RULESET ? city.round : city.round-1;
    return { ...city, board, ...evaluate(city.id, board, pop, city.metrics.budget - q.cost, effectiveRound, false),
        work:{projects:city.work.projects+q.projects,roads:city.work.roads+q.roads},
        draft: [...city.draft, { at, type, ...(roads?{roads:[...roads]}:{}), ...(connectOnly?{mode:'connect'}:infill?{mode:'infill'}:{}) }] };
}
export function settle(city) {
    if (city.round > TERMS)
        throw Error('六轮已完成。');
    const result = evaluate(city.id, city.board, city.people, city.metrics.budget, city.round, true);
    return { ...city, ...result, round: city.round + 1, turns: [...city.turns, city.draft], draft: [], work:{projects:0,roads:0}, history: [...city.history, result.metrics] };
}
export function replay(id, turns = [], draft = [], version = RULESET) {
    const max = version===LEGACY_RULESET ? PROJECTS : PROJECTS+ROAD_WORK;
    if (!Array.isArray(turns) || turns.length > TERMS || !Array.isArray(draft) || draft.length > max)
        throw Error('轮次记录无效。');
    let city = start(id,version);
    const apply = (actions) => {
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

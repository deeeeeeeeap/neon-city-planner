export const WIDTH = 12, HEIGHT = 9, TERMS = 6, PROJECTS = 3, ROAD_WORK = 4, WALK = 4;
export const LEGACY_RULESET = 'estuary-1', RULESET = 'estuary-2';
export const supportsRules = version => version === RULESET || version === LEGACY_RULESET;
export const POLICY = {
    eventRound: 3, gardenRadius: 2, coastDepth: 2, residentsPerTax: 5,
    connectedRate: 0.72, isolatedRate: 0.22, serviceBonus: 7, nuisanceLoss: 10,
    minimumResidents: 2, changePerRound: 8, demandBoost: 4,
    rainLoss: 12, emergencyCost: 14, orderJobs: 15, orderTax: 12,
};
export const LAND = {
    empty: { name: '待规划用地', mark: '空', color: '#e5e6cd' },
    water: { name: '河湾水域', mark: '水', color: '#82bbb7' },
    station: { name: '西湾交通站', mark: '站', color: '#364e47' },
    home: { name: '低层住宅', mark: '居', cost: 90, color: '#ce8569', capacity: 28, get hint() {return `容纳 ${this.capacity} 人。接入路网、步行可达社区中心，会吸引更多居民。`} },
    midrise: { name: '集合住宅', mark: '寓', cost: 160, color: '#b97853', capacity: 50, get hint() {return `容纳 ${this.capacity} 人。在已有道路和服务旁增加住房，也可能让更多居民暴露于水患。`} },
    market: { name: '街区商业', mark: '商', cost: 110, color: '#d0ab58', jobs: 30, tax: 32, get hint() {return `接路后提供 ${this.jobs} 个岗位，每轮带来 ${this.tax} 万税收。`} },
    works: { name: '生产工坊', mark: '工', cost: 140, color: '#8d95ab', jobs: 55, tax: 48, get hint() {return `接路后提供 ${this.jobs} 个岗位、${this.tax} 万税收。紧邻住宅会降低入住意愿。`} },
    service: { name: '社区中心', mark: '服', cost: 135, color: '#739db2', upkeep: 12, get hint() {return `沿连通道路最多走 ${WALK} 段的住宅可获服务；每轮维护 ${this.upkeep} 万。`} },
    green: { name: '雨水花园', mark: '绿', cost: 65, color: '#73916c', upkeep: 5, get hint() {return `保护 ${POLICY.gardenRadius} 格曼哈顿距离内的住宅免于本模型的洪涝暴露；每轮维护 ${this.upkeep} 万。`} },
    road: { name: '支路', mark: '路', cost: 35, color: '#b9b6a9', upkeep: 1, hint: '四向连到西湾交通站才计入有效路网。路边建筑以相邻道路作为入口。' },
    clear: { name: '拆除', mark: '拆', cost: 30, color: '#a16d5e', hint: '移走建筑或支路；居民随住宅迁出。本轮未结算前可撤销。' }
};
export const TOOLS = ['home', 'midrise', 'market', 'works', 'service', 'green', 'road', 'clear'];
export const METRICS = {
    budget: { name: '可用预算', unit: '万' }, population: { name: '居住人口', unit: '人' },
    access: { name: '服务覆盖', unit: '%' }, jobs: { name: '本地岗位', unit: '个' }, risk: { name: '洪涝暴露', unit: '人' }
};
export const SCENARIOS = {
    station: { no: '01', name: '河湾站前更新', topic: '站城一体', english: 'STATION QUARTER', budget: 700,
        brief: '沿旧站街补足住房与社区服务，让更多人住在步行可达的街区。',
        question: '同样的建设预算，向外铺路和沿站加密，哪一种让更多人享受到服务？',
        event: '通勤客流增长', eventText: `第 ${POLICY.eventRound} 轮起，步行可达社区中心的住宅，其目标入住人数增加 ${POLICY.demandBoost} 人（不超过容量）。`,
        goals: [['population', 320, 'min'], ['access', 80, 'min'], ['budget', 400, 'min']] },
    sponge: { no: '02', name: '东岸海绵街区', topic: '韧性水岸', english: 'SPONGE WATERFRONT', budget: 580,
        brief: '为临水住区布置雨水花园，在暴雨到来前兼顾安居与安全。',
        question: '一块滨水空地该建房还是蓄水？降低暴露的代价由哪些街区承担？',
        event: '连续强降雨', eventText: `第 ${POLICY.eventRound} 轮起，未受保护的临水住宅目标入住人数减少 ${POLICY.rainLoss} 人，每处每轮产生 ${POLICY.emergencyCost} 万应急支出。`,
        goals: [['risk', 8, 'max'], ['population', 245, 'min'], ['budget', 225, 'min']] },
    renewal: { no: '03', name: '西湾老城织补', topic: '职住平衡', english: 'PRODUCTIVE NEIGHBOURHOOD', budget: 590,
        brief: '为老城找回岗位与日常服务，同时处理生产工坊对邻里的影响。',
        question: '工坊放在哪里能保住就业，又不让相邻住户承担全部代价？',
        event: '产业订单回流', eventText: `第 ${POLICY.eventRound} 轮起，每座接路工坊新增 ${POLICY.orderJobs} 个岗位与 ${POLICY.orderTax} 万税收，邻避影响仍然存在。`,
        goals: [['jobs', 185, 'min'], ['population', 245, 'min'], ['access', 75, 'min']] }
};
export function coordinate(i) { return String.fromCharCode(65 + i % WIDTH) + (Math.floor(i / WIDTH) + 1); }
export function goalMet(metrics, [key, value, direction]) { return direction === 'min' ? metrics[key] >= value : metrics[key] <= value; }
export function goalText([key, value, direction]) { return METRICS[key].name + ' ' + (direction === 'min' ? '≥' : '≤') + ' ' + value + METRICS[key].unit; }

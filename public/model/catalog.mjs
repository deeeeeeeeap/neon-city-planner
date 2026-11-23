// 河湾规划实习室核心规则、地块目录与教学课题配置
export const WIDTH = 12, HEIGHT = 9, TERMS = 6, PROJECTS = 3, ROAD_WORK = 4, WALK = 4;
export const LEGACY_RULESET = 'estuary-1', V2_RULESET = 'estuary-2', RULESET = 'estuary-3';
export const supportsRules = version => version === RULESET || version === V2_RULESET || version === LEGACY_RULESET;
export const isV3 = version => version === RULESET;

export const POLICY = {
    eventRound: 3, secondEventRound: 5, gardenRadius: 2, coastDepth: 2, residentsPerTax: 5,
    connectedRate: 0.72, isolatedRate: 0.22, serviceBonus: 7, nuisanceLoss: 10,
    minimumResidents: 2, changePerRound: 8, demandBoost: 4,
    rainLoss: 12, emergencyCost: 14, orderJobs: 15, orderTax: 12,
    // estuary-3 教学进阶参数：安置成本、分期拨款与二阶段事件演化
    relocationPerResident: 2,
    grantRounds: { 2: 110, 4: 90 },
    stationDemandV3: 5, stationGapLossV3: 3,
    spongeRainLossV3: 10, spongeStormCostV3: 14, spongeTyphoonCostV3: 22,
    renewalOrderJobsV3: 15, renewalOrderTaxV3: 12, renewalNuisanceV3: 14
};

export const LAND = {
    empty: { name: '待规划用地', mark: '空', color: '#e5e6cd' },
    water: { name: '河湾水域', mark: '水', color: '#82bbb7' },
    station: { name: '西湾交通站', mark: '站', color: '#364e47' },
    home: { name: '低层住宅', mark: '居', cost: 90, color: '#ce8569', capacity: 28, get hint() { return `容纳 ${this.capacity} 人。接入路网、步行可达社区中心，会吸引更多居民。`; } },
    midrise: { name: '集合住宅', mark: '寓', cost: 160, color: '#b97853', capacity: 50, get hint() { return `容纳 ${this.capacity} 人。在已有道路和服务旁增加住房，也可能让更多居民暴露于水患。`; } },
    market: { name: '街区商业', mark: '商', cost: 110, color: '#d0ab58', jobs: 30, tax: 32, get hint() { return `接路后提供 ${this.jobs} 个岗位，每轮带来 ${this.tax} 万税收。`; } },
    works: { name: '生产工坊', mark: '工', cost: 140, color: '#8d95ab', jobs: 55, tax: 48, get hint() { return `接路后提供 ${this.jobs} 个岗位、${this.tax} 万税收。紧邻住宅会降低入住意愿并计入邻避受扰。`; } },
    service: { name: '社区中心', mark: '服', cost: 135, color: '#739db2', upkeep: 12, get hint() { return `沿连通道路最多走 ${WALK} 段的住宅可获服务；每轮维护 ${this.upkeep} 万。`; } },
    green: { name: '雨水花园', mark: '绿', cost: 65, color: '#73916c', upkeep: 5, get hint() { return `保护 ${POLICY.gardenRadius} 格曼哈顿距离内的住宅免于本模型的洪涝暴露；每轮维护 ${this.upkeep} 万。`; } },
    road: { name: '支路', mark: '路', cost: 35, color: '#b9b6a9', upkeep: 1, hint: '四向连到西湾交通站才计入有效路网。路边建筑以相邻道路作为入口。' },
    clear: { name: '拆除', mark: '拆', cost: 30, color: '#a16d5e', hint: '移走建筑或支路；拆除有人居住的住宅会迁出原住民并计入安置成本。本轮未结算前可撤销。' }
};

export const TOOLS = ['home', 'midrise', 'market', 'works', 'service', 'green', 'road', 'clear'];

// 核心五项城市指标
export const METRICS = {
    budget: { name: '可用预算', unit: '万' }, population: { name: '居住人口', unit: '人' },
    access: { name: '服务覆盖', unit: '%' }, jobs: { name: '本地岗位', unit: '个' }, risk: { name: '洪涝暴露', unit: '人' }
};

// 社会公平与环境代价追踪指标（estuary-3 纳入验收与展板对比）
export const EQUITY_METRICS = {
    displaced: { name: '迁出原住民', unit: '人' },
    nuisance: { name: '邻避受扰', unit: '人' }
};

export const ALL_METRICS = { ...METRICS, ...EQUITY_METRICS };

// 课堂教学配置默认值与合法选项
export const DEFAULT_CONFIG = { forecast: 'spatial', revealEvent: 'upfront', noEviction: false, prompt: '' };
export const FORECAST_MODES = {
    spatial: '空间诊断（防剧透）',
    round: '仅看本轮末变化',
    full: '完整六轮推演'
};
export const EVENT_MODES = {
    upfront: '开局完整公开事件',
    hint: '仅预警方向（隐藏数值）',
    surprise: '第 3 轮现场公布（韧性挑战）'
};

export function normalizeConfig(raw, version = RULESET) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const fallbackForecast = isV3(version) ? 'spatial' : 'full';
    const forecast = Object.hasOwn(FORECAST_MODES, src.forecast) ? src.forecast : fallbackForecast;
    const revealEvent = Object.hasOwn(EVENT_MODES, src.revealEvent) ? src.revealEvent : 'upfront';
    const noEviction = Boolean(src.noEviction);
    const prompt = typeof src.prompt === 'string' ? src.prompt.trim().slice(0, 160) : '';
    return { forecast, revealEvent, noEviction, prompt };
}

export const SCENARIOS = {
    station: {
        no: '01', name: '河湾站前更新', topic: '站城一体', english: 'STATION QUARTER', budget: 700,
        brief: '沿旧站街补足住房与社区服务，让更多人住在步行可达的街区。',
        question: '同样的建设预算，向外铺路和沿站加密，哪一种让更多人享受到服务？',
        event: '通勤客流增长',
        eventText: `第 ${POLICY.eventRound} 轮起，步行可达社区中心的住宅，其目标入住人数增加 ${POLICY.demandBoost} 人（不超过容量）。`,
        eventHint: '第 3 轮起通勤需求向交通站与社区服务圈集聚；第 5 轮起服务圈外街区吸引力下降。',
        goals: [['population', 320, 'min'], ['access', 80, 'min'], ['budget', 400, 'min']],
        axes: ['population', 'access'],
        v3: {
            budget: 480,
            eventText: `第 ${POLICY.eventRound} 轮起，步行可达社区中心的住宅目标入住增加 ${POLICY.stationDemandV3} 人（不超过容量）。`,
            phase2Event: '服务圈外引力分化',
            phase2Text: `第 ${POLICY.secondEventRound} 轮起，仍在社区服务圈外的住宅目标入住减少 ${POLICY.stationGapLossV3} 人，检验是否做到“服务先行”。`,
            goals: [['population', 310, 'min'], ['access', 82, 'min'], ['budget', 320, 'min']]
        }
    },
    sponge: {
        no: '02', name: '东岸海绵街区', topic: '韧性水岸', english: 'SPONGE WATERFRONT', budget: 580,
        brief: '在弯曲河湾水岸布置雨水花园，在强降雨与高潮位到来前兼顾原住民留居与防洪安全。',
        question: '一块滨水空地该建房还是蓄水？如果靠拆迁清零风险，代价究竟落在了谁身上？',
        event: '连续强降雨',
        eventText: `第 ${POLICY.eventRound} 轮起，未受保护的临水住宅目标入住人数减少 ${POLICY.rainLoss} 人，每处每轮产生 ${POLICY.emergencyCost} 万应急支出。`,
        eventHint: '第 3 轮起将出现持续强降雨考验临水住区；第 5 轮起汛期潮位可能进一步抬升。',
        goals: [['risk', 8, 'max'], ['population', 245, 'min'], ['budget', 225, 'min']],
        axes: ['population', 'risk'],
        v3: {
            budget: 430,
            eventText: `第 ${POLICY.eventRound} 轮起，未受保护的临水住宅目标入住减少 ${POLICY.spongeRainLossV3} 人，每处每轮产生 ${POLICY.spongeStormCostV3} 万应急支出。`,
            phase2Event: '极端高潮位叠加',
            phase2Text: `第 ${POLICY.secondEventRound} 轮起，未受保护临水住宅的每轮应急支出上升至 ${POLICY.spongeTyphoonCostV3} 万，海绵防线缺口代价放大。`,
            goals: [['risk', 8, 'max'], ['population', 240, 'min'], ['displaced', 16, 'max']]
        }
    },
    renewal: {
        no: '03', name: '西湾老城织补', topic: '职住平衡', english: 'PRODUCTIVE NEIGHBOURHOOD', budget: 590,
        brief: '为混杂老城找回岗位与日常服务，同时化解现状工坊对相邻住户的邻避冲突。',
        question: '工坊放在哪里既能保住就业与税收，又不让相邻老城住户承担全部环境代价？',
        event: '产业订单回流',
        eventText: `第 ${POLICY.eventRound} 轮起，每座接路工坊新增 ${POLICY.orderJobs} 个岗位与 ${POLICY.orderTax} 万税收，邻避影响仍然存在。`,
        eventHint: '第 3 轮起产业订单回流推高工坊产出；第 5 轮起环保与居住品质诉求将进一步强化。',
        goals: [['jobs', 185, 'min'], ['population', 245, 'min'], ['access', 75, 'min']],
        axes: ['jobs', 'nuisance'],
        v3: {
            budget: 440,
            eventText: `第 ${POLICY.eventRound} 轮起，每座接路工坊新增 ${POLICY.renewalOrderJobsV3} 个岗位与 ${POLICY.renewalOrderTaxV3} 万税收，邻避影响仍然存在。`,
            phase2Event: '环保督察与居住品质升级',
            phase2Text: `第 ${POLICY.secondEventRound} 轮起，紧邻生产工坊的住宅入住意愿扣减由 ${POLICY.nuisanceLoss} 人加重至 ${POLICY.renewalNuisanceV3} 人。`,
            goals: [['jobs', 190, 'min'], ['population', 240, 'min'], ['nuisance', 24, 'max']]
        }
    }
};

// 按规则版本获取对应课题的预算、目标与事件文案，确保旧版课堂回放不变形
export function scenarioSpec(id, version = RULESET) {
    const base = SCENARIOS[id];
    if (!base) throw Error('课题不存在');
    if (!isV3(version)) return base;
    return { ...base, ...base.v3 };
}

export function coordinate(i) { return String.fromCharCode(65 + i % WIDTH) + (Math.floor(i / WIDTH) + 1); }
export function goalMet(metrics, [key, value, direction]) { return direction === 'min' ? (metrics[key] ?? 0) >= value : (metrics[key] ?? 0) <= value; }
export function goalText([key, value, direction]) { return ALL_METRICS[key].name + ' ' + (direction === 'min' ? '≥' : '≤') + ' ' + value + ALL_METRICS[key].unit; }

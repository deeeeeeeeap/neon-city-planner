// 街区听证会：基于真实模拟状态自动生成带地块坐标与人群数量的社区反馈
import { LAND, POLICY, WALK, isV3, coordinate } from '../model/catalog.mjs';
import { spatial } from '../model/simulation.mjs';

export function collectHearings(beforeCity, afterCity, actions = []) {
    const items = [];
    const beforeGeo = spatial(beforeCity.board).cells;
    const afterGeo = spatial(afterCity.board).cells;
    const roundSettled = beforeCity.round;
    const v3 = isV3(afterCity.version);

    // 1. 拆迁与原住民安置反馈
    const demolishedHomes = [];
    let roundEvicted = 0;
    for (const a of actions) {
        if (a.type === 'clear' && LAND[beforeCity.board[a.at]]?.capacity && (beforeCity.people[a.at] || 0) > 0) {
            demolishedHomes.push(coordinate(a.at));
            roundEvicted += beforeCity.people[a.at];
        }
    }
    if (roundEvicted > 0) {
        const feeText = v3 ? `，本轮支付安置补偿 ${roundEvicted * POLICY.relocationPerResident} 万` : '';
        items.push({
            tone: 'warn',
            speaker: '被拆迁住户代表',
            title: `${demolishedHomes.join('、')} 拆除导致 ${roundEvicted} 位原住民迁出`,
            detail: `住宅拆除后原住人口立即离开模型街区${feeText}。注意核查：服务覆盖率或洪涝暴露的下降，是否来自把居民迁走？`
        });
    }

    // 2. 生产工坊邻避冲突反馈
    const nuisanceHomes = [];
    let nuisancePeople = 0;
    afterCity.board.forEach((t, i) => {
        if (LAND[t].capacity && afterGeo[i].nuisance && afterCity.people[i] > 0) {
            nuisanceHomes.push(coordinate(i));
            nuisancePeople += afterCity.people[i];
        }
    });
    if (nuisancePeople > 0) {
        const escalated = v3 && afterCity.id === 'renewal' && roundSettled >= POLICY.secondEventRound;
        items.push({
            tone: 'warn',
            speaker: '相邻住宅居民',
            title: `${nuisanceHomes.slice(0, 4).join('、')}${nuisanceHomes.length > 4 ? ' 等' : ''} 共 ${nuisancePeople} 人紧邻生产工坊`,
            detail: escalated
                ? '环保与居住品质诉求已升级，工坊紧邻住宅的入住意愿扣减加重，建议评估外迁工坊或用绿地/道路隔离。'
                : '工坊带来岗位与税收的同时，紧邻住宅入住意愿下降；这些邻里正在替全街区承担环境代价。'
        });
    }

    // 3. 滨水洪涝保护与暴雨应急反馈
    const exposedHomes = [];
    let exposedPeople = 0;
    const newlyProtected = [];
    afterCity.board.forEach((t, i) => {
        if (!LAND[t].capacity) return;
        const wasExposed = beforeGeo[i].coastal && !beforeGeo[i].protected;
        const nowExposed = afterGeo[i].coastal && !afterGeo[i].protected;
        if (wasExposed && !nowExposed && afterCity.people[i] > 0) newlyProtected.push(coordinate(i));
        if (nowExposed && afterCity.people[i] > 0) {
            exposedHomes.push(coordinate(i));
            exposedPeople += afterCity.people[i];
        }
    });
    if (newlyProtected.length > 0) {
        items.push({
            tone: 'good',
            speaker: '滨水社区委员会',
            title: `${newlyProtected.join('、')} 纳入雨水花园保护范围`,
            detail: '新增的海绵绿地替临水住户挡住了强降雨风险，避免暴雨期的人口流失与应急财政支出。'
        });
    }
    if (afterCity.ledger.relief > 0 && exposedHomes.length > 0) {
        items.push({
            tone: 'warn',
            speaker: '防汛应急办',
            title: `${exposedHomes.slice(0, 4).join('、')}${exposedHomes.length > 4 ? ' 等' : ''} 发生涝情，产生 ${afterCity.ledger.relief} 万应急支出`,
            detail: `仍有 ${exposedPeople} 位居民住在临水且无雨水花园保护的住宅内；如果不补海绵设施，后续每轮都会继续消耗预算。`
        });
    }

    // 4. 孤立断头设施提醒（建了商铺/工坊/社区中心却没连通西站）
    const stranded = [];
    afterCity.board.forEach((t, i) => {
        if (['market', 'works', 'service'].includes(t) && !afterGeo[i].connected) stranded.push(`${coordinate(i)} ${LAND[t].name}`);
    });
    if (stranded.length > 0) {
        items.push({
            tone: 'warn',
            speaker: '片区商户与运营方',
            title: `${stranded.slice(0, 3).join('、')}${stranded.length > 3 ? ' 等' : ''} 尚未连通西湾交通站`,
            detail: '未接通有效路网的商铺和工坊岗位与营业税均为零，社区中心也无法向外送达步行服务，可用支路工具点选设施补接。'
        });
    }

    // 5. 社区服务覆盖扩大喜讯
    const newlyServed = [];
    let servedResidents = 0;
    afterCity.board.forEach((t, i) => {
        if (LAND[t].capacity && !beforeGeo[i].served && afterGeo[i].served && afterCity.people[i] > 0) {
            newlyServed.push(coordinate(i));
            servedResidents += afterCity.people[i];
        }
    });
    if (newlyServed.length > 0) {
        items.push({
            tone: 'good',
            speaker: '新覆盖街区居民',
            title: `${newlyServed.slice(0, 4).join('、')}${newlyServed.length > 4 ? ' 等' : ''} 新增步行可达社区服务`,
            detail: `共 ${servedResidents} 位居民纳入步行 ${WALK} 段服务圈，片区宜居度与后续入住吸引力同步提升。`
        });
    }

    // 6. 分期财政拨款公告（estuary-3 第 2、4 轮结算到账）
    if (afterCity.ledger.grant > 0) {
        items.push({
            tone: 'info',
            speaker: '片区财政专班',
            title: `分期更新专项拨款 +${afterCity.ledger.grant} 万已到账`,
            detail: `本笔资金用于支撑第 ${roundSettled + 1}–${roundSettled + 2} 轮中期调整与韧性应对，请结合最新外部情景统筹使用。`
        });
    }

    // 若本轮风平浪静且无新增变化，提示观察自然入住与对照线
    if (!items.length) {
        items.push({
            tone: 'info',
            speaker: '片区规划记录员',
            title: '本轮未出现新的社区冲突或设施断路',
            detail: '请对照“服务覆盖”与“预算净收入”，思考是否需要为后续阶段预留建设资金或补齐服务盲区。'
        });
    }
    return items.slice(0, 4);
}

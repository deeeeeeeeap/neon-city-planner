// 教学手册页面：公开 estuary-3 模型机制、公平与代价说明、课堂评图流程与热身微实验入口
import { LAND, TOOLS, WALK, POLICY, PROJECTS, ROAD_WORK, LEGACY_RULESET, isV3, scenarioSpec } from '../model/catalog.mjs';
import { icon } from './common.mjs';

export function guide(id, version) {
    const sc = scenarioSpec(id, version), v3 = isV3(version);
    return `<section class="page-title"><div><div class="eyebrow">FIELD MANUAL <i></i> 教学手册</div><h1>把一轮推演变成一个规划论证</h1><p>适用于规划原理、住区设计与城市设计入门。建议两至四人一组，在“读图 → 写假设 → 试做验证 → 并排评图 → 迭代二稿”中训练空间取舍能力。</p></div><button class="primary" data-do="warmup">${icon('bulb')} 进入 5 分钟热身微实验</button></section>
 <div class="guide-flow">${[
        ['01', '五图层读场地', '切换用地、步行、洪涝、入住与邻避五个图层，找出服务盲区、未保护滨水住户、闲置住宅与邻避冲突点。'],
        ['02', '先写假设再落图', '在防剧透诊断模式下，由“制图者”提案、“质疑者”追问谁受益、谁受损；结算前先记假设，结算时直接对照实测与听证会。'],
        ['03', '分期滚动调整', v3 ? '前期资金有限，第 2、4 轮结算后下发分期拨款，第 3、5 轮触发两阶段情景演化，需动态平衡建设与留余。' : '点地块、选工具、读预判再落图；本轮内可随时撤销，结算前核对税收、维护与应急账单。'],
        ['04', '评图与二稿迭代', '教师通过内置权衡散点图与双组并排回放组织辩论，可开启盲评防锚定；讲评后学生保留初稿 V1 并迭代提交 V2。']
    ].map(([n, t, d]) => `<section class="paper brief"><div class="eyebrow">STEP / ${n}</div><h2>${t}</h2><p>${d}</p></section>`).join('')}</div>
 <section class="paper report-block"><div class="eyebrow">MODEL NOTES · ${version}</div><h2>这座小城怎样运转</h2><div class="guide-copy">
 <p><b>一张底图，六轮分期决策。</b>${version === LEGACY_RULESET ? '该旧版课堂每轮最多三项行动。' : '每轮可做 ' + PROJECTS + ' 个用地项目，并另有 ' + ROAD_WORK + ' 格道路施工额度。修路和拆路各算一格，项目与道路额度不互换、不结转。配套接路优先复用既有旧路（含孤立断头旧路），按实际新增格数收费，可整笔撤销。低层住宅可用集合住宅补差价原址加密并保留现住人口。'}${v3 ? `在 ${version} 中，第 2 轮末与第 4 轮末分别到账 +${POLICY.grantRounds[2]} 万与 +${POLICY.grantRounds[4]} 万分期拨款，第 3 轮与第 5 轮出现两阶段情景演进。` : `每个课题的第 ${POLICY.eventRound} 轮事件持续到期末。`}</p>
 <p><b>接上路，才算接上城市。</b>道路须四向连通西湾交通站；建筑须与有效路网共边。自社区中心入口沿有效路网步行不超过 ${WALK} 段可达的住宅计入服务覆盖；覆盖率按实际居住人口加权。</p>
 <p><b>拆除不是“免费清零”。</b>${v3 ? `拆除有人居住的住宅不仅使原住人口立即迁出，还会计入累计「迁出原住民」并收取每位 ${POLICY.relocationPerResident} 万的安置补偿费；教师建课时还可开启「零拆迁红线」。工坊四邻住宅实住人口同步计入「邻避受扰」。` : '拆除已有住宅会使现住居民立即迁出。'}住房目标入住以容量的 ${Math.round(POLICY.connectedRate * 100)}%（接路）或 ${Math.round(POLICY.isolatedRate * 100)}%（未接路）为基准，服务 +${POLICY.serviceBonus} 人，邻接工坊 −${POLICY.nuisanceLoss} 人（老城第 5 轮加重至 −${POLICY.renewalNuisanceV3} 人），每轮最多向目标移动 ${POLICY.changePerRound} 人。</p>
 <p><b>财政与水岸风险可逐项追踪。</b>每 ${POLICY.residentsPerTax} 位居民每轮贡献 1 万税收（向下取整），商业与工坊另有税收与岗位；支路维护 ${LAND.road.upkeep} 万、社区中心 ${LAND.service.upkeep} 万、雨水花园 ${LAND.green.upkeep} 万。距水域 ${POLICY.coastDepth} 格内且距雨水花园超过 ${POLICY.gardenRadius} 格的住宅计入洪涝暴露。</p>
 <p><b>警惕模型的边界。</b>格距不是真实步行时间，固定半径不是水文高程模型，安置费也远不能概括真实社区网络断裂。请在期末四步论证中专门讨论这些现实盲区。</p></div></section>
 <details class="paper brief"><summary>用地费用与具体作用</summary><dl class="ledger">${TOOLS.map(k => `<div><dt>${LAND[k].name} · ${LAND[k].cost} 万</dt><dd>${LAND[k].hint}</dd></div>`).join('')}</dl></details>
 <section class="paper brief"><div class="eyebrow">SEMINAR</div><h2>本题讨论</h2><p>${sc.question}</p><button class="primary" data-do="studio">回到规划沙盘 ${icon('arrow')}</button></section>`;
}

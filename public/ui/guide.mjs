import { SCENARIOS, LAND, TOOLS, WALK, POLICY, PROJECTS, ROAD_WORK, LEGACY_RULESET } from '../model/catalog.mjs';
import { icon } from './common.mjs';
export function guide(id,version) {
    return `<section class="page-title"><div><div class="eyebrow">FIELD MANUAL <i></i> 教学手册</div><h1>把一轮推演变成一个论证</h1><p>适用于规划原理、住区设计与城市设计入门。建议两至四人一组，共用一份底图。</p></div></section>
 <div class="guide-flow">${[['01', '读场地', '观察基线人口、岗位与预算，切换步行和洪涝图层，找出一个服务盲区或风险地块。'], ['02', '写下预测', '一人提案，一人质疑：谁会受益？用相同一轮的“不新增此项”当对照。'], ['03', '试做与修正', '点地块、选工具、读预判，再落图。本轮内可撤销；结算前查看税收、维护和应急账单。'], ['04', '带证据讲评', '展示一轮关键调整。教师任选两个组的方案回放：同样的目标，哪种代价更可接受？']].map(([n, t, d]) => `<section class="paper brief"><div class="eyebrow">STEP / ${n}</div><h2>${t}</h2><p>${d}</p></section>`).join('')}</div>
 <section class="paper report-block"><div class="eyebrow">MODEL NOTES</div><h2>这座小城怎样运转</h2><div class="guide-copy">
 <p><b>一张底图，六轮决策。</b>${version===LEGACY_RULESET?'该旧版课堂每轮最多三项行动。':'每轮可做 '+PROJECTS+' 个用地项目，并另有 '+ROAD_WORK+' 格道路施工额度。修路和拆路各算一格，项目与道路额度不互换、不结转，也不必用完。配套接路会优先利用现有道路，按实际新增格数收费，可整笔撤销。低层住宅可用集合住宅工具补差价原址加密，保留现住人口。'}建造费用立即扣除；人口、税收、维护和事件影响在结算生效。每个课题的第 ${POLICY.eventRound} 轮事件持续到期末。</p>
 <p><b>接上路，才算接上城市。</b>路须四向连通西湾交通站；建筑须与该路网共边。自社区中心入口，沿有效道路走不超过 ${WALK} 段能到达住宅入口，才能计入服务覆盖。覆盖率按实际居住人口加权。</p>
 <p><b>住房供给不等于马上住满。</b>目标入住以容量的 ${Math.round(POLICY.connectedRate*100)}%（接路）或 ${Math.round(POLICY.isolatedRate*100)}%（未接路）四舍五入为起点；服务 +${POLICY.serviceBonus} 人，邻接工坊 −${POLICY.nuisanceLoss} 人，再叠加事件，限制到 ${POLICY.minimumResidents} 人至容量。每轮最多向目标移动 ${POLICY.changePerRound} 人；拆除立即迁出。</p>
 <p><b>支出和风险可以追踪。</b>每 ${POLICY.residentsPerTax} 名居民每轮贡献 1 万税收（向下取整），商业、工坊另有税收与岗位。支路维护 ${LAND.road.upkeep} 万、中心 ${LAND.service.upkeep} 万、花园 ${LAND.green.upkeep} 万。离水域 ${POLICY.coastDepth} 格内且离花园超过 ${POLICY.gardenRadius} 格的住宅，其居民计入洪涝暴露；均用四向格距。</p>
 <p><b>不要把模型当成规范。</b>格距不是现实步行分钟，雨水花园的固定保护半径不是水文预测。模型不追踪房租、迁出居民去向、地形高程或收入分组；请讨论这些缺项会如何改变结论。</p></div></section>
 <details class="paper brief"><summary>用地费用与具体作用</summary><dl class="ledger">${TOOLS.map(k => `<div><dt>${LAND[k].name} · ${LAND[k].cost} 万</dt><dd>${LAND[k].hint}</dd></div>`).join('')}</dl></details>
 <section class="paper brief"><div class="eyebrow">SEMINAR</div><h2>本题讨论</h2><p>${SCENARIOS[id].question}</p><button class="primary" data-do="studio">回到规划沙盘 ${icon('arrow')}</button></section>`;
}

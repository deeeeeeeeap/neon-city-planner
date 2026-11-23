// 5 分钟课堂热身微实验：实时调用模拟器对比 A1 孤立建商铺、A1 连路建商铺与 E3 临路建商铺
import { start, place, settle } from '../model/simulation.mjs';
import { proposal, forecast } from './proposal.mjs';
import { TERMS, coordinate } from '../model/catalog.mjs';
import { diff, icon } from './common.mjs';

const CHOICES = [
    ['a1-only', 'A. 在偏远空地 A1 单建商铺（省下修路钱，最划算）'],
    ['a1-link', 'B. 在 A1 建商铺并连修 3 格支路（虽然花钱多，但六轮内能回本）'],
    ['e3-road', 'C. 在已临路的 E3 建商铺（不用新修路，当年见效且六轮净赚最多）']
];

function terminalMetrics(city) {
    let cur = city;
    while (cur.round <= TERMS) cur = settle(cur);
    return cur.metrics;
}

export function warmupExperiment(picked = '') {
    const base = start('station');
    // 选 E3（索引 28，紧邻 D3 既有支路 27）与 A1（索引 0，距西站需铺 3 格支路）对照
    const siteNear = 28;
    const pA1Only = proposal(base, { selected: 0, tool: 'market', link: false });
    const pA1Link = proposal(base, { selected: 0, tool: 'market', link: true });
    const pNear = proposal(base, { selected: siteNear, tool: 'market', link: false });

    const fA1Only = forecast(base, pA1Only, 'full');
    const fA1Link = forecast(base, pA1Link, 'full');
    const fNear = forecast(base, pNear, 'full');

    const baseEnd = terminalMetrics(base);
    const endDiff = p => terminalMetrics(place(base, p.action)).budget - baseEnd.budget;
    const rows = [
        { name: 'A1 仅建商铺（不接路）', cost: pA1Only.cost, jobs: 0, net: fA1Only.net, endBudget: endDiff(pA1Only), note: '未连通西站，岗位与税收全为零' },
        { name: 'A1 商铺 + 配套 3 格支路', cost: pA1Link.cost, jobs: 30, net: fA1Link.net, endBudget: endDiff(pA1Link), note: '有岗位和税收，但修路沉没成本高、六轮难回本' },
        { name: `${coordinate(siteNear)} 临路建商铺（利用现状路）`, cost: pNear.cost, jobs: 30, net: fNear.net, endBudget: endDiff(pNear), note: '零新增道路成本，运营净收益与期末余量最高' }
    ];

    const verdict = picked === 'e3-road'
        ? '判断准确！利用既有路网的临路选址省去了高昂的道路修建与维护成本。'
        : picked === 'a1-only'
            ? '这是初学者最容易踩的坑：不连通西站的孤立商铺既没有岗位也没有税收，110 万建设费全部沉没。'
            : picked === 'a1-link'
                ? '很接近真实规划中的直觉！接路确实带来了 30 个岗位和税收，但 3 格支路的造价与维护费在 6 轮内仍未收回。'
                : '';

    return `<div class="eyebrow">5-MINUTE WARM-UP LAB · 选址微实验</div>
    <h2>同一间商铺，为什么不同选址回报截然不同？</h2>
    <p>在「河湾站前更新」第 1 轮，同样建一座 110 万的「街区商业」。<strong>先凭规划直觉做出判断，再看模拟器六轮实测对照：</strong></p>
    <div class="warmup-choices">${CHOICES.map(([id, text]) => `<button type="button" class="outline wide warmup-opt ${picked === id ? 'selected' : ''}" data-warmup="${id}">${text}</button>`).join('')}</div>
    ${picked ? `<p class="notice">${verdict}</p>
    <div class="table-wrap"><table><caption>基于当前模拟器真实计算（相对“不做此项”的差值）</caption><thead><tr><th>选址方案</th><th>初始造价</th><th>新增岗位</th><th>当轮经营净变化</th><th>第 6 轮末预算净差</th><th>空间机理</th></tr></thead><tbody>${rows.map(r => `<tr><th>${r.name}</th><td>${r.cost} 万</td><td>+${r.jobs} 个</td><td>${diff(r.net)} 万</td><td>${diff(r.endBudget)} 万</td><td>${r.note}</td></tr>`).join('')}</tbody></table></div>
    <div class="warmup-takeaway"><b>带进正式推演的三条原则：</b><ul><li><b>先读路网再落建筑</b>：未连通西湾交通站的商业、工坊与社区中心无法发挥功能。</li><li><b>算清基础设施沉没成本</b>：远端铺路不仅一次性贵，每格路每轮还要持续维护费。</li><li><b>善用既有道路与原地加密</b>：优先在现状路网、服务圈与孤立旧路旁做“织补”。</li></ul></div>` : '<p class="subtle">请先点击上方任一选项做出你的课前猜想，系统随即展开实测数据表。</p>'}
    <div class="modal-foot"><button class="primary" data-do="close">${picked ? '带着结论开始推演' : '稍后再做'} ${icon('arrow')}</button></div>`;
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { start, place, replay, settle, spatial } from '../public/model/simulation.mjs';
import { SCENARIOS, goalMet, PROJECTS, TERMS, V2_RULESET } from '../public/model/catalog.mjs';
const act = (at, type) => ({ at, type });
const plans = {
    station: [[act(41, 'service'), act(61, 'midrise'), act(37, 'midrise')], [act(28, 'midrise'), act(15, 'home')], [act(68, 'road'), act(69, 'home')]],
    sponge: [[act(57, 'green'), act(79, 'green'), act(41, 'service')], [act(61, 'midrise'), act(37, 'midrise')]],
    renewal: [[act(78, 'road'), act(41, 'service'), act(37, 'midrise')], [act(68, 'works'), act(61, 'midrise')], [act(87, 'works')]]
};
for (const [id, turns] of Object.entries(plans))
    test(id + '：六轮保留现状不能通关，但同预算下存在可行方案', () => {
        const none = replay(id, Array.from({ length: TERMS }, () => []), [], V2_RULESET);
        const run = replay(id, [...turns, ...Array.from({ length: TERMS - turns.length }, () => [])], [], V2_RULESET);
        assert(!SCENARIOS[id].goals.every(g => goalMet(none.metrics, g)));
        assert(SCENARIOS[id].goals.every(g => goalMet(run.metrics, g)), JSON.stringify(run.metrics));
        assert.equal(run.history.length, TERMS + 1);
        assert.equal(run.metrics.population, run.people.reduce((s, p) => s + p, 0));
        assert.throws(() => settle(run));
        assert.throws(() => place(run, act(0, 'home')));
    });
test('拆除住宅同步迁出；回放草案可恢复人口、预算，不修改旧状态', () => {
    const base = start('station', V2_RULESET), draft = place(base, act(38, 'clear'));
    assert.equal(base.metrics.population - draft.metrics.population, 16);
    assert.equal(base.metrics.budget - draft.metrics.budget, 30);
    assert.deepEqual(replay('station', base.turns, base.draft, V2_RULESET), base);
    const settled = settle(draft);
    assert.equal(settled.metrics.population, settled.people.reduce((s, p) => s + p, 0));
});
test('建设规则拒绝越界、水域、总部、重复覆盖、未知工具、超额行动和透支', () => {
    const s = start('station', V2_RULESET);
    for (const at of [-1, 2.2, 108, 10, 48, 38])
        assert.throws(() => place(s, act(at, 'home')));
    assert.throws(() => place(s, act(0, 'water')));
    let d = s;
    for (let i = 0; i < PROJECTS; i++)
        d = place(d, act(i, 'home'));
    assert.throws(() => place(d, act(3, 'home')));
    const poor = { ...s, metrics: { ...s.metrics, budget: 30 } };
    assert.throws(() => place(poor, act(2, 'home')));
});
test('步行圈按路网段数与入口计算；共享近邻不等同于覆盖', () => {
    const s = start('station', V2_RULESET), base = spatial(s.board);
    assert.equal(base.cells[44].served, false);
    const center = place(s, act(41, 'service'));
    assert.equal(spatial(center.board).cells[44].served, true);
    const cut = place(center, act(55, 'clear'));
    assert.equal(spatial(cut.board).cells[44].served, false);
});
test('降雨从第三轮开始；保护受灾住宅减少真实应急支出', () => {
    const second = replay('sponge', [[]], [], V2_RULESET);
    assert.equal(settle(second).ledger.relief, 0);
    const third = settle(second), storm = settle(third);
    const protectedCity = settle(place(place(third, act(57, 'green')), act(79, 'green')));
    assert(storm.ledger.relief > 0);
    assert.equal(protectedCity.ledger.relief, 0);
    assert.equal(protectedCity.metrics.risk, 0);
});

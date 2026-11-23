import test from 'node:test';
import assert from 'node:assert/strict';
import { start, place, settle, replay, spatial, accessRoute, allowance } from '../public/model/simulation.mjs';
import { LEGACY_RULESET, V2_RULESET, ROAD_WORK } from '../public/model/catalog.mjs';
import { proposal, forecast } from '../public/ui/proposal.mjs';
const act = (at,type) => ({at,type});
test('西站到 A1：同一轮接路、开业，费用与逐格自建一致，撤销可整笔恢复', () => {
    const base=start('station',V2_RULESET), roads=accessRoute(base.board,0);
    assert.deepEqual(roads,[36,24,12]);
    const plan={at:0,type:'market',roads};
    const built=place(base,plan);
    let manual=base;
    for(const at of roads) manual=place(manual,act(at,'road'));
    manual=place(manual,act(0,'market'));
    assert.deepEqual(built.board,manual.board);
    assert.deepEqual(settle(built).metrics,settle(manual).metrics);
    assert.equal(built.metrics.budget,485);
    assert.equal(built.metrics.jobs-base.metrics.jobs,30);
    assert.deepEqual(allowance(built),{projects:2,roads:1});
    assert.deepEqual(replay(base.id,[],built.draft.slice(0,-1),V2_RULESET),base);
    assert.deepEqual(replay(base.id,[],built.draft,V2_RULESET),built);
    assert.deepEqual(allowance(settle(built)),{projects:3,roads:4});
});
test('独立的项目、道路和预算约束；路线不能穿建筑或伪报费用',()=>{
    const base=start('station',V2_RULESET);
    let c=base;
    for(const at of [36,24,12,0]) c=place(c,act(at,'road'));
    assert.throws(()=>place(c,act(1,'road')),/道路/);
    for(const at of [1,2,3]) c=place(c,act(at,'green'));
    assert.throws(()=>place(c,act(4,'green')),/项目/);
    assert.deepEqual(allowance(c),{projects:0,roads:0});
    assert.throws(()=>place(base,{at:0,type:'market',roads:[48,36]}));
    assert.throws(()=>place(base,{at:0,type:'green',roads:[36,24,12]}));
    const poor={...base,metrics:{...base.metrics,budget:200}};
    assert.throws(()=>place(poor,{at:0,type:'market',roads:[36,24,12]}),/预算/);
    assert.equal(base.board[36],'empty');
    const isolated=place(base,act(12,'road'));
    assert.deepEqual(accessRoute(isolated.board,0),[36,24]);
    assert.equal(spatial(place(isolated,{at:0,type:'market',roads:[36,24]}).board).cells[0].connected,true);
});
test('三张初始底图：所有空地能在一轮道路额度内接入；住宅原址加密保留住户',()=>{
    for(const id of ['station','sponge','renewal']){
        const c=start(id,V2_RULESET);
        for(const [at,t] of c.board.entries()) if(t==='empty'){
            const roads=accessRoute(c.board,at);
            assert.ok(Array.isArray(roads)&&roads.length<=ROAD_WORK);
            const built=place(c,{at,type:'home',...(roads.length?{roads}:{})});
            assert.ok(spatial(built.board).cells[at].connected);
        }
    }
    const base=start('station',V2_RULESET), denser=place(base,act(38,'midrise'));
    assert.equal(denser.people[38],base.people[38]);
    assert.equal(denser.metrics.budget,base.metrics.budget-70);
    assert.deepEqual(allowance(denser),{projects:2,roads:4});
});
test('旧课堂仍然只有三项，不能原址加密或搭载新道路',()=>{
    const base=start('station',LEGACY_RULESET);
    assert.throws(()=>place(base,act(38,'midrise')));
    assert.throws(()=>place(base,{at:0,type:'market',roads:[36,24,12]}));
    const three=[36,24,12].map(at=>act(at,'road'));
    assert.throws(()=>replay('station',[],[...three,act(0,'market')],LEGACY_RULESET));
    assert.deepEqual(replay('station',[],three,LEGACY_RULESET).metrics.budget,595);
});
test('第三轮草拟一座花园不能提前兑现产业订单，预判与正式结算仍含订单',()=>{
    const c=settle(settle(place(start('renewal',V2_RULESET),act(68,'works'))));
    const garden=place(c,act(0,'green'));
    assert.equal(garden.metrics.jobs,c.metrics.jobs);
    assert.equal(settle(garden).metrics.jobs,c.metrics.jobs+15);
    assert.equal(settle(garden).metrics.jobs,settle(c).metrics.jobs);
});
test('已建住宅可跨轮补接，不覆盖住户，只扣新增路段；拆路占道路额度',()=>{
    const c=settle(place(start('station',V2_RULESET),act(0,'home')));
    assert.ok(c.people[0]>0);
    const joined=place(c,{at:0,type:'road',roads:accessRoute(c.board,0)});
    assert.equal(joined.board[0],'home');
    assert.equal(joined.people[0],c.people[0]);
    assert.equal(joined.metrics.budget,c.metrics.budget-105);
    assert.deepEqual(allowance(joined),{projects:3,roads:1});
    assert.deepEqual(replay(c.id,c.turns,joined.draft,V2_RULESET),joined);
    const cut=place(joined,act(36,'clear'));
    assert.deepEqual(allowance(cut),{projects:3,roads:0});
    assert.equal(spatial(cut.board).cells[0].connected,false);
});
test('选址预判能辨别无效、重复与延时收益；工程净收入与本金分开',()=>{
    const pick=(city,selected,tool,link=true)=>forecast(city,proposal(city,{selected,tool,link}),'full');
    const station=start('station',V2_RULESET), isolated=pick(station,0,'market',false), linked=pick(station,0,'market');
    assert.equal(isolated.net,0);
    assert.match(isolated.finding,/均为零/);
    assert.equal(linked.net,29);
    assert.match(linked.end,/−41万/);
    assert.match(pick(station,41,'service').finding,/3 处现有住宅，现住 48 人/);
    const infill=pick(station,38,'midrise');
    assert.doesNotMatch(infill.now,/居住人口/);
    assert.match(infill.end,/居住人口 \+19人/);
    const sponge=start('sponge',V2_RULESET), protectedSite=place(sponge,act(57,'green'));
    assert.match(pick(sponge,57,'green').finding,/新增保护 1 处临水住宅/);
    assert.match(pick(protectedSite,45,'green').finding,/没有临水住宅新增保护/);
    assert.match(pick(start('renewal',V2_RULESET),68,'works').end,/本地岗位 \+70个/);
});

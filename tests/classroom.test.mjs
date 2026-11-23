import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../worker.mjs';
import { RULESET, LEGACY_RULESET } from '../public/model/catalog.mjs';
import { replay } from '../public/model/simulation.mjs';
const database = new DatabaseSync(':memory:');
for (const name of ['0001_init', '0002_classroom', '0003_field_notes', '0004_pedagogy'])
    database.exec(readFileSync(new URL('../migrations/' + name + '.sql', import.meta.url), 'utf8'));
const DB = { prepare(sql) {
        const statement = database.prepare(sql);
        const bind = (...values) => ({
            first: () => statement.get(...values), all: () => ({ results: statement.all(...values) }), run: () => statement.run(...values)
        });
        return { ...bind(), bind };
    } };
async function api(path, body) {
    const response = await worker.fetch(new Request('https://class.test/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { DB });
    return [response.status, await response.json()];
}
test('同课题提交由服务端复演；重试不产生重复作业，讲评可读回回合', async () => {
    const [status, room] = await api('rooms', { title: '周五设计课', scenario: 'station' });
    assert.equal(status, 201);
    const path = 'rooms/' + room.code + '/plans';
    const submission = { version: room.version, attempt: crypto.randomUUID(), team: '第二组', reflection: '先补服务，再增加住宅。', turns: [[], [], [], [], [], []], score: 999999, notes: ['预期增加覆盖'] };
    const [posted, first] = await api(path, submission);
    assert.equal(posted, 201);
    assert.equal(first.metrics.population, 172);
    const [again, second] = await api(path, submission);
    assert.equal(again, 200);
    assert.equal(second.id, first.id);
    assert.equal((await api('rooms/' + room.code))[1].plans.length, 1);
    assert.deepEqual((await api(path + '/' + first.id))[1].turns, submission.turns);
    assert.deepEqual((await api(path + '/' + first.id))[1].notes, submission.notes);
    assert.equal((await api(path, { ...submission, reflection: '不同作业' }))[0], 409);
    assert.equal((await api(path, { ...submission, turns: [] }))[0], 400);
    assert.equal((await api(path, { ...submission, turns: [[{ at: 10, type: 'midrise' }], [], [], [], [], []] }))[0], 400);
    assert.equal((await api(path, { ...submission, version: 'historic' }))[0], 409);
    const [, other] = await api('rooms', { title: '另一堂课', scenario: 'renewal' });
    assert.equal((await api('rooms/' + other.code + '/plans/' + first.id))[0], 404);
    assert.equal((await api('rooms/' + other.code))[1].plans.length, 0);
});
test('课堂按建课版本执行施工额度，合建方案保存、复演、计费一致', async () => {
    const [,room]=await api('rooms',{title:'施工组织课',scenario:'station',version:RULESET});
    assert.equal(room.version,RULESET);
    const project={at:0,type:'market',roads:[36,24,12]};
    const turns=[[project,{at:1,type:'road'},{at:2,type:'green'},{at:3,type:'home'}],[],[],[],[],[]];
    const payload={version:RULESET,attempt:crypto.randomUUID(),team:'试验组',reflection:'三格支路接通商铺。',turns};
    const path='rooms/'+room.code+'/plans', [status,plan]=await api(path,payload);
    assert.equal(status,201);
    assert.deepEqual(plan.metrics,replay('station',turns).metrics);
    assert.deepEqual((await api(path+'/'+plan.id))[1].turns,turns);
    assert.equal((await api(path,{...payload,turns:[[...turns[0],{at:4,type:'road'}],[],[],[],[],[]]}))[0],400);
    const [,v1]=await api('rooms',{title:'缓存旧端创建的课堂',scenario:'station'});
    assert.equal(v1.version,LEGACY_RULESET);
    const old='rooms/'+v1.code+'/plans';
    assert.equal((await api(old,payload))[0],409);
    assert.equal((await api(old,{...payload,version:LEGACY_RULESET}))[0],400);
    assert.equal((await api(old,{...payload,version:LEGACY_RULESET,turns:[[],[],[],[],[],[]]}))[0],201);
});

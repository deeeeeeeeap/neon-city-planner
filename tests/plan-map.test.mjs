import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDTH, HEIGHT } from '../public/model/catalog.mjs';
import { start, spatial } from '../public/model/simulation.mjs';
import { drawMap, frontageNote } from '../public/ui/map.mjs';

test('图纸入口优先朝向连通支路，不跨行寻找相邻道路',()=>{
    const board=Array(WIDTH*HEIGHT).fill('empty');
    board[48]='station'; board[49]='road'; board[50]='road';
    board[38]='home'; board[39]='road';
    const note=()=>frontageNote(board,38,spatial(board));
    assert.match(note(),/朝南，临 C5 支路/);
    board[50]='empty';
    assert.match(note(),/朝东，临 D4 支路/);
    board[47]='road'; board[49]='empty';
    assert.match(frontageNote(board,48,spatial(board)),/没有道路/);
});
test('课堂回放与工作台的图纸各自引用本图图例，回放不产生可操作地块',()=>{
    const city=start('sponge'),live=drawMap(city,{selected:48}),replay=drawMap(city,{interactive:false});
    const ids=s=>[...s.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    const refs=s=>[...s.matchAll(/(?:href="#|url\(#)([\w-]+)/g)].map(m=>m[1]);
    const liveIds=new Set(ids(live)),replayIds=new Set(ids(replay));
    assert.deepEqual([...liveIds].filter(id=>replayIds.has(id)),[]);
    assert.ok(refs(live).every(id=>liveIds.has(id)));
    assert.ok(refs(replay).every(id=>replayIds.has(id)));
    assert.equal((live.match(/data-cell="/g)||[]).length,WIDTH*HEIGHT);
    assert.doesNotMatch(replay,/data-cell=/);
});

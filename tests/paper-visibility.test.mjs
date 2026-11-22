import test from 'node:test';
import assert from 'node:assert/strict';
import {start} from '../public/model/simulation.mjs';
import {WIDTH as W} from '../public/model/catalog.mjs';
import {buildScene,selectionFaces} from '../public/ui/paper/scene.mjs';
import {camera,renderScene,shadowMap} from '../public/ui/paper/render.mjs';
const width=680,height=408,chosen=4*W+5;
const board=start('station').board.slice();
// Asymmetric towers block the back of the chosen parcel even after turning the table.
for(const dy of [-1,0,1])for(const dx of [-1,0,1])board[chosen+dy*W+dx]=dx*dy===0?'midrise':'empty';
const scene=buildScene(board,'land'),shadows=shadowMap(scene),brackets=selectionFaces(board,chosen);
for(let angle=0;angle<4;angle++)test('视角 '+angle*90+'°：前排楼遮住地面框和后排建筑，拾取仍归前排楼',()=>{
    const base=renderScene(scene,shadows,angle,width,height);
    const selected=renderScene(scene.concat(brackets),shadows,angle,width,height,chosen);
    const frameOnly=renderScene(brackets,shadows,angle,width,height);
    let hidden=0,visible=0;
    for(let i=0;i<base.ids.length;i++){
        // Test what is actually painted (and picked), not just the order of primitives.
        if(frameOnly.ids[i]&&base.solid[i]&&base.depth[i]>frameOnly.depth[i]+.009&&base.ids[i]!==chosen+1){
            hidden++;assert.equal(selected.pixels[i],base.pixels[i]);assert.equal(selected.ids[i],base.ids[i]);
        }
        if(frameOnly.ids[i]&&selected.ids[i]===chosen+1&&Math.abs(selected.depth[i]-frameOnly.depth[i])<.0001)visible++;
        if(base.ids[i]!==chosen+1&&base.solid[i])assert.equal(selected.ids[i],base.ids[i]);
    }
    assert(hidden>0,'fixture must contain genuinely occluded frame pixels');
    assert(visible>0,'unobstructed frame must remain visible');
    const roof=camera(angle)([5+.30,4+.36,.85]),index=Math.floor(roof[1]*height/600)*width+Math.floor(roof[0]*width/1000);
    assert.equal(selected.ids[index],chosen+1,'visible rooftop selects its originating parcel');
});
test('九座相邻高楼：地面框完全被挡住时，不把框抬到楼顶',()=>{
    // Keep the surrounding belt vacant so street-facing façades have a fixed orientation;
    // otherwise a real gap between towers can correctly expose a sliver of the frame.
    const dense=board.map(t=>t==='station'||t==='water'?t:'empty');
    for(const dy of [-1,0,1])for(const dx of [-1,0,1])dense[chosen+dy*W+dx]='midrise';
    const f=buildScene(dense,'land'),s=shadowMap(f);
    for(let angle=0;angle<4;angle++){
        const base=renderScene(f,s,angle,width,height);
        const selected=renderScene(f.concat(brackets),s,angle,width,height,chosen);
        const ring=renderScene(brackets,s,angle,width,height);
        let occluded=0,ownOutline=0;
        for(let i=0;i<base.ids.length;i++){
            if(ring.ids[i]) {
                assert(base.depth[i]>ring.depth[i]);
                assert.equal(selected.depth[i],base.depth[i]);occluded++;
            }
            if(selected.solid[i]&&base.ids[i]===chosen+1&&base.pixels[i]!==selected.pixels[i])ownOutline++;
        }
        assert(occluded>0);assert(ownOutline>0);
    }
});
test('孤立道路本身有可见路面，与连通与否的标记分开',()=>{
    const lots=start('station').board.slice();const before=buildScene(lots,'land');lots[3]='road';
    const after=buildScene(lots,'land'),blank=renderScene(before,shadowMap(before),0,width,height),paved=renderScene(after,shadowMap(after),0,width,height);
    const p=camera(0)([3.50,.50,.009]),i=Math.floor(p[1]*height/600)*width+Math.floor(p[0]*width/1000);
    assert.equal(paved.ids[i],4);assert.notEqual(paved.pixels[i],blank.pixels[i]);
});

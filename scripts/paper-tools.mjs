// Reuse the paper scene for the construction palette. Generate a small PNG
// strip at build time so choosing tools does not run seven extra render passes.
import {deflateSync} from 'node:zlib';
import {writeFile} from 'node:fs/promises';
import {start} from '../public/model/simulation.mjs';
import {WIDTH,TOOLS} from '../public/model/catalog.mjs';
import {buildScene} from '../public/ui/paper/scene.mjs';
import {renderScene,shadowMap} from '../public/ui/paper/render.mjs';

const tools=TOOLS.filter(type=>type!=='clear'),size=96,width=size*tools.length;
const rowBytes=width*4+1,raw=Buffer.alloc(rowBytes*size);
for(const [j,type] of tools.entries()){
    const board=start('station').board.slice(),id=WIDTH+1;
    board[id]=type;
    if(type==='road'){board[id+1]='road';board[id-1]='road'}
    const faces=buildScene(board,'land').filter(f=>f.id===id);
    const project=([X,Y,z])=>{const x=X-1,y=Y-1;
        return [500+(x-y)*453,238+(x+y)*163-z*337,x+y+z*.84]};
    const {pixels}=renderScene(faces,shadowMap(faces),0,size,size,-1,project);
    const bytes=Buffer.from(pixels.buffer);
    for(let y=0;y<size;y++)bytes.copy(raw,y*rowBytes+1+j*size*4,y*size*4,(y+1)*size*4);
}
const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
function chunk(name,data){
    const type=Buffer.from(name),length=Buffer.alloc(4),sum=Buffer.alloc(4);length.writeUInt32BE(data.length);
    let crc=0xffffffff;
    for(const v of Buffer.concat([type,data])){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
    sum.writeUInt32BE((~crc)>>>0);return Buffer.concat([length,type,data,sum]);
}
await writeFile(new URL('../public/paper-tools.png',import.meta.url),Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))
]));


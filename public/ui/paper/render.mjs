import {WIDTH as W,HEIGHT as H} from '../../model/catalog.mjs';
export const FRAME=[1000,600];
const scale=910/(W+H), slope=.515, elevation=Math.SQRT2*scale*Math.sqrt(1-slope*slope);
export function camera(rotation){
    const origin=(rotation%2?W:H)*scale+45;
    return ([x,y,z])=>{
        let u=x,v=y;
        if(rotation===1){u=H-y;v=x}
        if(rotation===2){u=W-x;v=H-y}
        if(rotation===3){u=y;v=W-x}
        return [origin+(u-v)*scale,58+(u+v)*scale*slope-z*elevation,(u+v)+z*2*scale*slope/elevation];
    };
}
function rgb(hex){const n=parseInt(hex.slice(1),16);return [n>>16,(n>>8)&255,n&255]}
function pack(rgb,f){const [r,g,b]=rgb.map(n=>Math.min(255,Math.round(n*f)));return (0xff000000|(b<<16)|(g<<8)|r)>>>0}
const colors=new Map();
function palette(face){
    const [nx,ny,nz]=face.normal,lambert=Math.max(0,-.53*nx+.32*ny+.785*nz);
    const light=.80+.20*lambert+.055*Math.max(0,nz);
    const key=face.color+Math.round(light*200);
    let p=colors.get(key);
    if(!p){const c=rgb(face.color);p=[pack(c,light),pack(c,light*.92),pack(c,light*.83)];colors.set(key,p)}
    return p;
}
// Interpolate depth in screen space. Color and lot ID are written by the same
// winning fragment; even a roof projecting over several lots picks its owner.
function triangle(a,b,c,width,height,row) {
    const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],den=dx*ey-dy*ex;
    if(Math.abs(den)<1e-7)return;
    const minX=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),maxX=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
    const minY=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),maxY=Math.min(height-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
    const du=ey/den,dv=-dy/den;
    for(let y=minY;y<=maxY;y++){
        const py=y+.5-a[1],px=minX+.5-a[0];
        let u=(px*ey-py*ex)/den,v=(dx*py-dy*px)/den;
        let enter=-1,firstU=0,firstV=0;
        for(let x=minX;x<=maxX;x++,u+=du,v+=dv){
            if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001){
                if(enter<0){enter=x;firstU=u;firstV=v}
            }else if(enter>=0){row(y*width+enter,x-enter,firstU,firstV,du,dv);enter=-1;break}
        }
        if(enter>=0)row(y*width+enter,maxX-enter+1,firstU,firstV,du,dv);
    }
}
const density=26,shadowW=(W+2)*density,shadowH=(H+2)*density;
const sunlight=([x,y,z])=>[(x+.58*z+1)*density,(y-.36*z+1)*density,z];
export function shadowMap(faces){
    const map=new Float32Array(shadowW*shadowH);
    for(const face of faces){
        if(!face.building||Math.max(...face.points.map(p=>p[2]))<.08)continue;
        const p=face.points.map(sunlight),a=p[0];
        for(let j=1;j<p.length-1;j++){
            const b=p[j],c=p[j+1],db=b[2]-a[2],dc=c[2]-a[2];
            triangle(a,b,c,shadowW,shadowH,(index,n,u,v,du,dv)=>{
                let z=a[2]+db*u+dc*v,step=db*du+dc*dv;
                for(let k=0;k<n;k++,z+=step,index++)if(z>map[index])map[index]=z;
            });
        }
    }return map;
}
export function renderScene(faces,shadows,rotation,width,height,selected=-1,project=camera(rotation)){
    const pixels=new Uint32Array(width*height),ids=new Uint16Array(width*height),solid=new Uint8Array(width*height);
    const depth=new Float32Array(width*height).fill(-Infinity),sx=width/FRAME[0],sy=height/FRAME[1];
    for(const face of faces){
        const points=face.points.map(p=>{const q=project(p);return [q[0]*sx,q[1]*sy,q[2],...sunlight(p)]});
        const a=points[0],owner=face.id+1,structure=face.building?1:0;
        const original=palette(face);
        const tint=face.id===selected&&!structure&&face.normal[2]>.9&&a[5]<.022;
        const col=tint?original.map(v=>{
            const r=(v&255)*.72+240*.28,g=((v>>>8)&255)*.72+185*.28,b=((v>>>16)&255)*.72+86*.28;
            return (0xff000000|((b|0)<<16)|((g|0)<<8)|(r|0))>>>0;
        }):original;
        const receives=face.normal[2]>.65&&a[5]<.2;
        for(let j=1;j<points.length-1;j++){
            const b=points[j],c=points[j+1],bz=b[2]-a[2],cz=c[2]-a[2],bx=b[3]-a[3],cx=c[3]-a[3],by=b[4]-a[4],cy=c[4]-a[4];
            triangle(a,b,c,width,height,(index,n,u,v,du,dv)=>{
                let z=a[2]+bz*u+cz*v,step=bz*du+cz*dv;
                let x=a[3]+bx*u+cx*v,y=a[4]+by*u+cy*v,stepX=bx*du+cx*dv,stepY=by*du+cy*dv;
                for(let k=0;k<n;k++,index++,z+=step,x+=stepX,y+=stepY){
                    if(z+1e-7<depth[index])continue;
                    let shade=0;
                    if(receives){const sx=Math.max(0,Math.min(shadowW-2,x|0)),sy=Math.max(0,Math.min(shadowH-1,y|0)),at=sy*shadowW+sx,threshold=a[5]+.045;shade=Number(shadows[at]>threshold)+Number(shadows[at+1]>threshold)}
                    depth[index]=z;ids[index]=owner;solid[index]=structure;pixels[index]=col[shade];
                }
            });
        }
    }
    if(selected>=0){
        const id=selected+1,ring=pack(rgb('#ffd47d'),1),edge=pack(rgb('#986427'),1),step=Math.max(2,Math.round(width/485));
        // Only mark the inside of a visible silhouette, never the contour of an occluding neighbour.
        for(let i=step*width+step;i<pixels.length-step*width-step;i++){
            if(ids[i]!==id||!solid[i])continue;
            for(const off of [-step,step,-width*step,width*step]){
                const j=i+off;
                if((ids[j]!==id||!solid[j])&&depth[j]<depth[i]-.075){
                    const near=i+off/step;
                    pixels[i]=ids[near]!==id&&depth[near]<depth[i]-.075?edge:ring;break
                }
            }
        }
    }
    return {pixels,ids,solid,depth,width,height};
}

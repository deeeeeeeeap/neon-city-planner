// Vertices are in parcel units. The ground is z=0; every solid has a footprint
// and a real elevation, independent of which quarter of the model faces us.
export function parcel(faces, id, x, y, turn=0) {
    function local(a,b) {
        if(turn===1)return [1-b,a];
        if(turn===2)return [1-a,1-b];
        if(turn===3)return [b,1-a];
        return [a,b];
    }
    function face(vertices, color) {
        const [a,b,c] = vertices, ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2],
            vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
        let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
        const len=Math.hypot(nx,ny,nz);
        if (!len) return;
        nx/=len;ny/=len;nz/=len;
        for(let i=0;i<turn;i++)[nx,ny]=[-ny,nx];
        faces.push({id,color,normal:[nx,ny,nz],points:vertices.map(([a,b,h])=>{
            const [u,v]=local(a,b);return [x+u,y+v,h];
        })});
    }
    function floor(x0,y0,x1,y1,z,color) {
        face([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],color);
    }
    function block(x0,y0,x1,y1,bottom,top,wall,roof=wall) {
        const a=[x0,y0,bottom],b=[x1,y0,bottom],c=[x1,y1,bottom],d=[x0,y1,bottom];
        const A=[x0,y0,top],B=[x1,y0,top],C=[x1,y1,top],D=[x0,y1,top];
        face([a,b,B,A],wall);face([b,c,C,B],wall);face([c,d,D,C],wall);face([d,a,A,D],wall);
        face([A,B,C,D],roof);
    }
    function gable(x0,y0,x1,y1,eave,ridge,roof,end,alongX=true) {
        const a=[x0,y0,eave],b=[x1,y0,eave],c=[x1,y1,eave],d=[x0,y1,eave];
        if(alongX) {
            const l=[x0,(y0+y1)/2,ridge],r=[x1,(y0+y1)/2,ridge];
            face([a,b,r,l],roof);face([l,r,c,d],roof);face([b,c,r],end);face([d,a,l],end);
        } else {
            const l=[(x0+x1)/2,y0,ridge],r=[(x0+x1)/2,y1,ridge];
            face([a,l,r,d],roof);face([l,b,c,r],roof);face([a,b,l],end);face([c,d,r],end);
        }
    }
    function frustum(cx,cy,z0,z1,r0,r1,color,n=8,cap=color) {
        const rim=(r,z)=>Array.from({length:n},(_,i)=>[cx+r*Math.cos(2*Math.PI*i/n),cy+r*Math.sin(2*Math.PI*i/n),z]);
        const lo=rim(r0,z0),hi=rim(r1,z1);
        for(let i=0;i<n;i++){const j=(i+1)%n;face(r1?[lo[i],lo[j],hi[j],hi[i]]:[lo[i],lo[j],hi[i]],color)}
        if(r1)face(hi,cap);
    }
    // Draw openings on the wall plane facing each street, not on the screen.
    // The fine offset ensures the inset paint wins a depth tie only on its own facade.
    function pane(side,x0,y0,x1,y1,from,to,sill,head,color) {
        const e=.00045;
        const ends=side===0?[[from,y0-e],[to,y0-e]]:side===1?[[x1+e,from],[x1+e,to]]
            :side===2?[[to,y1+e],[from,y1+e]]:[[x0-e,to],[x0-e,from]];
        const [l,r]=ends;face([[...l,sill],[...r,sill],[...r,head],[...l,head]],color);
    }
    function windows(x0,y0,x1,y1,levels,cols=3,glass='#567b81') {
        for(let side=0;side<4;side++){
            const start=side%2?y0:x0,span=side%2?y1-y0:x1-x0;
            const count=Math.max(1,Math.round(cols*span/(x1-x0)));
            for(const [sill,head] of levels)for(let i=0;i<count;i++){
                const a=start+(i+.22)*span/count,b=start+(i+.69)*span/count;
                pane(side,x0,y0,x1,y1,a,b,sill,head,glass);
            }
        }
    }
    return {face,floor,block,gable,frustum,windows,pane};
}

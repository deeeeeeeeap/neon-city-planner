// North-up roof plans, drawn in a 48-unit parcel. The nominal frontage is south.
const rect = (x,y,w,h,fill,stroke='none',sw=.8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const shape = (d,fill,stroke='none',sw=.8) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const line = (d,color,sw=.8) => shape(d,'none',color,sw);
const circle = (x,y,r,fill,stroke='none',sw=.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const paving='#dfd7c2', walk='#f5ead3', wall='#6f503c';
const shadow = d => `<g transform="translate(1.3 1.7)">${shape(d,'#999482')}</g>`;
function tree(x,y,r) {
    return `<g transform="translate(${x} ${y}) scale(${r/5})">${circle(.9,1.4,4.8,'#aaa995')}
    ${shape('M0-4.6Q2.8-5.8 3.6-3.2Q6-2 4.5.5Q5 3.7 2.4 3.9Q.4 5.7-1.7 4Q-5 4-4.5 1Q-6-1.4-3.6-3Q-2.9-5.6 0-4.6Z','#8fa681','#567761',.85)}
    ${line('M-2.9.4Q-3.2-2.8-.4-3.2','#c4d1a7',1.1)}</g>`;
}
function pitched(x,y,w,h,base,light) {
    const d=`M${x} ${y}h${w}v${h}h-${w}Z`,l=x+3.6,r=x+w-3.6,m=y+h/2;
    return shadow(d)+shape(d,base,wall,1.05)+shape(`M${x+.6} ${y+.6}h${w-1.2}L${r} ${m}H${l}Z`,light)
        +line(`M${x} ${y}L${l} ${m}H${r}L${x+w} ${y}M${l} ${m}L${x} ${y+h}M${r} ${m}L${x+w} ${y+h}`,'#8a5840',.75);
}
function home(alternate) {
    const x=alternate?22:6, other=alternate?7:26;
    return rect(4,4,40,40,'#e3e4ce')+line('M5 20V5h38v12M5 42h12m16 0h10v-7','#a6b397')
        +shape('M21 44V27h5v17Z',walk)+rect(10,24,27,4,walk)
        +pitched(x,8,19,13,'#b9654c','#e8a582')+pitched(other,29,15,10,'#bf765c','#eab08a')
        +rect(x+3,10,2.7,3.1,'#edd7b7',wall,.65)+tree(alternate?11:36,12,4.3)+tree(alternate?37:10,34,3.5);
}
function midrise() {
    const d='M6 7h35v9H18v17H6Z';
    return rect(4,4,40,40,'#dfdfd0')+rect(17,18,23,18,'#c7d5b3')+rect(21,30,5,15,walk)
        +shadow(d)+shape(d,'#b77457',wall,1.15)+line('M8 30V9h30M18 12h20','#f2c8a4',1.2)
        +rect(22,26,18,10,'#cc9270',wall,1)+rect(25,28,12,3,'#eed4ad')
        +rect(9,10,5,7,'#e9c4a0',wall,.7)+line('M8 35h9m7 3h14','#9b8d77',1.3)+tree(33,21,3.3);
}
function market() {
    const d='M7 8h34v20H7Z';
    return rect(5,5,38,38,'#e8dcc1')+rect(9,29,30,11,paving)+shadow(d)+shape(d,'#cf9b44','#806037',1.15)
        +shape('M9 10h30l-5 6H14Z','#e8bc67')+line('M7 8l7 8h20l7-8M14 16l-7 12m27-12 7 12','#9a702f',.8)
        +rect(17,13,14,4,'#edf0cc','#926f35',.75)
        +rect(8,27,32,6,'#a95039','#834832',.9)
        +[10,17,24,31].map(x=>rect(x,27.5,3.6,4.9,'#fff1ce')).join('')
        +line('M9 38h9m12 0h9','#aa9271',1.3);
}
function works() {
    const d='M6 13h28v23H6Z';
    return rect(4,5,40,38,'#dbd9d3')+rect(8,37,30,5,paving)+shadow(d)+shape(d,'#ada8b5','#575767',1.1)
        +[0,1,2].map(k=>shape(`M${7+9*k} 14h8v21h-8Z`,'#b8b3c5')+rect(7+9*k,14,2.5,21,'#747d91')+line(`M${10+9*k} 15v19`,'#e4e1db',.85)).join('')
        +circle(36,9,4.6,'#8d8792','#5a5966')+circle(36,9,2.2,'#ebe1cd')
        +circle(39,19,2.8,'#d1c9ba','#77727a')+line('M9 39v3m4-3v3m4-3v3','#f5eddd',1.4);
}
function service() {
    const d='M6 9h28v7h7v19H28v-9H6Z';
    return rect(4,5,40,38,'#dfdfd0')+rect(8,28,19,13,paving)+rect(20,29,6,15,walk)
        +shadow(d)+shape(d,'#79a7ae','#3d6970',1.1)+shape('M8 11h24v4H8Z','#b2cfd0')
        +rect(10,17,14,6,'#cbded9','#527b7d')+line('M14.5 18v4m4.5-4v4','#789ca0')
        +rect(30,19,8,13,'#99bec0')+line('M9 28h15m-15 2h15','#9f9989',.85)
        +tree(11,36,3.3)+tree(39,8,2.7);
}
function green() {
    return shape('M6 6Q19 3 41 7l2 16q-1 14-8 19l-28-1Q3 24 6 6Z','#c6d3ab','#879e78')
        +shape('M9 35q4-13 17-14t13-9l3 3q-4 10-15 10T12 37Z','#f4dfb4')
        +shape('M10 23q0-8 10-11t13-2q3 4-5 8t-10 9q-8 5-8-4Z','#72a8a1','#578578')
        +line('M13 22q2-6 8-7t8-3','#b8d7c1',1)
        +tree(10,10,3.7)+tree(31,31,4.6)+tree(38,24,3.3)+line('M17 38l1-3m2 3 .8-3','#658260',1.15);
}
function station() {
    const d='M7 11h34v15H7Z';
    return rect(4,5,40,38,'#d9d7c6','#9b9e90',.65)+rect(7,27,34,11,'#eae1cb')
        +line('M8 8h32m-32 1.4h32','#7c837b',.65)+shadow(d)+shape(d,'#436c64','#284e49',1.2)
        +shape('M8 12h32l-3.7 4.5H12Z','#739487')
        +rect(12,16,24,4.6,'#c3d7c2','#325b55',.7)+line('M18 16v4.5m6-4.5v4.5m6-4.5v4.5','#668a7d',.85)
        +rect(10,25,28,3.7,'#93aaa0','#486c63',.75)
        +line('M8 32h32','#ba9b56',1.1)+rect(8,34,7.5,3.5,'#e6af55','#8d713f',.7)+rect(32,34,7.5,3.5,'#e6af55','#8d713f',.7)
        +line('M19.5 35h9m-9 2h9','#a6987d',.8);
}
const drawings={home,midrise,market,works,service,green,station};
export function symbolName(type,at=0) {return type==='home' && (at%3===1)?'home-b':type;}
export const planSymbols=Object.fromEntries(Object.entries(drawings).map(([k,f])=>[k,f(false)]));
planSymbols['home-b']=home(true);
export function planKey(type) {
    const sample=type==='road'?rect(15,1,18,46,'#777e78')+line('M24 2v8m0 5v8m0 5v8m0 5v6','#f7efd4',2):planSymbols[type];
    return `<svg class="plan-key" viewBox="2 2 44 44" aria-hidden="true">${sample}</svg>`;
}

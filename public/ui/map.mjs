import { WIDTH as W, HEIGHT as H, LAND, coordinate } from '../model/catalog.mjs';
import { spatial } from '../model/simulation.mjs';
import { miniatures } from './art.mjs';
const S = 48, ox = 26, oy = 20;
export function drawMap(city, { layer = 'land', selected = -1, interactive = true, roads = [] } = {}) {
    const { board } = city, { network, cells } = spatial(board);
    const road = t => t === 'road' || t === 'station';
    const lands = board.map((t, i) => t === 'water' ? '' : `<rect x="${i % W * S}" y="${Math.floor(i / W) * S}" width="48" height="48"/>`).join('');
    const definitions = Object.entries(miniatures).map(([k, v]) => `<g id="tile-${k}">${v}</g>`).join('');
    const tiles = board.map((t, i) => {
        const x = i % W, y = Math.floor(i / W), c = cells[i];
        let contents = '';
        if (t === 'water') {
            contents = `<rect width="48" height="48" fill="transparent"/>`;
        }
        else if (road(t)) {
            const links = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => x + dx >= 0 && x + dx < W && road(board[(y + dy) * W + x + dx]));
            const path = links.map(([dx, dy]) => `M24 24l${dx * 25} ${dy * 25}`).join('');
            contents = `<path d="${path}" stroke="#e6dec2" stroke-width="21"/><path d="${path}" stroke="${network.has(i) ? '#9b9e93' : '#beb8a9'}" stroke-width="15"/><circle cx="24" cy="24" r="7.5" fill="#9b9e93"/><path d="${path}" stroke="#f7edcf" stroke-width="1.3" stroke-dasharray="5 4"/>`;
            if (t === 'station')
                contents += '<use href="#tile-station"/>';
        }
        else if (t === 'empty') {
            const variant = (i * 17) % 11;
            contents = `<rect x="2.5" y="2.5" width="43" height="43" rx="3" fill="${['#e4e4ca', '#e8e7d1', '#dddfbf', '#e2e3c7'][i % 4]}" opacity=".65"/>` +
                (variant < 3 ? '<path d="M8 28l11-5m-9 8l13-6m-9 8l12-6" stroke="#bac1a0" stroke-width="1"/>' : variant === 5 ? '<path d="M11 20v-4m0 4l3-3m18 11v-4" stroke="#a5b28c" stroke-width="1.4"/>' : '');
        }
        else {
            contents = `<rect x="3" y="4" width="42" height="40" rx="4" fill="${LAND[t].color}" opacity=".23"/><use href="#tile-${t}"/>`;
        }
        let overlay = '';
        if (t !== 'water' && layer === 'walk')
            overlay = c.served ? '<rect class="heat" width="48" height="48" fill="#26734c" opacity=".23"/><path d="M36 7l2 2 4-5" stroke="#28583b" fill="none" stroke-width="2"/>' : '<rect width="48" height="48" fill="url(#not-covered)"/>';
        if (t !== 'water' && layer === 'flood' && c.coastal)
            overlay = c.protected ? '<rect width="48" height="48" fill="#496d55" opacity=".23"/><path d="M36 7l2 2 4-5" stroke="#28583b" fill="none" stroke-width="2"/>' : '<rect width="48" height="48" fill="url(#flood-hatch)"/>';
        const attrs = interactive ? `data-cell="${i}" role="button" tabindex="${selected === i ? 0 : -1}" aria-pressed="${selected === i}" aria-label="${coordinate(i)} ${LAND[t].name}"` : '';
        return `<g transform="translate(${x * S} ${y * S})" ${attrs}><rect width="48" height="48" fill="transparent"/>${contents}${overlay}${roads.includes(i)?'<path d="m24 12 12 12-12 12-12-12z" fill="#fff5c6" stroke="#724a17" stroke-width="2.5"/><path d="M18 24h12" stroke="#724a17" stroke-width="3" stroke-dasharray="3 2"/>':''}${t === 'water' ? '' : '<path d="M48 0H0V48" fill="none" stroke="#a6af94" opacity=".46" stroke-width=".85"/>'}${selected === i ? '<rect x="1.7" y="1.7" width="44.6" height="44.6" rx="3" fill="#f8c25c" fill-opacity=".2" stroke="#9b651c" stroke-width="2.5" stroke-dasharray="6 2"/><path d="M1 12V1h11m24 0h11v11M1 36v11h11m24 0h11V36" fill="none" stroke="#755115" stroke-width="3"/>' : ''}<rect class="cell-hit" x="1" y="1" width="46" height="46" fill="transparent" pointer-events="all"/></g>`;
    }).join('');
    const bank = board.map((t, i) => {
        if (t === 'water')
            return '';
        const x = i % W * S, y = Math.floor(i / W) * S;
        return [[1, 0, 'M' + (x + 48) + ' ' + y + 'v48'], [0, 1, 'M' + x + ' ' + (y + 48) + 'h48'], [0, -1, 'M' + x + ' ' + y + 'h48']].filter(([dx, dy]) => board[i + dx + dy * W] === 'water').map(a => a[2]).join(' ');
    }).join(' ');
    const cols = Array.from({ length: W }, (_, x) => `<text x="${x * S + 24}" y="-7">${String.fromCharCode(65 + x)}</text>`).join('');
    const rows = Array.from({ length: H }, (_, y) => `<text x="-12" y="${y * S + 28}">${y + 1}</text>`).join('');
    return `<svg class="map-svg" viewBox="0 0 616 466" role="group" aria-label="河湾 12 列 9 行规划图"><defs>${definitions}
 <pattern id="ripples" width="35" height="22" patternUnits="userSpaceOnUse"><path d="M2 8q5-2 10 0t10 0m2 8q3-1 7 0" stroke="#c0d8c7" stroke-width="1.3" fill="none" opacity=".76"/></pattern>
 <pattern id="not-covered" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-1 1l3-3m-2 10l8-8" stroke="#695f4a" opacity=".32"/></pattern>
 <pattern id="flood-hatch" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#dd905b" opacity=".3"/><path d="M0 8l8-8" stroke="#a75f34" opacity=".65"/></pattern>
 <clipPath id="land-mask">${lands}</clipPath></defs>
 <rect x="0" y="0" width="616" height="466" fill="#eae9d7"/><g transform="translate(${ox} ${oy})"><rect width="576" height="432" fill="#8abcb3"/><rect width="576" height="432" fill="url(#ripples)"/>
 <g fill="#e0e2c6">${lands}</g><g clip-path="url(#land-mask)" fill="none" stroke="#afb899" opacity=".4">${Array.from({ length: 12 }, (_, n) => `<path d="M-40 ${65 + n * 10}Q135 ${-32 + n * 9} 269 ${25 + n * 10}T570 ${-30 + n * 9}M-30 ${345 + n * 9}Q115 ${282 + n * 9} 227 ${345 + n * 9}T530 ${326 + n * 8}"/>`).join('')}</g>
 <path d="${bank}" fill="none" stroke="#c7d4b6" stroke-width="12"/><path d="${bank}" fill="none" stroke="#f0dfb2" stroke-width="5"/>
 ${tiles}<g pointer-events="none" class="axis">${cols}${rows}</g>
 <g transform="translate(548 24)" fill="#375a52" pointer-events="none"><text y="-5" text-anchor="middle" font-size="11">N</text><path d="M0 0l-6 19 6-4 6 4z"/><path d="M0 0v15l6 4z" fill="#ecedd8"/></g>
 <g transform="translate(542 260) rotate(-84)" pointer-events="none" fill="#385f58" text-anchor="middle"><text letter-spacing="6" font-size="13">西 湾 水 道</text><text y="13" letter-spacing="1.7" font-size="7">WEST BAY ESTUARY</text></g>
 </g></svg>`;
}

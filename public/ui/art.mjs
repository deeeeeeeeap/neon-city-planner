// Original vector miniatures, all in a common 48 × 48 plot.
const house = (x, y, s = 1, roof = '#c66e50') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M2 19l15-7 16 8-15 8z" fill="#46543e" opacity=".17"/><path d="M5 11l13 4v10L5 20z" fill="#f3e4bf"/><path d="M18 15l10-6v10l-10 6z" fill="#cfb79a"/><path d="M2 11L12 2l11 4 8 4-13 8z" fill="${roof}"/><path d="M12 2l11 4 8 4-11-3z" fill="#e3a184"/><path d="M8 15l3 1v4l-3-1zm6 2l2 1v5l-2-1z" fill="#506866"/><path d="M21 17l3-2v4l-3 2z" fill="#526b6b"/></g>`;
const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="5" cy="10" rx="6" ry="2.5" fill="#556348" opacity=".18"/><path d="M3 6v5" stroke="#69704f" stroke-width="1.6"/><path d="M-2 4q-2-5 2-7 2-5 6-2 4 0 4 6 1 5-4 6-5 2-8-3" fill="#739578"/><path d="M0 1q-1-6 4-6 3-1 4 3" fill="#95ad7a"/></g>`;
const block = (x, y, h, w = 17, d = 10, roof = '#e4dfc8') => `<g transform="translate(${x} ${y})"><path d="M0 0l${w} 5 ${d} -5 -${w} -5z" fill="${roof}"/><path d="M0 0l${w} 5v${h}l-${w} -5z" fill="#ead8b8"/><path d="M${w} 5l${d}-5v${h}l-${d} 5z" fill="#b5b4a1"/>${Array.from({ length: Math.floor(h / 4) }, (_, i) => `<path d="M3 ${4 + i * 4}l${w - 6} 3m6 0l${d - 4} -3" stroke="#688080" stroke-width="1.7" stroke-dasharray="2.4 1.7"/>`).join('')}</g>`;
export const miniatures = {
    home: house(1, 10, .88) + house(18, 18, .85, '#b8805c') + tree(37, 9, .66),
    midrise: block(3, 13, 20, 18, 9, '#d59771') + block(21, 18, 16, 13, 8, '#c58d68') + tree(4, 32, .58),
    market: block(4, 19, 12, 27, 12, '#d3aa5d') + '<path d="M3 23l27 7v4L3 27z" fill="#c37449"/><path d="M5 24l23 6" stroke="#ffe1aa" stroke-width="4" stroke-dasharray="3 3"/><path d="M9 18l15 4 8-4-14-4z" fill="#edcd8a"/>',
    works: block(2, 22, 10, 24, 15, '#a9a7b8') + '<path d="M3 22v-7l7 4v-6l7 4v-6l9 7v10z" fill="#b4a8a0"/><path d="M30 17l1-14h4l2 16z" fill="#9b806f"/><path d="M31 6h4m-4 4h5" stroke="#eed9bf" stroke-width="2.3"/>',
    service: block(4, 16, 14, 25, 12, '#92b5be') + '<path d="M5 15l12-9 23 6-11 9z" fill="#7e9da9"/><path d="M17 6l23 6-5-6-15-4z" fill="#abc3c6"/><path d="M13 21l7 2v9l-7-2z" fill="#59757b"/>' + tree(38, 26, .62),
    green: '<path d="M2 32q10-15 18-12t24-12v5Q28 29 18 25T3 37" fill="#e6d4a7"/><path d="M16 31q4-8 11-5t12-1q0 7-10 9t-13-3" fill="#82ae9e"/>' + tree(6, 16, .85) + tree(22, 10, .70) + tree(31, 14, .75) + tree(8, 32, .62),
    road: '<path d="M0 30l46-18" stroke="#aaa69b" stroke-width="14"/><path d="M0 30l46-18" stroke="#fff4cd" stroke-width="1.3" stroke-dasharray="5 4"/>',
    station: block(2, 16, 15, 27, 13, '#91a4a0') + '<path d="M0 16l14-8 30 5-14 9z" fill="#537c73"/><path d="M14 9l29 5M10 12l29 5" stroke="#a4b9a5" stroke-width="1.3"/><path d="M7 23l14 4v7L7 30z" fill="#465e59"/>',
    clear: '<path d="M7 31l23-20 7 6-23 21z" fill="#a16f56"/><path d="M22 10l6-5 13 12-6 6z" fill="#6d7470"/>',
    empty: '<path d="M6 31l11-6 22 3-12 7z" fill="#b7bd96"/>', water: '<path d="M3 19q6-5 12 0t12 0t12 0M9 28q6-5 12 0t12 0" fill="none" stroke="#6a9f9b" stroke-width="2"/>'
};
export function miniature(type) { return `<svg aria-hidden="true" viewBox="0 0 48 48">${miniatures[type] || ''}</svg>`; }
export const logo = '<svg viewBox="0 0 42 42" aria-hidden="true"><path d="M3 28l17 9 19-11-17-9z" fill="#83ab91"/><path d="M4 23l16 9 18-10-16-9z" fill="#bfca98"/><path d="M4 17l16 9 18-10-16-9z" fill="#39715c"/><path d="M12 13l9 5 9-5-9-5z" fill="#d8dfb4"/><path d="M12 13v5l9 5v-5z" fill="#f2e8bd"/></svg>';

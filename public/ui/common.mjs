// 前端通用工具函数、矢量图标与 CSV 防注入导出
import { LAND, ALL_METRICS } from '../model/catalog.mjs';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const icons = {
    map: '<path d="m3 5 5-2 6 2 5-2v13l-5 2-6-2-5 2zM8 3v13m6-11v13"/>',
    people: '<circle cx="8" cy="7" r="3"/><path d="M2 18v-2a6 6 0 0 1 12 0v2m0-14a3 3 0 0 1 0 6m2 2q4 1 4 6"/>',
    wallet: '<path d="M3 6h15v12H3zM3 6l12-4v4m0 4h5v5h-5z"/>',
    walk: '<circle cx="13" cy="4" r="2"/><path d="m7 12 2-5 4 1 2 4 4 1M10 11l4 4 1 5M10 12l-2 5-4 3"/>',
    work: '<rect x="2" y="7" width="17" height="12" rx="2"/><path d="M7 7V4h7v3M2 11q8 5 17 0m-10 1v3h3v-3"/>',
    water: '<path d="M2 11q3-3 6 0t6 0t6 0M2 16q3-3 6 0t6 0t6 0M5 6q3-3 6 0t6 0"/>',
    layers: '<path d="m2 7 9-5 9 5-9 5zM2 11l9 5 9-5M2 15l9 5 9-5"/>',
    room: '<path d="M3 3h16v12H3zM11 15v4m-5 2 5-3 5 3"/>',
    book: '<path d="M2 4q4-2 9 1 5-3 9-1v13q-4-2-9 1-5-3-9-1zM11 5v13"/>',
    swap: '<path d="M3 7h14l-4-4m5 12H4l4 4"/>',
    undo: '<path d="M8 3 3 8l5 5M4 8h8a6 6 0 0 1 0 12"/>',
    arrow: '<path d="M3 11h15m-6-6 6 6-6 6"/>',
    pin: '<path d="M17 9c0 4-6 11-6 11S5 13 5 9a6 6 0 0 1 12 0z"/><circle cx="11" cy="9" r="2"/>',
    list: '<path d="M8 5h12M8 11h12M8 17h12M2 5h2m-2 6h2m-2 6h2"/>',
    target: '<circle cx="11" cy="11" r="8"/><circle cx="11" cy="11" r="4"/><path d="m11 11 8-8"/>',
    save: '<path d="M3 3h13l3 3v13H3zM7 3v6h8V3M7 19v-6h8v6"/>',
    plus: '<path d="M11 4v14M4 11h14"/>',
    minus: '<path d="M4 11h14"/>',
    close: '<path d="m5 5 12 12M17 5 5 17"/>',
    bulb: '<path d="M8 15c0-3-3-3-3-7a6 6 0 0 1 12 0c0 4-3 4-3 7zM8 18h6"/>',
    chart: '<path d="M3 3v16h17M6 14l4-5 4 2 5-7"/>',
    flag: '<path d="M4 20V3q4-3 8 0t7 0v10q-3 3-7 0t-8 0"/>',
    compare: '<rect x="2" y="4" width="7" height="14" rx="1"/><rect x="13" y="4" width="7" height="14" rx="1"/><path d="M11 3v16"/>',
    qr: '<rect x="3" y="3" width="6" height="6"/><rect x="13" y="3" width="6" height="6"/><rect x="3" y="13" width="6" height="6"/><path d="M13 13h2v2h-2zm4 0h2v2h-2zm-2 2h2v2h-2zm2 2h2v2h-2zm-4 0h2v2h-2z"/>',
    lock: '<rect x="4" y="10" width="14" height="9" rx="2"/><path d="M7 10V7a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2 11s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="11" cy="11" r="2.5"/>',
    alert: '<path d="M11 3 2 19h18zM11 9v4m0 3h.01"/>'
};

export const icon = k => '<svg viewBox="0 0 22 22" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[k] || '') + '</svg>';
export const metricIcons = { budget: 'wallet', population: 'people', access: 'walk', jobs: 'work', risk: 'water', displaced: 'alert', nuisance: 'alert' };
export const fmt = n => Number(n ?? 0).toLocaleString('zh-CN');
export const diff = n => n > 0 ? '+' + fmt(n) : n < 0 ? '−' + fmt(-n) : '持平';
export const value = (m, key) => fmt(m?.[key] ?? 0) + (ALL_METRICS[key]?.unit || '');
export const landName = t => LAND[t].name;

export function uuid() {
    if (globalThis.crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = b[6] & 15 | 64;
    b[8] = b[8] & 63 | 128;
    return [...b].map((v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0')).join('');
}

export function csvDownload(name, rows) {
    const csv = '\uFEFF' + rows.map(row => row.map(cell => {
        let t = String(cell ?? '');
        // 防止表格软件将用户文本解析为公式执行
        if (/^\s*[=+@-]/.test(t)) t = "'" + t;
        return '"' + t.replaceAll('"', '""') + '"';
    }).join(',')).join('\r\n');
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.href = url;
    a.download = name + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

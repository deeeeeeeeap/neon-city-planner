export class Problem extends Error {
    constructor(status, message) { super(message); this.status = status; }
}
export const reject = (status, message) => { throw new Problem(status, message); };
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
export function field(value, min, max, name) {
    if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max)
        reject(400, name + '应为 ' + min + ' 至 ' + max + ' 个字符。');
    return value.trim();
}
export async function readBody(req) {
    if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
        reject(415, '请使用 JSON 提交。');
    const origin = req.headers.get('origin');
    if (origin && origin !== new URL(req.url).origin)
        reject(403, '请从本课堂页面提交。');
    const reader = req.body?.getReader();
    if (!reader)
        reject(400, '缺少请求内容。');
    const parts = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done)
            break;
        size += value.byteLength;
        if (size > 16384) {
            await reader.cancel();
            reject(413, '提交内容过长，请缩短后重试。');
        }
        parts.push(value);
    }
    let data;
    try {
        data = JSON.parse(await new Blob(parts).text());
    }
    catch {
        reject(400, '请求不是有效 JSON。');
    }
    if (!data || Array.isArray(data) || typeof data !== 'object')
        reject(400, '请求应为 JSON 对象。');
    return data;
}

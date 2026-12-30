// Write only. Only cumulative, typed game counters go into D1. Never store a
// request's headers, body, IP, referrer, URL, pictures, notes or account data.
const reply = status => new Response(null, {
  status,
  headers: { 'Cache-Control':'no-store', 'X-Robots-Tag':'noindex', 'Allow':'POST',
    'X-Mara-River-Entries':'1', 'X-Mara-Hunt-Entry':'1', 'X-Mara-Elephant-Entry':'1',
    'X-Mara-Wildlife-Entry':'1' }
});
const channels = new Set(['YC','X','Direct / unknown','Website','Instagram','LinkedIn','Other']);
const entries = new Set(['none','begin','resume','scene','explore','river-photo','river-link','hunt','elephants','wildlife']);
const bits = ['qa','ready','failed','spotted','night','balloon','river','crossing'];
const keys = new Set(['id','v','source','entry','seconds','lenses','photos',...bits]);
const natural = (x,limit) => Number.isSafeInteger(x) && x >= 0 && x <= limit;
export function valid(v) {
  if (!v || v.v !== 1 || typeof v.id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v.id) ||
      !channels.has(v.source) || !entries.has(v.entry) ||
      Object.keys(v).some(k=>!keys.has(k)) ||
      !bits.every(k=>natural(v[k],1)) || !natural(v.seconds,86400) ||
      !natural(v.lenses,9999) || !natural(v.photos,9999)) return false;
  if ((v.spotted && !v.lenses) || (v.crossing && !v.river)) return false;
  return v.entry === 'none'
    ? !(v.seconds || v.lenses || v.spotted || v.photos || v.night || v.balloon || v.river || v.crossing)
    : v.ready === 1;
}

const sql = `INSERT INTO sessions
  (id,source,qa,ready,failed,entry,seconds,lenses,spotted,photos,night,balloon,river,crossing)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET
    last_seen = unixepoch(),
    ready = max(ready,excluded.ready),
    failed = max(failed,excluded.failed),
    entry = CASE WHEN entry='none' THEN excluded.entry ELSE entry END,
    seconds = max(seconds,excluded.seconds),
    lenses = max(lenses,excluded.lenses),
    spotted = max(spotted,excluded.spotted),
    photos = max(photos,excluded.photos),
    night = max(night,excluded.night),
    balloon = max(balloon,excluded.balloon),
    river = max(river,excluded.river),
    crossing = max(crossing,excluded.crossing)
  WHERE qa=excluded.qa AND source=excluded.source AND
    (ready<excluded.ready OR failed<excluded.failed OR
     (entry='none' AND excluded.entry!='none') OR seconds<excluded.seconds OR
     lenses<excluded.lenses OR spotted<excluded.spotted OR photos<excluded.photos OR
     night<excluded.night OR balloon<excluded.balloon OR river<excluded.river OR crossing<excluded.crossing)`;

export async function onRequest({request,env}) {
  if (request.method !== 'POST') return reply(405);
  const url = new URL(request.url);
  const h = request.headers;
  if (h.get('Origin') !== url.origin || (h.has('Sec-Fetch-Site') && h.get('Sec-Fetch-Site') !== 'same-origin')) return reply(403);
  if (h.get('DNT') === '1' || h.get('Sec-GPC') === '1') return reply(204);
  if (h.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
  if (h.has('Content-Encoding') || Number(h.get('Content-Length')) > 1024) return reply(413);
  let data;
  try {
    const reader = request.body.getReader();
    let total = 0;
    const parts = [];
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if ((total += value.byteLength) > 1024) { reader.cancel().catch(()=>{}); return reply(413); }
      parts.push(value);
    }
    data = JSON.parse(await new Blob(parts).text());
  } catch { return reply(400); }
  if (!valid(data)) return reply(400);
  if (!data.qa && (url.hostname !== 'ishita.space' ||
      /bot\b|crawler|spider|HeadlessChrome|preview\b|^curl\//i.test(h.get('User-Agent')||'') ||
      request.cf?.botManagement?.verifiedBot)) return reply(204);
  if (!env.MARA) return reply(503);
  try {
    const v=data;
    await env.MARA.prepare(sql).bind(v.id,v.source,v.qa,v.ready,v.failed,v.entry,v.seconds,
      v.lenses,v.spotted,v.photos,v.night,v.balloon,v.river,v.crossing).run();
    return reply(204);
  } catch { return reply(503); }
}

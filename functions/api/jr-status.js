// Cloudflare Pages Function: GET /api/jr-status
// JR北海道公式運行情報（道東: senku_04.json / 道北: senku_05.json）を中継します。

function stripBom(text) {
  return text.replace(/^\uFEFF/, '');
}

function formatJstNow() {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export async function onRequestGet() {
  const sourceUrl = 'https://www3.jrhokkaido.co.jp/webunkou/';
  const url04 = 'https://www3.jrhokkaido.co.jp/webunkou/json/senku/senku_04.json';
  const url05 = 'https://www3.jrhokkaido.co.jp/webunkou/json/senku/senku_05.json';

  const fetchOpts = {
    headers: {
      'User-Agent': 'Mozilla/5.0 HokkaidoRailRadar/1.0',
      Accept: 'application/json'
    },
    cf: {
      cacheTtl: 60,
      cacheEverything: true
    }
  };

  try {
    const [res04, res05] = await Promise.all([fetch(url04, fetchOpts), fetch(url05, fetchOpts)]);
    if (!res04.ok || !res05.ok) {
      throw new Error(`JR Hokkaido upstream error: ${res04.status} / ${res05.status}`);
    }

    const [txt04, txt05] = await Promise.all([res04.text(), res05.text()]);
    const j04 = JSON.parse(stripBom(txt04));
    const j05 = JSON.parse(stripBom(txt05));

    const payload = {
      ok: true,
      fetchedAt: formatJstNow(),
      officialTime: j05.time || j04.time || '',
      sourceUrl,
      doto: j04.today || {},
      dohoku: j05.today || {}
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60'
      }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        fetchedAt: formatJstNow(),
        error: err?.message || 'Unknown error',
        sourceUrl
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      }
    );
  }
}

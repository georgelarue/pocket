// Accès à Supabase (RPC + storage). Aucune dépendance.
const api = (() => {
  const { url, key } = window.CFG;
  const JSON_HEADERS = { apikey: key, 'Content-Type': 'application/json' };

  async function rpc(fn, args = {}) {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(args) });
    if (!r.ok) throw new Error(`Erreur serveur (${r.status})`);
    return r.json();
  }

  async function upload(token, index, file) {
    const r = await fetch(`${url}/storage/v1/object/bags/${token}/${index}`, {
      method: 'POST',
      headers: { apikey: key, 'x-upsert': 'false', 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!r.ok) throw new Error(`Envoi refusé (${r.status})`);
  }

  async function sign(token, index, name, asDownload, ttl = 600) {
    const r = await fetch(`${url}/storage/v1/object/sign/bags/${token}/${index}`, {
      method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ expiresIn: ttl }),
    });
    if (!r.ok) throw new Error('sign');
    const { signedURL } = await r.json();
    return `${url}/storage/v1${signedURL}${asDownload ? '&download=' + encodeURIComponent(name) : ''}`;
  }

  const fmt = n => (n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' Ko' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' Mo');

  return { rpc, upload, sign, fmt };
})();

export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch('/api' + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const data = r.headers.get('content-type')?.includes('json') ? await r.json() : null;
  if (!r.ok) { const e = new Error(data?.erreur || 'Erreur'); e.status = r.status; e.data = data; throw e; }
  return data;
}
export const fmtDate = (d) => d ? new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : '';
export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('fr-FR') : '';
export const fmtTel = (t) => t ? t.replace(/^\+225(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, '+225 $1 $2 $3 $4 $5') : '';
export const today = () => new Date().toISOString().slice(0, 10);

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate } from '../api.js';
const Bars = ({ rows, k, v }) => { const m = Math.max(1, ...rows.map((r) => r.n)); return <div className="bars">{rows.map((r) => <div key={r[k]}><span style={{ width: 110 }}>{r[k]}</span><i style={{ width: `${(r.n / m) * 55}%` }} /> {r.n}</div>)}</div>; };
export default function Dashboard() {
  const [s, setS] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('/stats').then(setS).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="err">{err}</div>; if (!s) return <p>Chargement…</p>;
  const K = ({ n, t, warn }) => <div className={'kpi' + (warn ? ' warn' : '')}><b>{n}</b><span>{t}</span></div>;
  return (<>
    <h1>Tableau de bord</h1>
    <div className="grid">
      <K n={s.personnes} t="Personnes enregistrées" /><K n={s.membres_eden} t="Membres du Centre EDEN" /><K n={s.visites} t="Visites enregistrées" />
      <K n={s.jamais_suivis} t="Jamais suivies" warn={s.jamais_suivis > 0} /><K n={s.sans_tel} t="Sans numéro de téléphone" warn={s.sans_tel > 0} />
      <K n={s.suivis_mois} t="Suivis ce mois-ci" /><K n={s.appel_ok} t="Appels autorisés" /><K n={s.whatsapp_ok} t="WhatsApp autorisés" />
    </div>
    <div className="actions"><Link className="btn" to="/nouveau">+ Enregistrer un visiteur</Link><Link className="btn sec" to="/relances">Voir les relances</Link>
      <a className="btn sec" href="/api/export/visiteurs.xlsx">Exporter en Excel</a></div>
    <div className="row" style={{ marginTop: 16 }}>
      <div className="card"><h2>Visites par mois</h2><Bars rows={s.par_mois} k="mois" /></div>
      <div className="card"><h2>Statut des personnes</h2><Bars rows={s.par_statut} k="statut" /><h2 style={{ marginTop: 16 }}>Origine</h2><Bars rows={s.par_origine} k="origine" /></div>
      <div className="card"><h2>Derniers dimanches</h2><table><tbody>{s.derniers_dimanches.map((d) => <tr key={d.date_visite}><td>{fmtDate(d.date_visite)}</td><td>{d.n} visite(s)</td></tr>)}</tbody></table></div>
    </div></>);
}

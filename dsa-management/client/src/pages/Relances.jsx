import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, fmtTel } from '../api.js';
export default function Relances() {
  const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('/a-relancer').then(setRows).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="err">{err}</div>; if (!rows) return <p>Chargement…</p>;
  return (<><h1>À relancer ({rows.length})</h1><p className="muted">Personnes jamais suivies ou dont la date de relance est dépassée.</p>
    <div className="card scroll"><table><thead><tr><th>Nom</th><th>Téléphone</th><th>Statut</th><th>Confiée à</th><th>Relance prévue</th><th>Contact</th></tr></thead>
      <tbody>{rows.map((v) => <tr key={v.id}><td><Link to={'/visiteur/' + v.id}>{v.nom} {v.prenoms}</Link></td><td>{fmtTel(v.telephone) || <span className="tag or">manquant</span>}</td>
        <td><span className="tag">{v.statut}</span></td><td>{v.confie_a}</td><td>{v.prochaine_relance ? fmtDate(v.prochaine_relance) : 'jamais suivie'}</td>
        <td>{v.appel_autorise && <span className="tag ok">appel</span>} {v.whatsapp_autorise && <span className="tag ok">WhatsApp</span>}</td></tr>)}</tbody></table></div></>);
}

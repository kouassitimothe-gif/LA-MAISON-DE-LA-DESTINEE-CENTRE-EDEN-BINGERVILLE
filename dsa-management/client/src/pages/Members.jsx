import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, fmtTel } from '../api.js';
import Alphabet from '../components/Alphabet.jsx';
export default function Members() {
  const [rows, setRows] = useState([]); const [s, setS] = useState(''); const [lettre, setLettre] = useState(''); const [err, setErr] = useState('');
  const load = useCallback(() => { const p = new URLSearchParams({ membres: '1' }); if (s) p.set('q', s); if (lettre) p.set('lettre', lettre);
    return api('/visiteurs?' + p).then(setRows).catch((e) => setErr(e.message)); }, [s, lettre]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  return (<><h1>Membres du Centre EDEN <span className="tag ok">{rows.length}</span></h1>
    <p className="muted">Les personnes qui ont décidé de faire du Centre EDEN Bingerville leur église. Pour ajouter quelqu'un : ouvrez sa fiche, ou utilisez « Basculer » dans le répertoire.</p>
    <div className="toolbar"><input placeholder="Rechercher un membre : nom ou numéro…" value={s} onChange={(e) => setS(e.target.value)} /></div>
    <Alphabet value={lettre} onChange={setLettre} />{err && <div className="err">{err}</div>}
    <div className="card scroll"><table><thead><tr><th>Nom</th><th>Téléphone</th><th>Quartier</th><th>Membre depuis</th><th>Confiée à</th></tr></thead>
      <tbody>{rows.map((v) => <tr key={v.id}><td><Link to={'/visiteur/' + v.id}><b>{v.nom}</b> {v.prenoms}</Link></td><td>{fmtTel(v.telephone) || <span className="tag or">manquant</span>}</td>
        <td>{v.quartier}</td><td>{fmtDate(v.date_adhesion)}</td><td>{v.confie_a}</td></tr>)}
        {rows.length === 0 && <tr><td colSpan="5" className="muted">Aucun membre pour le moment.</td></tr>}</tbody></table></div></>);
}

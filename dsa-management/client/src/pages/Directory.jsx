import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, fmtTel } from '../api.js';
import Alphabet from '../components/Alphabet.jsx';
export default function Directory() {
  const [rows, setRows] = useState([]); const [s, setS] = useState(''); const [statut, setStatut] = useState(''); const [sans, setSans] = useState(false);
  const [lettre, setLettre] = useState(''); const [err, setErr] = useState(''); const [ask, setAsk] = useState(null); const [msg, setMsg] = useState('');
  const load = useCallback(() => {
    const p = new URLSearchParams(); if (s) p.set('q', s); if (statut) p.set('statut', statut); if (sans) p.set('sans_tel', '1'); if (lettre) p.set('lettre', lettre);
    return api('/visiteurs?' + p).then(setRows).catch((e) => setErr(e.message));
  }, [s, statut, sans, lettre]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const basculer = async (v) => { setErr(''); try { await api(`/visiteurs/${v.id}/adhesion`, { method: 'POST', body: {} }); setAsk(null); setMsg(`${v.nom} ${v.prenoms} est maintenant membre du Centre EDEN.`); load(); } catch (x) { setErr(x.message); } };
  return (<><h1>Répertoire des visiteurs</h1>
    <div className="toolbar">
      <input placeholder="Rechercher : nom, téléphone, code…" value={s} onChange={(e) => setS(e.target.value)} />
      <select value={statut} onChange={(e) => setStatut(e.target.value)}><option value="">Tous les statuts</option>{['Nouveau', 'En suivi', 'Intégré', 'Injoignable', 'Pas de contact', 'Archivé'].map((x) => <option key={x}>{x}</option>)}</select>
      <div className="check"><input type="checkbox" id="st" checked={sans} onChange={(e) => setSans(e.target.checked)} /><label htmlFor="st" style={{ margin: 0 }}>Sans téléphone</label></div>
    </div>
    <Alphabet value={lettre} onChange={setLettre} />
    {msg && <div className="okmsg">{msg}</div>}{err && <div className="err">{err}</div>}
    <div className="card scroll"><p className="muted" style={{ margin: '0 0 8px' }}>{rows.length} résultat(s) · ordre alphabétique</p>
      <table><thead><tr><th>Nom</th><th>Code</th><th>Téléphone</th><th>Statut</th><th>Dernière visite</th><th>Confiée à</th><th>Suivis</th><th>Contact</th><th>Centre EDEN</th></tr></thead>
        <tbody>{rows.map((v) => <tr key={v.id}>
          <td><Link to={'/visiteur/' + v.id}><b>{v.nom}</b> {v.prenoms}</Link></td><td>{v.code_visiteur}</td>
          <td>{fmtTel(v.telephone) || <span className="tag or">manquant</span>}</td><td><span className="tag">{v.statut}</span></td>
          <td>{fmtDate(v.derniere_visite)}</td><td>{v.confie_a}</td><td>{v.nb_suivis}</td>
          <td>{v.appel_autorise && <span className="tag ok">appel</span>} {v.whatsapp_autorise && <span className="tag ok">WhatsApp</span>}</td>
          <td>{v.date_adhesion ? <span className="tag ok">Membre</span> : ask === v.id
            ? <span>Confirmer ? <button className="btn" onClick={() => basculer(v)}>Oui</button> <button className="btn sec" onClick={() => setAsk(null)}>Non</button></span>
            : <button className="btn sec" onClick={() => setAsk(v.id)}>Basculer</button>}</td></tr>)}</tbody></table></div></>);
}

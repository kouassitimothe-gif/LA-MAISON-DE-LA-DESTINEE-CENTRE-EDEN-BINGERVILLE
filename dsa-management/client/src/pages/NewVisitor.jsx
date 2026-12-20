import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, today } from '../api.js';
const init = { nom: '', prenoms: '', telephone: '', quartier: '', date_visite: today(), personne_invitation: '', confie_a: '', sujet_priere: '', consentement_appel: false, consentement_whatsapp: false };
export default function NewVisitor() {
  const [f, setF] = useState(init); const [err, setErr] = useState(''); const [dups, setDups] = useState(null); const nav = useNavigate();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const send = async (forcer) => { setErr('');
    try { const v = await api('/visiteurs', { method: 'POST', body: { ...f, forcer } }); nav('/visiteur/' + v.id); }
    catch (x) { if (x.status === 409 && x.data?.doublons) setDups(x.data.doublons); else setErr(x.message); } };
  return (<><h1>Nouveau visiteur</h1>
    <form className="card" onSubmit={(e) => { e.preventDefault(); setDups(null); send(false); }}>
      <div className="row">
        <div><label>Nom *</label><input value={f.nom} onChange={set('nom')} required /></div>
        <div><label>Prénoms</label><input value={f.prenoms} onChange={set('prenoms')} /></div>
        <div><label>Téléphone</label><input value={f.telephone} onChange={set('telephone')} placeholder="07 XX XX XX XX" inputMode="tel" /></div>
        <div><label>Quartier de résidence</label><input value={f.quartier} onChange={set('quartier')} placeholder="Ex. Bingerville, Cocody…" /></div>
        <div><label>Date de visite</label><input type="date" value={f.date_visite} onChange={set('date_visite')} required /></div>
        <div><label>Invité(e) par</label><input value={f.personne_invitation} onChange={set('personne_invitation')} /></div>
        <div><label>Confiée à</label><input value={f.confie_a} onChange={set('confie_a')} /></div>
      </div>
      <label>Sujet de prière / note</label><textarea value={f.sujet_priere} onChange={set('sujet_priere')} />
      <h2 style={{ marginTop: 16 }}>Autorisations de contact (facultatif)</h2>
      <div className="check"><input type="checkbox" id="a" checked={f.consentement_appel} onChange={set('consentement_appel')} /><label htmlFor="a" style={{ margin: 0 }}>La personne accepte d'être contactée par téléphone.</label></div>
      <div className="check"><input type="checkbox" id="w" checked={f.consentement_whatsapp} onChange={set('consentement_whatsapp')} /><label htmlFor="w" style={{ margin: 0 }}>La personne accepte de recevoir des messages WhatsApp.</label></div>
      <p className="muted" style={{ fontSize: 12 }}>La fiche peut être créée sans consentement. Sans accord, aucun appel ni message ne pourra être enregistré.</p>
      {err && <div className="err">{err}</div>}
      {dups && <div className="warnbox"><b>Cette personne existe peut-être déjà :</b>
        <ul>{dups.map((d) => <li key={d.id}><Link to={'/visiteur/' + d.id}>{d.code_visiteur} – {d.nom} {d.prenoms}</Link></li>)}</ul>
        Ouvrez la fiche pour y ajouter une nouvelle visite, ou <button type="button" className="btn sec" onClick={() => send(true)}>c'est bien une autre personne</button></div>}
      <div className="actions"><button className="btn">Enregistrer le visiteur</button></div>
    </form></>);
}

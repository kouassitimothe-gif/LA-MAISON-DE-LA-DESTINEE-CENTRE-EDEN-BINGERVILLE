import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { api, fmtDate, fmtDateTime, fmtTel, today } from '../api.js';
const STATUTS = ['Nouveau', 'En suivi', 'Intégré', 'Injoignable', 'Pas de contact', 'Archivé'];
const CANAUX = ['Appel', 'WhatsApp', 'SMS', 'Visite à domicile', "Dimanche à l'église"];
const RESULTATS = ['', 'Joint', 'Injoignable', 'Message laissé', 'Rappeler', 'Intéressé', "Intégré à l'église", 'Refus', 'Numéro erroné'];
export default function VisitorPage() {
  const { id } = useParams(); const [v, setV] = useState(null); const [ed, setEd] = useState(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [suivi, setSuivi] = useState({ canal: 'Appel', resultat: 'Joint', prochaine_relance: '', observations: '' });
  const [adh, setAdh] = useState(today());
  const [visite, setVisite] = useState({ date_visite: today(), observations: '' });
  const load = useCallback(() => api('/visiteurs/' + id).then((d) => { setV(d); setEd({ ...d, telephone: d.telephone ? fmtTel(d.telephone) : '' }); }).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, ok) => { setErr(''); setMsg(''); try { await fn(); setMsg(ok); await load(); } catch (x) { setErr(x.message); } };
  if (!v) return err ? <div className="err">{err}</div> : <p>Chargement…</p>;
  const f = (k) => ({ value: ed[k] ?? '', onChange: (e) => setEd({ ...ed, [k]: e.target.value }) });
  return (<>
    <h1>{v.nom} {v.prenoms} <span className="tag">{v.code_visiteur}</span></h1>
    {msg && <div className="okmsg">{msg}</div>}{err && <div className="err">{err}</div>}
    <div className="card" style={{ borderLeft: '5px solid var(--dore)' }}><h2>Centre EDEN</h2>
      {v.date_adhesion
        ? <><span className="tag ok">Membre du Centre EDEN depuis le {fmtDate(v.date_adhesion)}</span>
            <div className="actions"><button className="btn sec" onClick={() => run(() => api(`/visiteurs/${id}/adhesion`, { method: 'DELETE' }), 'Retirée des membres du Centre EDEN.')}>Retirer des membres</button></div></>
        : <><p style={{ margin: '0 0 8px' }}>Cette personne a décidé de prendre le Centre EDEN comme son église ?</p>
            <div className="row" style={{ alignItems: 'end' }}><div><label>Date d'adhésion</label><input type="date" value={adh} onChange={(e) => setAdh(e.target.value)} /></div>
              <div><button className="btn" onClick={() => run(() => api(`/visiteurs/${id}/adhesion`, { method: 'POST', body: { date_adhesion: adh } }), 'Bienvenue ! La personne est maintenant membre du Centre EDEN.')}>Basculer dans les membres EDEN</button></div></div></>}
    </div>
    {v.a_verifier && <div className="warnbox"><b>À vérifier :</b> {v.a_verifier}</div>}
    <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => api('/visiteurs/' + id, { method: 'PUT', body: ed }), 'Fiche enregistrée.'); }}>
      <h2>Identité et coordonnées</h2>
      <div className="row"><div><label>Nom</label><input {...f('nom')} required /></div><div><label>Prénoms</label><input {...f('prenoms')} /></div>
        <div><label>Téléphone</label><input {...f('telephone')} placeholder="07 XX XX XX XX" inputMode="tel" /></div><div><label>Quartier</label><input {...f('quartier')} /></div>
        <div><label>Invité(e) par</label><input {...f('personne_invitation')} /></div><div><label>Confiée à</label><input {...f('confie_a')} /></div>
        <div><label>Statut</label><select {...f('statut')}>{STATUTS.map((s) => <option key={s}>{s}</option>)}</select></div></div>
      <label>Sujet de prière / note</label><textarea {...f('sujet_priere')} />
      <label>Points à vérifier (effacer une fois traités)</label><textarea {...f('a_verifier')} />
      <div className="actions"><button className="btn">Enregistrer la fiche</button></div>
    </form>

    <div className="card"><h2>Autorisations de contact</h2>
      <div className="row">{[['appel', 'Appels téléphoniques', v.appel_autorise], ['whatsapp', 'Messages WhatsApp', v.whatsapp_autorise]].map(([t, l, ok]) => (
        <div key={t}><b>{l} :</b> <span className={'tag ' + (ok ? 'ok' : 'ko')}>{ok ? 'autorisé' : 'non autorisé'}</span>
          <div className="actions" style={{ marginTop: 8 }}>
            {!ok && <button className="btn sec" onClick={() => run(() => api(`/visiteurs/${id}/consentements`, { method: 'POST', body: { type_contact: t, accorde: true, source: 'Oral' } }), 'Autorisation enregistrée.')}>Enregistrer l'accord</button>}
            {ok && <button className="btn sec" onClick={() => run(() => api(`/visiteurs/${id}/consentements`, { method: 'POST', body: { type_contact: t, accorde: false, source: 'Retrait' } }), 'Retrait enregistré.')}>Retirer l'accord</button>}
          </div></div>))}</div>
      {v.consentements.length > 0 && <details style={{ marginTop: 10 }}><summary>Historique des autorisations</summary><table><tbody>{v.consentements.map((c) => <tr key={c.id}><td>{fmtDate(c.date_autorisation)}</td><td>{c.type_contact}</td><td>{c.accorde ? 'accordé' : 'retiré'}</td><td>{c.source}</td><td>{c.agent}</td></tr>)}</tbody></table></details>}
    </div>

    <div className="card"><h2>Suivis ({v.suivis.length})</h2>
      <form onSubmit={(e) => { e.preventDefault(); run(() => api(`/visiteurs/${id}/suivis`, { method: 'POST', body: suivi }), 'Suivi enregistré.'); }}>
        <div className="row"><div><label>Canal</label><select value={suivi.canal} onChange={(e) => setSuivi({ ...suivi, canal: e.target.value })}>{CANAUX.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Résultat</label><select value={suivi.resultat} onChange={(e) => setSuivi({ ...suivi, resultat: e.target.value })}>{RESULTATS.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label>Prochaine relance</label><input type="date" value={suivi.prochaine_relance} onChange={(e) => setSuivi({ ...suivi, prochaine_relance: e.target.value })} /></div></div>
        <label>Observations</label><textarea value={suivi.observations} onChange={(e) => setSuivi({ ...suivi, observations: e.target.value })} />
        <div className="actions"><button className="btn">Ajouter le suivi</button></div></form>
      <div className="scroll"><table style={{ marginTop: 12 }} className="keep"><thead><tr><th>Date</th><th>Canal</th><th>Résultat</th><th>Relance</th><th>Agent</th><th>Notes</th></tr></thead>
        <tbody>{v.suivis.map((s) => <tr key={s.id}><td>{fmtDateTime(s.date_suivi)}</td><td>{s.canal}</td><td>{s.resultat}</td><td>{fmtDate(s.prochaine_relance)}</td><td>{s.agent}</td><td>{s.observations}</td></tr>)}</tbody></table></div></div>

    <div className="card"><h2>Visites à l'église ({v.visites.length})</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => api(`/visiteurs/${id}/visites`, { method: 'POST', body: visite }), 'Nouvelle visite ajoutée.'); }}>
        <div><label>Date</label><input type="date" value={visite.date_visite} onChange={(e) => setVisite({ ...visite, date_visite: e.target.value })} required /></div>
        <div><label>Observations</label><input value={visite.observations} onChange={(e) => setVisite({ ...visite, observations: e.target.value })} /></div>
        <div style={{ alignSelf: 'end' }}><button className="btn">Ajouter une visite</button></div></form>
      <table className="keep" style={{ marginTop: 12 }}><tbody>{v.visites.map((x) => <tr key={x.id}><td>{fmtDate(x.date_visite)}</td><td>{x.observations}</td><td className="muted">{x.source}</td></tr>)}</tbody></table></div></>);
}

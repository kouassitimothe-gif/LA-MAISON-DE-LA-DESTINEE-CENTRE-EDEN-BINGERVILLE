import React, { useEffect, useState, useCallback } from 'react';
import { api, fmtDateTime } from '../api.js';
export default function Users({ me }) {
  const [rows, setRows] = useState([]); const [f, setF] = useState({ nom_complet: '', email: '', role: 'agent', mot_de_passe: '' }); const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [log, setLog] = useState(null);
  const load = useCallback(() => api('/utilisateurs').then(setRows).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, ok) => { setErr(''); setMsg(''); try { await fn(); setMsg(ok); load(); } catch (x) { setErr(x.message); } };
  return (<><h1>Gestion des utilisateurs</h1>{msg && <div className="okmsg">{msg}</div>}{err && <div className="err">{err}</div>}
    <div className="card scroll"><table className="keep"><thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Actif</th><th>Dernière connexion</th><th></th></tr></thead>
      <tbody>{rows.map((u) => <tr key={u.id}><td>{u.nom_complet}</td><td>{u.email}</td><td>{u.role}</td><td>{u.actif ? 'oui' : 'non'}</td><td>{fmtDateTime(u.derniere_connexion)}</td>
        <td>{u.id != me.id && <><button className="btn sec" onClick={() => run(() => api('/utilisateurs/' + u.id, { method: 'PATCH', body: { actif: !u.actif } }), 'Compte mis à jour.')}>{u.actif ? 'Désactiver' : 'Réactiver'}</button>{' '}
          <button className="btn sec" onClick={() => { const m = prompt('Nouveau mot de passe provisoire (10 car. min, maj+min+chiffre) :'); if (m) run(() => api('/utilisateurs/' + u.id, { method: 'PATCH', body: { mot_de_passe: m } }), 'Mot de passe réinitialisé (changement exigé à la prochaine connexion).'); }}>Réinitialiser le mot de passe</button></>}</td></tr>)}</tbody></table></div>
    <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/utilisateurs', { method: 'POST', body: f }); setF({ nom_complet: '', email: '', role: 'agent', mot_de_passe: '' }); }, 'Utilisateur créé. Il devra changer son mot de passe à la première connexion.'); }}>
      <h2>Ajouter un agent</h2><div className="row">
        <div><label>Nom complet</label><input value={f.nom_complet} onChange={(e) => setF({ ...f, nom_complet: e.target.value })} required /></div>
        <div><label>Email</label><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></div>
        <div><label>Rôle</label><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="agent">Agent DSA</option><option value="admin">Administrateur</option></select></div>
        <div><label>Mot de passe provisoire</label><input value={f.mot_de_passe} onChange={(e) => setF({ ...f, mot_de_passe: e.target.value })} required /></div></div>
      <div className="actions"><button className="btn">Créer le compte</button></div></form>
    <div className="card"><h2>Journal des actions</h2><button className="btn sec" onClick={() => api('/journal').then(setLog)}>Afficher les 300 dernières actions</button>
      {log && <div className="scroll"><table className="keep" style={{ marginTop: 10 }}><tbody>{log.map((l) => <tr key={l.id}><td>{fmtDateTime(l.date_action)}</td><td>{l.nom_complet}</td><td>{l.action}</td><td>{l.entite} {l.entite_id}</td></tr>)}</tbody></table></div>}</div></>);
}

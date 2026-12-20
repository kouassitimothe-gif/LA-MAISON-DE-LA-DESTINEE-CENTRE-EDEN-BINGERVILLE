import React, { useState } from 'react';
import { api } from '../api.js';
export default function ChangePassword({ forced, onDone }) {
  const [a, setA] = useState(''); const [n, setN] = useState(''); const [err, setErr] = useState('');
  const go = async (e) => { e.preventDefault(); setErr('');
    try { await api('/auth/change-password', { method: 'POST', body: { ancien: a, nouveau: n } }); onDone(); } catch (x) { setErr(x.message); } };
  const box = (<div className="card"><h1>{forced ? 'Choisissez votre mot de passe' : 'Changer le mot de passe'}</h1>
    {forced && <p className="muted">Pour votre sécurité, remplacez le mot de passe provisoire avant de continuer.</p>}
    <form onSubmit={go}><label>Mot de passe actuel</label><input type="password" value={a} onChange={(e) => setA(e.target.value)} required />
      <label>Nouveau mot de passe</label><input type="password" value={n} onChange={(e) => setN(e.target.value)} required />
      <p className="muted" style={{ fontSize: 12 }}>10 caractères minimum, avec majuscule, minuscule et chiffre.</p>
      {err && <div className="err">{err}</div>}<div className="actions"><button className="btn">Enregistrer</button></div></form></div>);
  return forced ? <div className="login">{box}</div> : box;
}

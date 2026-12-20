import React, { useState } from 'react';
import { api } from '../api.js';
export default function Login({ onLogin }) {
  const [email, setEmail] = useState(''); const [mdp, setMdp] = useState(''); const [err, setErr] = useState('');
  const go = async (e) => { e.preventDefault(); setErr('');
    try { onLogin(await api('/auth/login', { method: 'POST', body: { email, mot_de_passe: mdp } })); } catch (x) { setErr(x.message); } };
  return (<div className="login"><div className="card">
    <img className="logo" src={import.meta.env.BASE_URL + 'logo.jpg'} alt="La Maison de la Destinée" /><h1>LA MAISON DE LA DESTINÉE</h1><p className="sub">CENTRE EDEN BINGERVILLE</p><p className="muted" style={{ marginTop: 0 }}>Direction de Suivi des Âmes · DSA MANAGEMENT</p>
    <form onSubmit={go}>
      <label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      <label>Mot de passe</label><input type="password" value={mdp} onChange={(e) => setMdp(e.target.value)} required />
      {err && <div className="err">{err}</div>}
      <div className="actions"><button className="btn">Se connecter</button></div>
    </form>
    <p className="muted" style={{ fontSize: 12, marginTop: 16 }}>Accès réservé aux responsables habilités. Les données sont confidentielles.</p>
  </div></div>);
}

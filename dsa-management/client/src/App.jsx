import React, { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NewVisitor from './pages/NewVisitor.jsx';
import Directory from './pages/Directory.jsx';
import VisitorPage from './pages/VisitorPage.jsx';
import Relances from './pages/Relances.jsx';
import Users from './pages/Users.jsx';
import Members from './pages/Members.jsx';
import SearchBox from './components/SearchBox.jsx';

export default function App() {
  const [user, setUser] = useState(undefined);
  const nav = useNavigate();
  useEffect(() => { api('/auth/me').then(setUser).catch(() => setUser(null)); }, []);
  if (user === undefined) return <p style={{ padding: 20 }}>Chargement…</p>;
  if (!user) return <Login onLogin={(u) => setUser(u)} />;
  if (user.doit_changer_mdp) return <ChangePassword forced onDone={() => setUser({ ...user, doit_changer_mdp: false })} />;
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); nav('/'); };
  return (<>
    <header className="top">
      <span className="brand"><img src={import.meta.env.BASE_URL + 'logo.jpg'} alt="Logo" /><span><b>LA MAISON DE LA DESTINÉE</b><small>CENTRE EDEN BINGERVILLE · DSA</small></span></span>
      <NavLink to="/" end>Tableau de bord</NavLink>
      <NavLink to="/nouveau">Nouveau visiteur</NavLink>
      <NavLink to="/repertoire">Répertoire</NavLink>
      <NavLink to="/membres">Membres EDEN</NavLink>
      <NavLink to="/relances">À relancer</NavLink>
      {user.role === 'admin' && <NavLink to="/utilisateurs">Utilisateurs</NavLink>}
      <span className="sp" /><SearchBox />
      <span className="uname">{user.nom_complet}</span>
      <button onClick={logout}>Déconnexion</button>
    </header>
    <main>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/nouveau" element={<NewVisitor />} />
        <Route path="/repertoire" element={<Directory />} />
        <Route path="/membres" element={<Members />} />
        <Route path="/visiteur/:id" element={<VisitorPage />} />
        <Route path="/relances" element={<Relances />} />
        <Route path="/utilisateurs" element={user.role === 'admin' ? <Users me={user} /> : <Navigate to="/" />} />
        <Route path="/mot-de-passe" element={<ChangePassword onDone={() => nav('/')} />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </main></>);
}

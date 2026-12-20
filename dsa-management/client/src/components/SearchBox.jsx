import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, fmtTel } from '../api.js';

// Recherche instantanée : on tape un nom, un prénom, un code ou un numéro, la personne apparaît.
export default function SearchBox() {
  const [t, setT] = useState(''); const [res, setRes] = useState(null); const [open, setOpen] = useState(false); const [i, setI] = useState(0);
  const nav = useNavigate(); const box = useRef(null);
  useEffect(() => {
    if (t.trim().length < 2) { setRes(null); return; }
    let actuel = true;
    const h = setTimeout(() => api('/recherche?q=' + encodeURIComponent(t)).then((r) => { if (actuel) { setRes({ q: t, rows: r }); setI(0); } }).catch(() => actuel && setRes({ q: t, rows: [] })), 150);
    return () => { actuel = false; clearTimeout(h); };
  }, [t]);
  useEffect(() => { const f = (e) => { if (!box.current?.contains(e.target)) setOpen(false); }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, []);
  const go = (v) => { setT(''); setRes(null); setOpen(false); nav('/visiteur/' + v.id); };
  const key = (e) => {
    const rows = res && res.q === t ? res.rows : [];   // jamais de résultat périmé
    if (e.key === 'Escape') setOpen(false);
    if (!rows.length) { if (e.key === 'Enter') e.preventDefault(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % rows.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI((i - 1 + rows.length) % rows.length); }
    if (e.key === 'Enter') { e.preventDefault(); go(rows[i]); }
  };
  return (<div className="gsearch" ref={box}>
    <input placeholder="🔍 Nom ou numéro…" value={t} onChange={(e) => { setT(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={key} aria-label="Rechercher une personne" />
    {open && res && res.q === t && <div className="gres">
      {res.rows.length === 0 && <div className="gnone">Aucune personne trouvée</div>}
      {res.rows.map((v, k) => <div key={v.id} className={'gitem' + (k === i ? ' sel' : '')} onMouseDown={() => go(v)} onMouseEnter={() => setI(k)}>
        <b>{v.nom}</b> {v.prenoms}{v.date_adhesion && <span className="tag ok" style={{ marginLeft: 6 }}>Membre EDEN</span>}
        <small>{v.code_visiteur} · {fmtTel(v.telephone) || 'pas de numéro'} · {v.statut}</small></div>)}
    </div>}
  </div>);
}

/* Atelier de publication : lit ../site/content.js, le présente en formulaires, puis le réenregistre. */
(() => {
'use strict';
const $ = id => document.getElementById(id), D = window.EDEN;
let revision = window.EDEN_REV || '';
// Revalider la session côté serveur si l’historique restaure une ancienne page.
addEventListener('pageshow', e => { if(e.persisted) location.reload(); });
if (!D) { $('absent').hidden = false; $('atelier').hidden = true; $('enregistrer').disabled = true; return; }

/* L'heure d'Abidjan est l'heure UTC : on enregistre ce qui est saisi, sans conversion. */
const versLocal = iso => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 16) : ''; };
const versISO = v => v ? v.slice(0, 16) + ':00Z' : '';
function idYouTube(v) {
  v = v.trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  const m = v.match(/(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})(?![\w-])/);
  return m ? m[1] : '';
}

/* clé, libellé, type, obligatoire, pleine largeur, aide */
const SCHEMAS = {
  events: { nom: 'événement', champs: [
    ['title', 'Titre', 'text', 1, 1],
    ['start', 'Début', 'datetime-local', 1, 0, 'Heure d’Abidjan'],
    ['end', 'Fin', 'datetime-local', 0, 0, 'Facultatif'],
    ['lastDay', 'Dernier jour (si rendez-vous quotidien)', 'date', 0, 0, 'Facultatif'],
    ['location', 'Lieu', 'text', 1, 1],
    ['description', 'Description', 'textarea', 0, 1],
    ['contact', 'Téléphones', 'text', 0, 0, 'Séparés par une barre : 01 51 54 70 70 / 07 97 20 61 71'],
    ['archiveAfter', 'Retirer du site après', 'datetime-local', 0, 0, 'Vide : 6 heures après la fin, ou après le début si la fin est vide']] },
  videos: { nom: 'prédication', champs: [
    ['title', 'Titre', 'text', 1, 1],
    ['id', 'Lien YouTube', 'text', 1, 0, 'Collez le lien de la vidéo'],
    ['duration', 'Durée', 'text', 0, 0, 'Exemple : 41 min']] },
  citations: { nom: 'citation', champs: [['date', 'Date d’affichage', 'date', 1, 0], ['texte', 'Citation', 'textarea', 1, 1]] },
  verses: { nom: 'verset', champs: [['texte', 'Texte', 'textarea', 1, 1], ['ref', 'Référence', 'text', 1, 0, 'Exemple : Jean 3:16']] },
  presentation: { fixe: 1, champs: [['histoire', 'Notre histoire', 'textarea', 0, 1], ['vision', 'Notre vision', 'textarea', 0, 1], ['mission', 'Notre mission', 'textarea', 0, 1], ['valeurs', 'Nos valeurs', 'textarea', 0, 1], ['biographie', 'Biographie du pasteur', 'textarea', 0, 1]] },
  mentions: { fixe: 1, champs: [['editeur', 'Éditeur du site', 'text', 0, 1, 'Nom légal de l’église et adresse'], ['responsable', 'Responsable de la publication', 'text', 0, 1], ['hebergeur', 'Hébergeur', 'text', 0, 1, 'Nom et adresse de la société d’hébergement']] }
};
let modifie = false, n = 0;
let uploading = 0;
const photos = structuredClone(D.photos);
function signaler() { modifie = true; $('statut').textContent = 'Modifications non enregistrées.'; }

function fiche(groupe, valeurs = {}) {
  const s = SCHEMAS[groupe], boite = document.createElement('div'), grille = document.createElement('div');
  boite.className = 'fiche'; grille.className = 'champs';
  for (const [cle, libelle, type, requis, plein, aide] of s.champs) {
    const div = document.createElement('div'), label = document.createElement('label');
    const champ = document.createElement(type === 'textarea' ? 'textarea' : 'input');
    if (plein) div.className = 'plein';
    champ.id = 'c' + (++n); champ.dataset.cle = cle;
    if (type === 'textarea') champ.rows = groupe === 'presentation' ? 6 : 3; else champ.type = type;
    if (requis) champ.required = true;
    champ.value = type === 'datetime-local' ? versLocal(valeurs[cle]) : (valeurs[cle] || '');
    label.htmlFor = champ.id; label.textContent = libelle;
    if (aide) { const p = document.createElement('small'); p.textContent = aide; label.append(p); }
    champ.addEventListener('input', () => { signaler(); erreur(champ, ''); });
    div.append(label, champ); grille.append(div);
  }
  boite.append(grille);
  if(groupe==='events'){
    boite.eventPosters=structuredClone(valeurs.posters||[]);
    const area=document.createElement('div');area.className='event-poster-edit';
    const h=document.createElement('h3');h.textContent='Images de l’événement';
    const list=document.createElement('div');list.className='event-poster-grid';
    const add=document.createElement('input');add.type='file';add.accept='image/jpeg,image/png,image/webp';add.multiple=true;
    add.hidden=true;
    const head=document.createElement('div');head.className='poster-edit-head';
    const pick=document.createElement('button');pick.type='button';pick.className='btn';pick.textContent='+ Ajouter des images';pick.onclick=()=>add.click();
    const helper=document.createElement('p');helper.className='discret poster-help';helper.textContent='JPG, PNG ou WebP, allégées automatiquement · 10 images maximum · format conseillé : 1600 × 1457 px';
    const status=document.createElement('p');status.className='poster-upload-status';status.setAttribute('role','status');
    head.append(h,pick);
    
    const render=()=>{list.replaceChildren();if(!boite.eventPosters.length){const empty=document.createElement('p');empty.className='discret poster-empty';empty.textContent='Aucune image. Cliquez sur « Ajouter des images ».';list.append(empty)}boite.eventPosters.forEach((p,i)=>{
      const card=document.createElement('div');card.className='photo-card';
      const img=document.createElement('img');img.src=p.url;img.alt=p.alt;
      const lab=document.createElement('label');lab.textContent='Description';
      const alt=document.createElement('input');alt.value=p.alt;alt.maxLength=150;alt.oninput=()=>{p.alt=alt.value;signaler()};lab.append(alt);
      const del=document.createElement('button');del.type='button';del.className='lien';del.textContent='Retirer l’affiche';del.onclick=()=>{boite.eventPosters.splice(i,1);signaler();render()};
      card.append(img,lab,del);list.append(card);
    })};
    add.addEventListener('change',async()=>{
      const files=[...add.files];if(!files.length)return;if(boite.eventPosters.length+files.length>10){status.textContent='Maximum 10 images par événement.';add.value='';return}
      uploading++;add.disabled=true;pick.disabled=true;
      let done=0;
      try{for(const f of files){status.textContent='Téléversement '+(done+1)+' / '+files.length+'…';const url=await upload(f);boite.eventPosters.push({url,alt:f.name.replace(/\.[^.]+$/,'').slice(0,150)});done++;signaler();render()}status.textContent=done+' image(s) ajoutée(s). Cliquez sur « Publier les modifications » pour les afficher sur le site.'}
      catch(e){status.textContent=e.message+(done?' ('+done+' image(s) déjà ajoutée(s).)':'')}
      finally{uploading--;add.disabled=false;pick.disabled=false;add.value=''}
    });
    render();area.append(head,helper,add,list,status);boite.append(area);
  }
  if (!s.fixe) {
    const actions = document.createElement('div'); actions.className = 'fiche-actions';
    const bouton = (texte, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = texte; b.addEventListener('click', f); actions.append(b); return b; };
    if (groupe === 'videos' || groupe === 'verses') bouton('Monter', () => { boite.previousElementSibling?.before(boite); signaler(); });
    const retirer = bouton('Retirer', () => {
      if (!retirer.dataset.sur) { retirer.dataset.sur = 1; retirer.textContent = 'Confirmer le retrait'; setTimeout(() => { delete retirer.dataset.sur; retirer.textContent = 'Retirer'; }, 4000); return; }
      boite.remove(); signaler();
    });
    boite.append(actions);
  }
  return boite;
}
function erreur(champ, texte) {
  champ.parentNode.querySelector('.erreur')?.remove();
  if (!texte) { champ.removeAttribute('aria-invalid'); champ.removeAttribute('aria-describedby'); return; }
  const p = document.createElement('p'); p.className = 'erreur'; p.id = champ.id + 'e'; p.textContent = texte;
  champ.setAttribute('aria-invalid', 'true'); champ.setAttribute('aria-describedby', p.id); champ.after(p);
}

const initial = {
  events: D.events || [], videos: D.videos || [],
  citations: Object.entries(D.citations || {}).sort().map(([date, texte]) => ({ date, texte })),
  verses: (D.verses || []).map(([texte, ref]) => ({ texte, ref })),
  presentation: [D.presentation || {}], mentions: [D.mentions || {}]
};
for (const g of Object.keys(SCHEMAS)) $(g).append(...initial[g].map(v => fiche(g, v)));
document.querySelectorAll('[data-ajouter]').forEach(b => b.addEventListener('click', () => {
  const g = b.dataset.ajouter, f = fiche(g);
  if (g === 'verses' || g === 'citations') $(g).append(f); else $(g).prepend(f);
  f.querySelector('input,textarea').focus(); f.scrollIntoView({ block: 'center' }); signaler();
}));

function lire(groupe) {
  return [...$(groupe).children].map(f => {
    const o = {};
    f.querySelectorAll('[data-cle]').forEach(c => {
      erreur(c, '');
      let v = c.value.trim();
      if (c.required && !v) erreur(c, 'Ce champ est obligatoire.');
      if (c.type === 'datetime-local') v = versISO(v);
      if (groupe === 'videos' && c.dataset.cle === 'id' && v) { const id = idYouTube(v); if (id) v = id; else erreur(c, 'Lien YouTube non reconnu. Exemple : https://youtu.be/iOPlx8oDj3U'); }
      o[c.dataset.cle] = v;
    });
    if(groupe==='events')o.posters=f.eventPosters||[];
    if (groupe === 'events' && o.start) {
      const champ = k => f.querySelector('[data-cle=' + k + ']');
      if(o.lastDay && (o.lastDay<o.start.slice(0,10)||Date.parse(o.lastDay)-Date.parse(o.start.slice(0,10))>31*864e5))erreur(champ('lastDay'),'Dernier jour invalide.');
      if (o.end && o.end <= o.start) erreur(champ('end'), 'La fin doit être après le début.');
      if (o.archiveAfter && o.archiveAfter < (o.end || o.start)) erreur(champ('archiveAfter'), 'Cette date doit être après l’événement.');
    }
    return o;
  });
}
$('enregistrer').addEventListener('click', async () => {
  if(uploading){$('statut').textContent='Attendez la fin du téléversement.';return;}
  const citations = lire('citations'), dates = new Set();
  [...$('citations').children].forEach((f, i) => { const d = citations[i].date; if (d && dates.has(d)) erreur(f.querySelector('[data-cle=date]'), 'Une autre citation utilise déjà cette date.'); dates.add(d); });
  const resultat = {
    presentation: lire('presentation')[0], mentions: lire('mentions')[0],
    events: lire('events'), videos: lire('videos'),
    citations: Object.fromEntries(citations.map(c => [c.date, c.texte])),
    verses: lire('verses').map(v => [v.texte, v.ref]), photos: { ...photos, gallery: photos.gallery.filter(p => p.url) }
  };
  const faux = document.querySelectorAll('[aria-invalid=true]');
  if (faux.length) { const panneau=faux[0].closest('[data-panel]');if(panneau)ouvrir(panneau.dataset.panel);faux[0].focus(); faux[0].scrollIntoView({ block: 'center' }); $('statut').textContent = faux.length + (faux.length > 1 ? ' champs à corriger' : ' champ à corriger') + ' avant d’enregistrer.'; return; }
  if (!resultat.verses.length) { $('statut').textContent = 'Gardez au moins un verset.'; return; }
  const b = $('enregistrer'); b.disabled = true;
  $('statut').textContent = 'Publication en cours…';
  try {
    const res = await fetch('/api/admin/content', {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,content:resultat})});
    const info = await res.json();
    if(!res.ok) throw new Error(info.error || 'Publication impossible.');
    revision = info.revision; modifie = false; $('statut').textContent = 'Modifications publiées. Elles sont visibles sur le site.';
  } catch(err){$('statut').textContent=err.message;}
  finally {b.disabled=false;}

});

const actions = document.querySelectorAll('[data-tab]');
function ouvrir(tab){ document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==tab);actions.forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab))});}
actions.forEach(b=>b.addEventListener('click',()=>ouvrir(b.dataset.tab)));
ouvrir(new URLSearchParams(location.search).get('section')==='events'?'events':'photos');
const el=(tag,txt)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;return e};
/* Réduit la photo dans le navigateur (1600 px au plus, orientation respectée) avant l'envoi :
   une photo de téléphone de 5 à 10 Mo devient un fichier de quelques centaines de Ko. */
async function alleger(file){
  const COTE=1600;
  let image;
  try{image=await createImageBitmap(file,{imageOrientation:'from-image'});}
  catch{throw Error('« '+file.name+' » ne peut pas être lue comme une image.');}
  const echelle=Math.min(1,COTE/Math.max(image.width,image.height));
  if(echelle===1&&file.size<400*1024){image.close();return file;}
  const c=document.createElement('canvas');c.width=Math.round(image.width*echelle);c.height=Math.round(image.height*echelle);
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(image,0,0,c.width,c.height);image.close();
  const produire=(type,q)=>new Promise(ok=>c.toBlob(ok,type,q));
  let sortie=await produire('image/webp',.82);
  /* Safari ne sait pas écrire le WebP : il rend un PNG, souvent lourd. On passe alors en JPEG, sauf pour un PNG (transparence). */
  if(!sortie||sortie.type!=='image/webp')sortie=file.type==='image/png'?sortie:await produire('image/jpeg',.85);
  return sortie&&sortie.size<file.size?sortie:file;
}
async function upload(file){
  if(!file) throw Error('Choisissez une image.');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('« '+file.name+' » : format JPG, PNG ou WebP requis.');
  file=await alleger(file);
  if(file.size>4*1024*1024)throw Error('Image trop lourde même après allègement. Choisissez une photo plus petite.');
  const res=await fetch('/api/admin/photo',{method:'POST',headers:{'Content-Type':file.type},body:file});
  const r=await res.json();if(!res.ok)throw Error(r.error||'Téléversement impossible.');return r.url;
}
function photoCard(obj,title,index){
  const box=el('article');box.className='photo-card';
  const img=el('img');img.src=obj.url||'/assets/favicon.png';img.alt=obj.alt||title;
  const h=el('h3',title), lab=el('label','Choisir une image'), input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';lab.append(input);
  const saisie=(libelle,cle,liste)=>{const l=el('label',libelle),t=el('input');t.type='text';t.maxLength=150;t.value=obj[cle]||'';if(liste)t.setAttribute('list',liste);t.addEventListener('input',()=>{obj[cle]=t.value;signaler()});l.append(t);return [l,t]};
  const [desc,text]=saisie('Description de la photo','alt');
  const [rub]=index===undefined?[null]:saisie('Rubrique (Louange, Adoration, Communion…)','caption','rubriques');
  input.addEventListener('change',async()=>{if(!input.files.length)return;uploading++;input.disabled=true;$('photo-status').textContent='Téléversement en cours…';try{obj.url=await upload(input.files[0]);img.src=obj.url;if(!text.value.trim()){text.value=title;obj.alt=title;}signaler();$('photo-status').textContent='Image téléversée. Cliquez sur Publier les modifications.'}catch(e){$('photo-status').textContent=e.message}finally{uploading--;input.disabled=false;input.value=''}});
  box.append(img,h,lab,...(rub?[rub]:[]),desc);
  if(index!==undefined){const buttons=el('div');buttons.className='photo-actions';const remove=el('button','Retirer');remove.type='button';remove.className='lien';remove.onclick=()=>{if(!confirm('Retirer cette photo de la galerie ?'))return;photos.gallery.splice(index,1);signaler();renderPhotos()};buttons.append(remove);if(index>0){const up=el('button','Monter');up.type='button';up.className='lien';up.onclick=()=>{[photos.gallery[index-1],photos.gallery[index]]=[photos.gallery[index],photos.gallery[index-1]];signaler();renderPhotos()};buttons.append(up)}box.append(buttons);}
  return box;
}
function renderPhotos(){ $('photo-slots').replaceChildren(photoCard(photos.hero,'Image d’accueil'),photoCard(photos.pastor,'Portrait du pasteur'));$('gallery-editor').replaceChildren(...photos.gallery.map((o,i)=>photoCard(o,'Photo '+(i+1),i))); }
$('rubriques').append(...[...new Set(['Louange','Adoration','Communion',...photos.gallery.map(p=>p.caption)].filter(Boolean))].map(r=>{const o=el('option');o.value=r;return o}));
$('add-photo').onclick=()=>$('add-photo-files').click();
$('add-photo-files').addEventListener('change',async e=>{
  const files=[...e.target.files],zone=$('photo-status');if(!files.length)return;
  if(photos.gallery.length+files.length>60){zone.textContent='La galerie est limitée à 60 photos.';e.target.value='';return;}
  uploading++;$('add-photo').disabled=true;let fait=0;
  try{for(const f of files){zone.textContent='Envoi '+(fait+1)+' / '+files.length+'…';const url=await upload(f);photos.gallery.unshift({url,alt:'Photo du Centre Eden',caption:''});fait++;signaler();renderPhotos();}
    zone.textContent=fait+(fait>1?' photos ajoutées':' photo ajoutée')+' en tête de galerie. Indiquez la rubrique et la description, puis publiez.';}
  catch(err){zone.textContent=err.message+(fait?' ('+fait+' déjà ajoutée(s).)':'');}
  finally{uploading--;$('add-photo').disabled=false;e.target.value='';}
});
renderPhotos();

$('deconnexion').addEventListener('click', e => {
  if(uploading || $('enregistrer').disabled){
    e.preventDefault();
    $('statut').textContent='Attendez la fin de la publication ou du téléversement avant de vous déconnecter.';
    return;
  }
  if(modifie && !confirm('Vous avez des modifications non publiées. Voulez-vous vous déconnecter sans les enregistrer ?')){
    e.preventDefault();
    return;
  }
  modifie=false;
});
addEventListener('beforeunload', e => { if (modifie) {e.preventDefault();e.returnValue='';} });
})();

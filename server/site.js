/* Embedded asset table and default content are prepended by scripts/build.mjs. */
const STATE = 'content/editorial.json';
const MAX = 4*1024*1024;
const encoder = new TextEncoder();
const headers = {'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"};
const mime = {'html':'text/html; charset=utf-8','css':'text/css; charset=utf-8','js':'application/javascript; charset=utf-8','json':'application/json; charset=utf-8','webmanifest':'application/manifest+json','png':'image/png','jpg':'image/jpeg','jpeg':'image/jpeg','webp':'image/webp','woff2':'font/woff2','txt':'text/plain; charset=utf-8','xml':'application/xml; charset=utf-8'};
const reply=(body,type='text/plain; charset=utf-8',status=200,extra={})=>new Response(body,{status,headers:{...headers,'Content-Type':type,'Cache-Control':'no-store',...extra}});
const json=(x,status=200)=>reply(JSON.stringify(x),mime.json,status);
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const scriptJSON=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
// La fonction Netlify a déjà vérifié la session côté serveur.

function mergeCampaign(content){
  if(content.campaign2026===true)return content;
  const events=[...(content.events||[])];
  for(const incoming of CAMPAIGN){
    const match=events.findIndex(e=>e.start?.slice(0,10)===incoming.start.slice(0,10)&&(/kabowd/i.test(incoming.title)?/kabowd/i.test(e.title):/traversée/i.test(e.title)));
    if(match<0){events.push(incoming);continue;}
    const old=events[match];const posters=[...(old.posters||[])];
    for(const p of incoming.posters)if(!posters.some(x=>x.url===p.url))posters.push(p);
    events[match]={...incoming,...old,description:old.description==='Avec le pasteur Paul-Caleb YAPI. Entrée libre.'?incoming.description:old.description||incoming.description,posters,lastDay:old.lastDay||incoming.lastDay};
  }
  return {...content,events,campaign2026:true};
}
async function state(env){
  const o=await env.BUCKET.get(STATE);
  if(!o)return {revision:'initial',content:mergeCampaign(DEFAULT)};
  const data=await o.json();return {...data,content:mergeCampaign(data.content),etag:o.etag};
}
const isString=(v,len=5000)=>typeof v==='string'&&v.length<=len;
const ownPhoto=p=>/^\/photos\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(p);
// Toute image livrée avec le site reste valable, même si elle ne fait plus partie du contenu initial.
const defaultPhotos={has:u=>typeof u==='string'&&/^\/assets\/[a-z0-9/_-]+\.(webp|png|jpg)$/i.test(u)&&Object.hasOwn(ASSETS,u)};
/* Balise image complète : dimensions connues (pas de saut de page) et version adaptée à l'écran. */
function balise(url,alt,sizes,attributs=''){
  const i=IMAGES[url];
  return '<img src="'+esc(url)+'"'+(i?.srcset?' srcset="'+esc(i.srcset)+'" sizes="'+sizes+'"':'')+(i?' width="'+i.w+'" height="'+i.h+'"':'')+' alt="'+esc(alt)+'"'+(attributs?' '+attributs:'')+'>';
}
function cleanPhoto(p,caption=false){
  if(!p||typeof p.url!=='string'||(!defaultPhotos.has(p.url)&&!ownPhoto(p.url))||!isString(p.alt,150)|| (caption&&!isString(p.caption,150)))throw Error('Chaque photo doit avoir une image et une description valide.');
  return {url:p.url,alt:p.alt,...(caption?{caption:p.caption}: {})};
}
function fields(o,keys,max=10000){if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Contenu invalide.');return Object.fromEntries(keys.map(k=>{if(!isString(o[k],max))throw Error('Champ invalide : '+k);return [k,o[k]]}));}
function clean(data){
  if(!data||typeof data!=='object')throw Error('Contenu invalide.');
  const arr=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw Error('Liste invalide ou trop longue.');return v};
  const presentation=fields({valeurs:'',...data.presentation},['histoire','vision','mission','valeurs','biographie']),mentions=fields(data.mentions,['editeur','responsable','hebergeur']);
  const events=arr(data.events,200).map(v=>{const e=fields(v,['title','start','end','location','description','contact','archiveAfter']);if(!e.title.trim()||!e.location.trim()||!Number.isFinite(Date.parse(e.start))||(e.end&&(!Number.isFinite(Date.parse(e.end))||Date.parse(e.end)<=Date.parse(e.start)))||(e.archiveAfter&&(!Number.isFinite(Date.parse(e.archiveAfter))||Date.parse(e.archiveAfter)<Date.parse(e.end||e.start))))throw Error('Vérifiez les titres, lieux et dates des événements.');const lastDay=v.lastDay||'';if(lastDay&&(!/^\d{4}-\d{2}-\d{2}$/.test(lastDay)||!Number.isFinite(Date.parse(lastDay))||lastDay<e.start.slice(0,10)||Date.parse(lastDay)-Date.parse(e.start.slice(0,10))>31*864e5))throw Error('Dernier jour invalide.');return {...e,lastDay,posters:arr(v.posters||[],10).map(p=>cleanPhoto(p))};});
  const videos=arr(data.videos,500).map(v=>{const x=fields(v,['title','id','duration']);if(!x.title.trim()||!/^[A-Za-z0-9_-]{11}$/.test(x.id))throw Error('Lien YouTube invalide.');return x});
  const verses=arr(data.verses,730).map(v=>{if(!Array.isArray(v)||v.length!==2||v.some(x=>!isString(x,5000)||!x.trim()))throw Error('Verset incomplet.');return v});if(!verses.length)throw Error('Gardez au moins un verset.');
  if(!data.citations||typeof data.citations!=='object'||Array.isArray(data.citations)||Object.keys(data.citations).length>730)throw Error('Citations invalides.');
  const citations=Object.fromEntries(Object.entries(data.citations).map(([date,v])=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!isString(v,5000)||!v.trim())throw Error('Citation invalide.');return [date,v]}));
  if(!data.photos)throw Error('Photos manquantes.');
  const photos={hero:cleanPhoto(data.photos.hero),pastor:cleanPhoto(data.photos.pastor),gallery:arr(data.photos.gallery,60).map(p=>cleanPhoto(p,true))};
  return {presentation,mentions,events,videos,verses,citations,photos,campaign2026:true};
}
function matchImage(a,type){
  if(type==='image/jpeg')return a[0]===255&&a[1]===216&&a[2]===255;
  if(type==='image/png')return [137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v);
  if(type==='image/webp')return String.fromCharCode(...a.slice(0,4))==='RIFF'&&String.fromCharCode(...a.slice(8,12))==='WEBP';
  return false;
}
async function limitedBody(req,max){const length=Number(req.headers.get('Content-Length')||0);if(length>max)throw Error('Fichier trop volumineux.');if(!req.body)return new Uint8Array();const reader=req.body.getReader(),chunks=[];let total=0;while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();throw Error('Fichier trop volumineux.');}chunks.push(value);}const a=new Uint8Array(total);let off=0;for(const x of chunks){a.set(x,off);off+=x.byteLength;}return a;}
/* Rendu des affiches dès la réponse HTML : même sans JavaScript. */
function renderEventCards(events){
  const now=Date.now();
  const normalized=(events||[]).filter(e=>e?.title&&Number.isFinite(Date.parse(e.start))).map(e=>{
    const d=new Date(e.start),last=e.lastDay?new Date(e.lastDay+'T'+d.toISOString().slice(11,19)+'Z'):d;
    return {...e,d,archive:Number.isFinite(Date.parse(e.archiveAfter))?Date.parse(e.archiveAfter):(Date.parse(e.end)||last.getTime())+6*3600e3};
  });
  const future=normalized.filter(e=>e.archive>now).sort((a,b)=>a.d-b.d);
  const past=normalized.filter(e=>e.archive<=now).sort((a,b)=>b.d-a.d);
  const list=future.length?future:past;
  const fmt=(d,options)=>new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Abidjan',...options}).format(d);
  const time=d=>fmt(d,{hour:'2-digit',minute:'2-digit'}).replace(':','h');
  const cards=list.map(e=>{
    const last=e.lastDay?new Date(e.lastDay+'T00:00:00Z'):null;
    const date=String(e.d.getUTCDate())+(last?'–'+last.getUTCDate():'');
    const label=last?'Du '+fmt(e.d,{day:'numeric',month:'long'})+' au '+fmt(last,{day:'numeric',month:'long',year:'numeric'})+' à '+time(e.d)+' chaque jour':fmt(e.d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' à '+time(e.d);
    const posters=(e.posters||[]).filter(p=>p&&typeof p.url==='string'&&(defaultPhotos.has(p.url)||ownPhoto(p.url)));
    const gallery=posters.length?'<div class="affiches-evenement" data-count="'+Math.min(posters.length,3)+'">'+posters.map(p=>'<a class="affiche-evenement" href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc('Agrandir : '+p.alt)+'">'+balise(p.url,p.alt,'(max-width:820px) 78vw, 420px','loading="lazy" decoding="async"')+'</a>').join('')+'</div>':'';
    return '<article class="evenement"><div class="date"><b'+(last?' class="date-range"':'')+'>'+esc(date)+'</b>'+esc(fmt(e.d,{month:'long',year:'numeric'}))+'</div><div><h3>'+esc(e.title)+'</h3><p>'+esc(label)+'</p><p>'+esc(e.location)+'</p><p>'+esc(e.description)+'</p>'+(e.contact?'<p>Renseignements : '+esc(e.contact)+'</p>':'')+(!future.length?'<p>Événement passé</p>':'')+'</div>'+gallery+'</article>';
  }).join('');
  return cards||'<p class="vide">Les prochains événements seront annoncés ici.</p>';
}
/* Texte saisi dans l'administration : une ligne vide sépare les paragraphes, « - » en début de ligne fait une liste. */
function paragraphes(texte){
  return texte.split(/\r?\n\s*\r?\n/).map(bloc=>{
    let html='',liste=[],lignes=[];
    const vider=()=>{if(lignes.length)html+='<p>'+lignes.map(esc).join('<br>')+'</p>';if(liste.length)html+='<ul>'+liste.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';liste=[];lignes=[];};
    for(const l of bloc.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
      const puce=l.match(/^[-•]\s+(.+)$/);
      if(puce){if(lignes.length)vider();liste.push(puce[1]);}else{if(liste.length)vider();lignes.push(l);}
    }
    vider();return html;
  }).join('');
}
function renderHome(html,content){
  const p=content.photos;
  html=html.replace(/(<div id="liste-evenements" aria-live="polite">)[\s\S]*?(<\/div>)/,(_,start,end)=>start+renderEventCards(content.events)+end);
  const heroSizes='(max-width:820px) 92vw, 620px',hero=IMAGES[p.hero.url];
  html=html.replace('<!-- PHOTO:accueil -->',()=>balise(p.hero.url,p.hero.alt,heroSizes,'fetchpriority="high"'))
    .replace('<!-- PRECHARGE:accueil -->',()=>'<link rel="preload" as="image" href="'+esc(p.hero.url)+'"'+(hero?.srcset?' imagesrcset="'+esc(hero.srcset)+'" imagesizes="'+heroSizes+'"':'')+' fetchpriority="high">')
    .replace('<!-- PHOTO:pasteur -->',()=>balise(p.pastor.url,p.pastor.alt,'(max-width:820px) 92vw, 560px','loading="lazy"'))
    .replace('<!-- GALERIE -->',()=>p.gallery.map(x=>'<button type="button" data-photo="'+esc(x.url)+'">'+balise(x.url,x.alt,'(max-width:820px) 46vw, 430px','loading="lazy" decoding="async"')+'<span>'+esc(x.caption||x.alt||'Photo')+'</span></button>').join('')||'<p>Aucune photo publiée pour le moment.</p>');
  // Présentation écrite dans la page : lisible par Google et sans décalage à l’affichage.
  for(const champ of ['histoire','vision','mission','valeurs','biographie']){
    const v=String(content.presentation?.[champ]||'').trim();if(!v)continue;
    html=html.replace(new RegExp('(data-texte="presentation\\.'+champ+'") hidden>([\\s\\S]*?<div data-valeur>)(</div>)'),(_,debut,milieu,fin)=>debut+'>'+milieu+paragraphes(v)+fin);
    if(champ!=='biographie')html=html.replace('class="apropos" data-groupe hidden','class="apropos" data-groupe');
  }
  return html;
}
/* Adresse officielle et image de partage : WhatsApp, Facebook et Google exigent des adresses complètes. */
const PAGES={'/index.html':'/','/medias.html':'/medias.html','/parole.html':'/parole.html','/contact.html':'/contact.html'};
function enTete(html,key,site){
  if(!PAGES[key])return html.replace(/<!-- DOMAINE:[^>]*-->/,'<meta name="robots" content="noindex">');
  const url=esc(site+PAGES[key]),image=esc(site+'/assets/partage.jpg');
  return html.replace(/<!-- DOMAINE:[^>]*-->/,()=>'<link rel="canonical" href="'+url+'">\n  <meta property="og:url" content="'+url+'">\n  <meta property="og:image" content="'+image+'">\n  <meta property="og:image:type" content="image/jpeg">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta property="og:image:alt" content="La Maison de la Destinée, Centre Eden, Bingerville. Dimanche 8h30 et 11h, mercredi 18h30.">\n  <meta name="twitter:image" content="'+image+'">')
    .replace('"@type": "Church", ',()=>'"@type": "Church", "url": '+scriptJSON(site+'/')+', "logo": '+scriptJSON(site+'/assets/icone-512.png')+', "image": '+scriptJSON(site+'/assets/partage.jpg')+', ');
}
export default {async fetch(req,env){
  const isAdmin=async()=>env.authorized===true;
  const u=new URL(req.url),path=u.pathname,method=req.method;
  const site=/^https:\/\/[^/\s]+\/?$/.test(env.siteUrl||'')?env.siteUrl.replace(/\/$/,''):u.origin;
  try{
    if(path.startsWith('/api/admin/')||path==='/admin'||path==='/admin/'||path==='/admin.html'){
      if(!await isAdmin(req))return path.startsWith('/api/')?json({error:'Session expirée ou accès réservé. Reconnectez-vous.'},403):new Response(null,{status:303,headers:{Location:"/admin/login","Cache-Control":"no-store"}});
      if(path.startsWith('/api/')){
        if(method!=='PUT'&&method!=='POST')return json({error:'Méthode non autorisée.'},405);
        if(req.headers.get('Origin')!==u.origin)return json({error:'Origine non autorisée.'},403);
        if(path==='/api/admin/photo'&&method==='POST'){
          const type=req.headers.get('Content-Type')?.split(';')[0];const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type];
          if(!ext)return json({error:'Format JPG, PNG ou WebP requis.'},400);
          const body=await limitedBody(req,MAX);
          if(!matchImage(body,type))return json({error:'Le fichier ne correspond pas à une image valide.'},400);
          const id=crypto.randomUUID()+'.'+ext;await env.BUCKET.put('photos/'+id,body,{httpMetadata:{contentType:type}});return json({url:'/photos/'+id});
        }
        if(path==='/api/admin/content'&&method==='PUT'){
          const body=JSON.parse(new TextDecoder().decode(await limitedBody(req,2*1024*1024)));
          const current=await state(env);if(body.revision!==current.revision)return json({error:'Le contenu a été modifié ailleurs. Rechargez avant de republier.'},409);
          const content=clean(body.content);
          for(const p of [content.photos.hero,content.photos.pastor,...content.photos.gallery,...content.events.flatMap(e=>e.posters)])if(ownPhoto(p.url)&&!await env.BUCKET.head(p.url.slice(1)))return json({error:'Une photo est introuvable. Téléversez-la de nouveau.'},400);
          const revision=crypto.randomUUID(),obj={revision,content};
          const saved=await env.BUCKET.put(STATE,JSON.stringify(obj),{httpMetadata:{contentType:'application/json'},onlyIf:current.etag?{etagMatches:current.etag}:{etagDoesNotMatch:'*'}});
          if(!saved)return json({error:'Modification concurrente. Rechargez le contenu.'},409);
          return json({revision});
        }
        return json({error:'Ressource inconnue.'},404);
      }
    }
    if(method!=='GET'&&method!=='HEAD')return reply('Méthode non autorisée.',undefined,405);
    if(ownPhoto(path)){
      const o=await env.BUCKET.get(path.slice(1));if(!o)return reply('Image introuvable.',undefined,404);
      return reply(method==='HEAD'?null:o.body,o.httpMetadata?.contentType||'application/octet-stream',200,{'Cache-Control':'public, max-age=31536000, immutable'});
    }
    if(path==='/robots.txt')return reply('User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: '+site+'/sitemap.xml\n',mime.txt);
    if(path==='/sitemap.xml')return reply('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.values(PAGES).map(p=>'  <url><loc>'+esc(site+p)+'</loc></url>').join('\n')+'\n</urlset>\n',mime.xml);
    if(path==='/content.js'){const d=await state(env);return reply('window.EDEN='+scriptJSON(d.content)+';window.EDEN_REV='+scriptJSON(d.revision)+';window.EDEN_IMAGES='+scriptJSON(IMAGES)+';',mime.js);}
    const key=path==='/'?'/index.html':path==='/admin'||path==='/admin/'?'/admin.html':path;
    const found=ASSETS[key]||ASSETS['/404.html'],type=mime[(key.split('.').pop()||'').toLowerCase()]||'application/octet-stream',status=ASSETS[key]?200:404;
    const realType=status===404?mime.html:type;
    if(realType===mime.html){let html=new TextDecoder().decode(decode(found));if(key==='/index.html')html=renderHome(html,(await state(env)).content);if(key!=='/admin.html')html=enTete(html,PAGES[key]?key:'/404.html',site);if(key!=='/admin.html'&&await isAdmin(req))html=html.replace('<a href="#haut">Retour en haut</a>','<a href="/admin">Administration</a> · <a href="#haut">Retour en haut</a>');return reply(method==='HEAD'?null:html,realType,status);}
    return reply(method==='HEAD'?null:decode(found),realType,status,{'Cache-Control':/\.(js|css)$/.test(path)?'no-store':'private, max-age=3600'});
  }catch(e){console.error('Centre Eden:',e?.message);return path.startsWith('/api/')?json({error:e instanceof SyntaxError?'Données invalides.':e?.message||'Erreur de publication.'},400):reply('Le site est temporairement indisponible. Veuillez réessayer.',undefined,503);}
}};

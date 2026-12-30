import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
const COOKIE='__Host-eden-admin', TTL=8*3600, WINDOW=15*60*1000, LIMIT=5;
const VERSION=Date.now().toString(36); // évite une ancienne feuille de style en cache sur la page de connexion
const digest=s=>createHash('sha256').update(s).digest('hex');
const password=()=>process.env.ADMIN_PASSWORD||'';
const eligible=()=>password().length>=16;
function readToken(req){return req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||''}
const cookie=(value,max)=>COOKIE+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+max;
const key=t=>'sessions/'+digest(t);
const safeHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const send=(body,status=200,extra={})=>new Response(body,{status,headers:{...safeHeaders,'Content-Type':'text/html; charset=utf-8',...extra}});
const redirect=(location,token,max)=>send(null,303,{Location:location,...(token!==undefined?{'Set-Cookie':cookie(token,max)}:{})});
const messages={denied:'Mot de passe incorrect.',limited:'Trop de tentatives. Réessayez dans 15 minutes.',setup:'Administration désactivée : configurez le mot de passe sur Netlify (16 caractères minimum).',expired:'Session terminée. Connectez-vous à nouveau.'};
function loginPage(message='',status=200){
 return send('<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Connexion administrateur — Centre Eden</title><link rel="icon" href="/assets/favicon.png" type="image/png"><link rel="stylesheet" href="/style.css?v='+VERSION+'"><link rel="stylesheet" href="/login.css?v='+VERSION+'"></head><body class="login"><main><img src="/assets/logo-128.webp" width="72" height="72" alt="Centre Eden"><h1>Administration</h1><p>Accès réservé au responsable du site.</p>'+(message?'<p class="login-error" role="alert">'+message+'</p>':'')+'<form action="/admin/login" method="post"><label for="password">Mot de passe</label><input id="password" name="password" type="password" required autocomplete="current-password" maxlength="512"><button class="btn btn-or" type="submit">Se connecter</button></form><a href="/">Retour au site</a></main></body></html>',status);
}
export async function authorized(req,store){
 if(!eligible())return false;
 const t=readToken(req);if(!/^[a-f0-9]{64}$/.test(t))return false;
 const s=await store.get(key(t),{type:'json',consistency:'strong'});
 return !!(s&&s.expires>Date.now()&&s.credential===digest(password()));
}
async function attempt(store,ip){
 const k='attempts/'+digest(ip||'unknown');
 for(let i=0;i<8;i++){
  const current=await store.getWithMetadata(k,{type:'json',consistency:'strong'});
  const now=Date.now(),old=current?.data;
  const next=old&&old.until>now?{count:old.count+1,until:old.until}:{count:1,until:now+WINDOW};
  if(next.count>LIMIT)return false;
  const result=await store.setJSON(k,next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
  if(result.modified)return true;
 }
 return false;
}
export async function authRoute(req,store,ip){
 const u=new URL(req.url);
 if(req.method==='GET'&&u.pathname==='/admin/login'){
  if(await authorized(req,store))return redirect('/admin');
  return loginPage(!eligible()?messages.setup:u.searchParams.has('out')?messages.expired:'');
 }
 if(req.method!=='POST')return send('Méthode non autorisée.',405);
 if(req.headers.get('origin')!==u.origin)return send('Origine non autorisée.',403);
 if(u.pathname==='/admin/logout'){
  const t=readToken(req);if(/^[a-f0-9]{64}$/.test(t))await store.delete(key(t));
  return redirect('/admin/login?out=1','',0);
 }
 if(!eligible())return loginPage(messages.setup,503);
 if(!await attempt(store,ip))return loginPage(messages.limited,429);
 if(Number(req.headers.get('content-length')||0)>4096)return send('Requête trop grande.',413);
 const body=await req.text();if(body.length>4096)return send('Requête trop grande.',413);
 const candidate=new URLSearchParams(body).get('password')||'';
 if(!timingSafeEqual(Buffer.from(digest(candidate),'hex'),Buffer.from(digest(password()),'hex')))return loginPage(messages.denied,401);
 await store.delete('attempts/'+digest(ip||'unknown')); // une connexion réussie remet le compteur à zéro
 const old=readToken(req);if(/^[a-f0-9]{64}$/.test(old))await store.delete(key(old));
 const token=randomBytes(32).toString('hex');
 await store.setJSON(key(token),{expires:Date.now()+TTL*1000,credential:digest(password())});
 return redirect('/admin',token,TTL);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/generated.mjs';
import {authRoute,authorized} from '../server/auth.mjs';
import {bucket} from '../server/storage.mjs';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
class MemoryStore {
 map=new Map();
 async getWithMetadata(k,{type}={}){
  const x=this.map.get(k);if(!x)return null;
  return {...x,data:type==='json'?JSON.parse(new TextDecoder().decode(x.data)):x.data.slice(0)};
 }
 async get(k,o){return (await this.getWithMetadata(k,o))?.data??null}
 async getMetadata(k){const x=this.map.get(k);return x?{etag:x.etag,metadata:x.metadata}:null}
 async set(k,v,o={}){const current=this.map.get(k);if(o.onlyIfNew&&current||o.onlyIfMatch&&current?.etag!==o.onlyIfMatch)return {modified:false};const data=typeof v==='string'?new TextEncoder().encode(v).buffer:await v.arrayBuffer();const etag=randomUUID();this.map.set(k,{data,etag,metadata:o.metadata||{}});return {modified:true,etag}}
 async setJSON(k,v,o){return this.set(k,JSON.stringify(v),o)}
 async delete(k){this.map.delete(k)}
}
test('site, accès administrateur, publication, téléversement et déconnexion',async()=>{
 const origin='https://test.example',content=new MemoryStore(),sessions=new MemoryStore();
 process.env.ADMIN_PASSWORD='test-only-random-secret-for-local-verification';
 const request=(path,opts={})=>new Request(origin+path,opts);
 const route=async(req)=>worker.fetch(req,{BUCKET:bucket(content),authorized:await authorized(req,sessions)});
 const home=await route(request('/'));assert.equal(home.status,200);const page=await home.text();assert.match(page,/8h30 à 10h30/);assert.match(page,/11h00 à 13h00/);assert.match(page,/kabowd-violet/);
 assert.equal(fs.existsSync('dist/admin.html'),false);
 assert.equal((await route(request('/admin'))).status,303);
 assert.equal((await route(request('/api/admin/content',{method:'PUT',headers:{Origin:origin}}))).status,403);
 const login=await authRoute(request('/admin/login',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({password:process.env.ADMIN_PASSWORD})}),sessions,'test');
 assert.equal(login.status,303);const set=login.headers.get('set-cookie');assert.match(set,/HttpOnly; Secure; SameSite=Strict/);const cookie=set.split(';')[0];
 const admin=await route(request('/admin',{headers:{cookie}}));assert.equal(admin.status,200);assert.match(await admin.text(),/Se déconnecter/);
 const bytes=fs.readFileSync('public/assets/events/kabowd-violet.webp');const photo=await route(request('/api/admin/photo',{method:'POST',headers:{cookie,Origin:origin,'Content-Type':'image/webp'},body:bytes}));assert.equal(photo.status,200);const {url}=await photo.json();
 const data=JSON.parse(fs.readFileSync('server/initial-content.json','utf8'));data.events[0].posters.push({url,alt:'Photo de test'});
 const pub=await route(request('/api/admin/content',{method:'PUT',headers:{cookie,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision:'initial',content:data})}));assert.equal(pub.status,200);
 assert.equal((await route(request(url))).status,200);
 assert.match(await (await route(request('/content.js'))).text(),/Photo de test/);
 const out=await authRoute(request('/admin/logout',{method:'POST',headers:{cookie,Origin:origin}}),sessions,'test');assert.equal(out.status,303);assert.match(out.headers.get('set-cookie'),/Max-Age=0/);assert.equal(await authorized(request('/admin',{headers:{cookie}}),sessions),false);
 assert.equal((await route(request('/api/admin/photo',{method:'POST',headers:{cookie,Origin:origin}}))).status,403);
});
test('mauvais mot de passe : limitation et refus sans configuration',async()=>{
 const origin='https://test.example',sessions=new MemoryStore();
 process.env.ADMIN_PASSWORD='another-local-test-password';
 const req=()=>new Request(origin+'/admin/login',{method:'POST',headers:{Origin:origin},body:'password=wrong'});
 for(let i=0;i<5;i++)assert.equal((await authRoute(req(),sessions,'other')).status,401);
 assert.equal((await authRoute(req(),sessions,'other')).status,429);
 delete process.env.ADMIN_PASSWORD;
 assert.equal((await authRoute(req(),sessions,'other')).status,503);
});
test('partage, référencement et photos adaptées à l’écran',async()=>{
 const env={BUCKET:bucket(new MemoryStore()),authorized:false,siteUrl:'https://eden.example'};
 const lire=async p=>{const r=await worker.fetch(new Request('https://apercu.example'+p),env);return {r,t:await r.text()}};
 const {t:accueil}=await lire('/');
 assert.match(accueil,/<meta property="og:image" content="https:\/\/eden\.example\/assets\/partage\.jpg">/);
 assert.match(accueil,/<link rel="canonical" href="https:\/\/eden\.example\/">/);
 assert.match(accueil,/pasteur-predication-640\.webp 640w/);
 assert.match(accueil,/neuf années d’existence/);
 assert.match(accueil,/<h3>Nos valeurs<\/h3><div data-valeur><ul><li>La foi en Jésus-Christ/);
 assert.doesNotMatch(accueil,/Yapi Caleb|à confirmer|à renseigner/i);
 assert.doesNotMatch(accueil,/<!-- (DOMAINE|PHOTO|GALERIE|PRECHARGE)/);
 for(const [,u] of accueil.matchAll(/(?:src|data-photo)="(\/?assets\/[^"?]+)/g))assert.equal((await lire('/'+u.replace(/^\//,''))).r.status,200,u);
 assert.match((await lire('/sitemap.xml')).t,/https:\/\/eden\.example\/contact\.html/);
 assert.match((await lire('/robots.txt')).t,/Disallow: \/admin/);
 const absente=await lire('/introuvable');assert.equal(absente.r.status,404);assert.match(absente.t,/noindex/);
});
test('une connexion réussie remet le compteur de tentatives à zéro',async()=>{
 const origin='https://test.example',sessions=new MemoryStore();process.env.ADMIN_PASSWORD='un-mot-de-passe-de-test-local';
 const essai=mdp=>authRoute(new Request(origin+'/admin/login',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({password:mdp})}),sessions,'ip');
 for(let i=0;i<4;i++)assert.equal((await essai('faux')).status,401);
 assert.equal((await essai(process.env.ADMIN_PASSWORD)).status,303);
 for(let i=0;i<5;i++)assert.equal((await essai('faux')).status,401);
 assert.equal((await essai('faux')).status,429);
});

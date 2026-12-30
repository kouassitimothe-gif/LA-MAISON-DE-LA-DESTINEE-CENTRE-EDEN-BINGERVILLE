import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const data=JSON.parse(fs.readFileSync('server/initial-content.json','utf8'));
const assets={};
function read(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())read(f);else assets['/'+f.slice('public/'.length)]=fs.readFileSync(f).toString('base64');}}
read('public');
for(const key of Object.keys(assets).filter(k=>k.endsWith('.html'))){
 let html=Buffer.from(assets[key],'base64').toString('utf8');
 html=html.replace(/(src|href)="(\/?[a-zA-Z0-9_./-]+\.(?:js|css))"/g,(whole,attr,url)=>{
  const asset='/'+url.replace(/^\//,'');if(!assets[asset]||asset==='/content.js')return whole;
  return attr+'="'+url+'?v='+crypto.createHash('sha256').update(assets[asset]).digest('hex').slice(0,12)+'"';
 });
 assets[key]=Buffer.from(html).toString('base64');
}
/* Dimensions et versions réduites de chaque photo (nom.webp, nom-640.webp…), pour servir la bonne taille à chaque écran. */
function taille(b){
 const t=b.toString('latin1',12,16);
 if(t==='VP8X')return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
 if(t==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
 if(t==='VP8L'){const n=b.readUInt32LE(21);return [(n&0x3fff)+1,((n>>14)&0x3fff)+1];}
 return null;
}
const images={},familles={};
for(const url of Object.keys(assets).filter(k=>k.endsWith('.webp'))){
 const t=taille(Buffer.from(assets[url],'base64'));if(!t)continue;
 images[url]={w:t[0],h:t[1]};
 (familles[url.replace(/(-\d{3,4})?\.webp$/,'')]??=[]).push(url);
}
for(const groupe of Object.values(familles)){
 if(groupe.length<2)continue;
 groupe.sort((a,b)=>images[a].w-images[b].w);
 for(const url of groupe){const s=groupe.filter(u=>images[u].w<=images[url].w);if(s.length>1)images[url].srcset=s.map(u=>u+' '+images[u].w+'w').join(', ');}
}
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist',{recursive:true});
for(const [key,value] of Object.entries(assets)){
 if(key.endsWith('.html')||key==='/admin.js'||key==='/admin.css')continue;
 const f=path.join('dist',key.slice(1));fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(value,'base64'));
}
fs.writeFileSync('server/generated.mjs','const CAMPAIGN='+JSON.stringify(data.events)+';\nconst ASSETS='+JSON.stringify(assets)+';\nconst IMAGES='+JSON.stringify(images)+';\nconst DEFAULT='+JSON.stringify(data)+';\n'+fs.readFileSync('server/site.js','utf8'));
console.log('Site construit : HTML et API servis par la fonction, fichiers statiques dans dist.');

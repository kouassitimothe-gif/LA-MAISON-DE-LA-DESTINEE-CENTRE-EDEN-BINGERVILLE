// Aperçu local en lecture seule avec le contenu livré (pas de stockage réel).
import http from 'node:http';
import worker from '../server/generated.mjs';
const host='127.0.0.1';
const port=Number(process.env.PORT||8080);
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/admin')||req.url.startsWith('/api/admin/')){
   res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});
   res.end('L’administration nécessite un déploiement Netlify. L’aperçu local est en lecture seule.');
   return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const response=await worker.fetch(new Request('http://'+host+':'+port+req.url,{method:req.method}),{BUCKET:{get:async()=>null},authorized:false});
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
 } catch {res.writeHead(500);res.end('Erreur de l’aperçu local.');}
});
server.listen(port,host,()=>console.log('Aperçu public : http://'+host+':'+port+' — Ctrl+C pour arrêter.'));

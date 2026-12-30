import {getStore} from '@netlify/blobs';
import worker from '../../server/generated.mjs';
import {bucket} from '../../server/storage.mjs';
import {authorized,authRoute} from '../../server/auth.mjs';
export const config={path:["/","/*"],preferStatic:true};
export default async function(req,context){
 try{
  const url=new URL(req.url);
  const content=getStore({name:'centre-eden-content',consistency:'strong'});
  const sessions=getStore({name:'centre-eden-auth',consistency:'strong'});
  if(url.pathname==='/admin/login'||url.pathname==='/admin/logout')return await authRoute(req,sessions,context.ip);
  return await worker.fetch(req,{BUCKET:bucket(content),authorized:await authorized(req,sessions),siteUrl:process.env.URL});
 }catch(e){console.error('Centre Eden:',e?.message);return new Response('Service temporairement indisponible.',{status:503,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}})}
}

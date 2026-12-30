// Traduction de l’interface existante vers Netlify Blobs, avec écritures conditionnelles.
export function bucket(store){
 return {
  async get(key){const r=await store.getWithMetadata(key,{type:'arrayBuffer',consistency:'strong'});if(!r)return null;return {etag:r.etag,httpMetadata:r.metadata||{},body:r.data,json:async()=>JSON.parse(new TextDecoder().decode(r.data))}},
  async head(key){return await store.getMetadata(key,{consistency:'strong'})},
  async put(key,body,opts={}){
   const conditional=opts.onlyIf?.etagMatches?{onlyIfMatch:opts.onlyIf.etagMatches}:opts.onlyIf?.etagDoesNotMatch==='*'?{onlyIfNew:true}:{};
   const result=await store.set(key,typeof body==='string'?body:new Blob([body]),{metadata:opts.httpMetadata||{},...conditional});
   return result.modified?result:null;
  }
 }
}

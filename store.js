"use strict";
/* Acesso aos dados (Supabase). O resto da app não fala diretamente com a base de dados. */
const store=(()=>{
 const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
 const ok=r=>{if(r.error)throw r.error;return r.data};
 const photos=new Map();
 let onData=null,onError=null,running=null,again=false;

 async function load(){
  const members=ok(await sb.from("members").select("user_id,name"));
  if(!members.length)throw{code:"no-access"};
  const logs=[];
  for(let from=0;;from+=1000){
   const page=ok(await sb.from("log").select("id,type,ts,by,slot,d,note,photos").order("ts",{ascending:false}).order("id").range(from,from+999));
   logs.push(...page);if(page.length<1000)break}
  const config=ok(await sb.from("config").select("data").eq("id","main").maybeSingle());
  return{logs,cfg:config&&config.data,names:Object.fromEntries(members.map(m=>[m.user_id,m.name]))}
 }
 /* um carregamento de cada vez; pedidos feitos entretanto repetem-no no fim */
 function refresh(){
  if(!onData)return Promise.resolve();
  if(running){again=true;return running}
  running=(async()=>{do{again=false;try{onData(await load())}catch(e){onError(e)}}while(again)})().finally(()=>running=null);
  return running
 }
 const row=(id,b)=>({id,type:b.type,ts:b.ts,by:b.by||"",slot:b.slot||null,d:b.d,note:b.note,photos:b.photos,updated_at:new Date().toISOString()});
 const after=async p=>{ok(await p);await refresh()};

 return{
  refresh,
  async user(){const{data}=await sb.auth.getSession();return data.session&&data.session.user},
  async signIn(email,password){return ok(await sb.auth.signInWithPassword({email,password})).user},
  async signOut(){await sb.auth.signOut({scope:"local"})},
  watch(data,error){
   onData=data;onError=error;
   sb.channel("diario").on("postgres_changes",{event:"*",schema:"public",table:"log"},refresh).on("postgres_changes",{event:"*",schema:"public",table:"config"},refresh).subscribe();
   document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
   addEventListener("online",refresh);addEventListener("offline",()=>onError({}));
   setInterval(()=>{if(!document.hidden)refresh()},30000);
   return refresh()
  },
  newId:()=>crypto.randomUUID(),
  /* insert simples: falha com o código 23505 se o id já existir (injeção em duplicado) */
  create:(id,body)=>after(sb.from("log").insert(row(id,body))),
  save:(id,body)=>after(sb.from("log").upsert(row(id,body))),
  remove:id=>after(sb.from("log").delete().eq("id",id)),
  saveConfig:data=>after(sb.from("config").upsert({id:"main",data,updated_at:new Date().toISOString()})),
  async upload(blob){const path=crypto.randomUUID()+".jpg";ok(await sb.storage.from("fotos").upload(path,blob,{contentType:"image/jpeg"}));return path},
  photoUrl(path){
   if(!photos.has(path))photos.set(path,sb.storage.from("fotos").download(path).then(r=>URL.createObjectURL(ok(r))).catch(e=>{photos.delete(path);throw e}));
   return photos.get(path)
  }
 }
})();

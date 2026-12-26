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
  /* a câmara é um extra: se falhar, o resto da app continua a funcionar */
  const c=await sb.from("camara").select("id,ts,acao,dur,certo,foto").gte("ts",Date.now()-30*864e5).order("ts",{ascending:false}).limit(1000);
  const config=ok(await sb.from("config").select("data").eq("id","main").maybeSingle());
  return{logs,cam:c.error?null:c.data,cfg:config&&config.data,names:Object.fromEntries(members.map(m=>[m.user_id,m.name]))}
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
  /* sem rede, renovar a sessão falha mas ela continua guardada: não é sessão terminada */
  async user(){
   const{data,error}=await sb.auth.getSession();
   if(data.session)return data.session.user;
   if(error&&error.name==="AuthRetryableFetchError"){
    try{return JSON.parse(localStorage.getItem(`sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`)).user}catch(e){}}
   return null
  },
  async signIn(email,password){return ok(await sb.auth.signInWithPassword({email,password})).user},
  async signOut(){await sb.auth.signOut({scope:"local"})},
  watch(data,error){
   onData=data;onError=error;
   sb.auth.onAuthStateChange(e=>{if(e==="SIGNED_OUT")location.reload()});
   sb.channel("diario").on("postgres_changes",{event:"*",schema:"public",table:"log"},refresh).on("postgres_changes",{event:"*",schema:"public",table:"config"},refresh).on("postgres_changes",{event:"*",schema:"public",table:"camara"},refresh).subscribe();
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
  /* primeiro o registo, depois a imagem: assim nunca fica um registo sem imagem */
  /* select() para detetar uma alteração que as regras da base de dados tenham ignorado */
  async updateCam(id,patch){if(!ok(await sb.from("camara").update(patch).eq("id",id).select("id")).length)throw new Error("não alterado");await refresh()},
  async removeCam(r){ok(await sb.from("camara").delete().eq("id",r.id));await sb.storage.from("fotos").remove([r.foto]);await refresh()},
  saveConfig:data=>after(sb.from("config").upsert({id:"main",data,updated_at:new Date().toISOString()})),
  async upload(blob){const path=crypto.randomUUID()+".jpg";ok(await sb.storage.from("fotos").upload(path,blob,{contentType:"image/jpeg"}));return path},
  photoUrl(path){
   if(!photos.has(path))photos.set(path,sb.storage.from("fotos").download(path).then(r=>URL.createObjectURL(ok(r))).catch(e=>{photos.delete(path);throw e}));
   return photos.get(path)
  }
 }
})();

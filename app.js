"use strict";
const $=id=>document.getElementById(id);
function el(tag,attrs,...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k==="on")for(const[n,f]of Object.entries(v))e.addEventListener(n,f);else if(k==="class")e.className=v;else if(v!=null&&v!==false)e.setAttribute(k,v===true?"":v)}for(const c of kids.flat())if(c!=null&&c!==false)e.append(c);return e}
const pad=n=>String(n).padStart(2,"0");
const dkey=t=>{const d=new Date(t);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const hm=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
const dmy=t=>{const d=new Date(t);return pad(d.getDate())+"/"+pad(d.getMonth()+1)};
const local=t=>dkey(t)+"T"+hm(t);
const num=v=>{const n=parseFloat(String(v).replace(",","."));return Number.isFinite(n)?n:null};
const fmt=n=>String(n).replace(".",",");

const DEF={insulin:"Lantus (glargina)",conc:"100",syringe:"U-100",units:2,am:"08:00",pm:"20:00",confirmed:false,vet:"",vetPhone:"",syrup:"",opened:""};
let cfg={...DEF},logs=[],me=null,names={},cfgReady=false,logsReady=false,histDays=14;

const TYPES={inj:"Injeção",meal:"Refeição",mood:"Humor",water:"Água",urine:"Urina",weight:"Peso",event:"Ocorrência",glucose:"Glicemia",ketones:"Cetonas",note:"Nota",photo:"Foto"};
const EV={hypo:"Sinais de hipoglicemia",vomit:"Vómito",diarrhea:"Diarreia",other:"Outra"};
const HYPO=["Apatia","Sonolência","Comportamento estranho","Anda descoordenado","Fraqueza","Tremores","Convulsões"];
const CATS=["Comida","Água","Areia","Peso na balança","Seringa","Comportamento","Outra"];
const slotName=s=>s==="am"?"manhã":"noite";
const ICONS={home:'<path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10"/>',list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',doc:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',inj:'<path d="m14 4 6 6M17 7l-9.500 9.500-3 .500.500-3L14.500 4.500M9 12l3 3M4.500 19.500 3 21"/>',meal:'<path d="M3 11h18c0 5-4 8-9 8s-9-3-9-8ZM8 7c0-1.500 1-1.500 1-3M13 7c0-1.500 1-1.500 1-3"/>',mood:'<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500c1 1.200 2.200 1.700 3.500 1.700s2.500-.500 3.500-1.700M9 9.500h.01M15 9.500h.01"/>',water:'<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z"/>',urine:'<path d="M4 9h16l-1.500 10h-13zM4 9l2-4h12l2 4M9 14h.01M13 15.500h.01M15 13h.01"/>',weight:'<path d="M5 8h14l2 12H3z"/><circle cx="12" cy="6" r="2.500"/>',alert:'<path d="M12 4 2.500 20h19zM12 10v4M12 17h.01"/>',lab:'<path d="M10 3h4M11 3v6l-6 10a1.500 1.500 0 0 0 1.300 2h11.400a1.500 1.500 0 0 0 1.300-2L13 9V3M8 15h8"/>',note:'<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>',plus:'<path d="M12 5v14M5 12h14"/>',chev:'<path d="m9 5 7 7-7 7"/>'};
function icon(n,cls){const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("class","i "+(cls||""));s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");s.innerHTML=ICONS[n];return s}
const ICON_OF={inj:"inj",meal:"meal",mood:"mood",water:"water",urine:"urine",weight:"weight",event:"alert",glucose:"lab",ketones:"lab",note:"note",photo:"camera"};
const CAT_OF={Comida:"meal","Água":"water",Areia:"urine","Peso na balança":"weight",Seringa:"inj",Comportamento:"mood"};
document.querySelectorAll("[data-i]").forEach(e=>e.append(icon(e.dataset.i)));

/* água e urina são observações (casa com 4 gatos); ml e torrões são opcionais ou de registos antigos */
const WATER=["pouca","normal","muita","não vi"],URINE=["pouca","normal","muita","não sei"];
const OLD_WATER={menos:"menos que o habitual",mais:"mais que o habitual","muito mais":"muito mais que o habitual"};
const waterTxt=d=>[OLD_WATER[d.level]||d.level,d.ml!=null?fmt(d.ml)+" ml":""].filter(Boolean).join(", ");
const urineTxt=d=>[d.level,d.count!=null?`${d.count} torrões`:"",d.size].filter(Boolean).join(", ");
const OBS_NOTE="Água e urina: observações numa casa com 4 gatos, não são medições.";
function describe(r){const d=r.d||{};switch(r.type){
 case"inj":return `Injeção da ${slotName(r.slot)}: ${d.status}${d.status!=="falhada"&&d.units!=null?", "+fmt(d.units)+" U ("+fmt(+(d.units/(+d.conc||100)).toFixed(3))+" ml)":""}`;
 case"meal":return "Apetite: "+d.appetite;
 case"mood":return "Humor: "+d.mood;
 case"water":return "Água: "+waterTxt(d);
 case"urine":return "Urina: "+urineTxt(d);
 case"weight":return `Peso: ${fmt(d.kg)} kg`;
 case"event":return EV[d.kind]+(d.signs&&d.signs.length?": "+d.signs.join(", ").toLowerCase():"")+(d.done?" · Feito: "+d.done:"");
 case"glucose":return `Glicemia: ${fmt(d.mgdl)} mg/dl${d.device?" ("+d.device+")":""}`;
 case"ketones":return "Cetonas: "+d.value;
 case"photo":return "Foto: "+d.cat;
 default:return "Nota"}}
const who=r=>r.by&&r.by===me?"eu":(names[r.by]||"outra pessoa");

/* ---------- rendering ---------- */
function banner(cls,...t){return el("div",{class:"banner "+cls},...t)}
const photoImg=(id,attrs)=>{const i=el("img",attrs);store.photoUrl(id).then(u=>i.src=u).catch(()=>i.alt="Foto indisponível");return i};
function viewPhoto(id,rec){const b=$("big");b.replaceChildren(photoImg(id,{alt:"foto"}),el("p",{class:"small"},`${dmy(rec.ts)} ${hm(rec.ts)} · ${who(rec)}${rec.note?" · "+rec.note:""}`),el("div",{class:"actions"},el("button",{on:{click:()=>{b.close();openForm(rec.type,rec)}}},"Editar registo"),el("button",{class:"pri",on:{click:()=>b.close()}},"Fechar")));b.showModal()}
function thumbs(list,cls){if(!list.length)return null;return el("div",{class:"thumbs "+(cls||"")},list.map(({id,rec})=>photoImg(id,{alt:"Foto",on:{click:()=>viewPhoto(id,rec)}})))}
const photosOf=r=>(r.photos||[]).map(id=>({id,rec:r}));
function item(ic,title,sub,onClick,cls,right){return el("button",{class:"item",on:{click:onClick}},el("span",{class:"ic "+(cls||"")},icon(ic)),el("span",{class:"t"},el("b",null,title),el("span",null,sub)),icon(right||"chev","chev"))}

/* junta cada foto ao registo do mesmo tipo e dia mais próximo no tempo; só muda a apresentação */
function groupDay(rows){const extra=new Map(),alone=[];for(const r of rows){if(r.type!=="photo"){continue}const t=CAT_OF[r.d.cat];const m=rows.filter(x=>x.type===t).sort((a,b)=>Math.abs(a.ts-r.ts)-Math.abs(b.ts-r.ts))[0];if(m)extra.set(m.id,[...(extra.get(m.id)||[]),...photosOf(r)]);else alone.push(r)}
 return rows.filter(r=>r.type!=="photo"||alone.includes(r)).map(r=>({r,ph:[...photosOf(r),...(extra.get(r.id)||[])]}))}
function entry({r,ph}){const hypo=r.type==="event"&&r.d.kind==="hypo";return el("div",null,item(ICON_OF[r.type],describe(r),`${hm(r.ts)} · ${who(r)}${r.note?" · "+r.note:""}`,()=>openForm(r.type,r),hypo?"bad":""),thumbs(ph))}

/* a dose da noite dada depois da meia-noite pertence ao dia anterior */
function currentSlot(t=Date.now()){const d=new Date(t);const h=d.getHours();if(h<3){return{day:dkey(t-864e5),slot:"pm"}}const mid=(toMin(cfg.am)+toMin(cfg.pm))/2;return{day:dkey(t),slot:h*60+d.getMinutes()<mid?"am":"pm"}}
const toMin=s=>{const[a,b]=s.split(":").map(Number);return a*60+b};
const injFor=(day,slot)=>logs.find(r=>r.id===`inj-${day}-${slot}`);
const span=ms=>{const m=Math.round(Math.abs(ms)/6e4),h=Math.floor(m/60);return h?`${h} h ${pad(m%60)} min`:`${m} min`};
const stTxt=r=>r.d.status==="dada"?"✓ Dada":r.d.status==="falhada"?"✗ Falhada":"? Incerta";

function renderInj(now,cur){
 const day=cur.day,slot=cur.slot,r=injFor(day,slot),time=cfg[slot],due=new Date(day+"T"+time).getTime();
 const late=!r&&logsReady&&now>due+2*36e5;
 const last=logs.find(x=>x.type==="inj"&&x.d.status==="dada");
 const state=!logsReady?"A carregar…":r?`${stTxt(r)} às ${hm(r.ts)} por ${r.by&&r.by===me?"mim":who(r)}`:late?"Sem registo há mais de 2 h":now>=due?"Por dar agora":"Por dar · daqui a "+span(due-now);
 const hero=el("div",{class:"card hero"+(r&&r.d.status==="dada"?" done":late||(r&&r.d.status!=="dada")?" late":"")},
  el("div",{class:"k"},el("span",null,`Insulina da ${slotName(slot)}${day!==dkey(now)?" · dia "+dmy(due):""}`),el("span",null,`${fmt(cfg.units)} U`)),
  el("div",{class:"big"},time),el("div",{class:"st"},state),
  late?el("div",{class:"small"},"Não compensar nem repetir sem falar com o vet."):null,
  el("div",{class:"small"},last?`Última dose dada há ${span(now-last.ts)}.`:""),
  el("button",{class:r?"sec":"pri",disabled:!logsReady,on:{click:()=>openForm("inj",r,{day,slot})}},r?"Ver ou corrigir registo":"Registar injeção"));
 const chips=["am","pm"].map(x=>{const q=injFor(day,x);const future=!q&&x==="pm"&&slot==="am";
  return el("button",{class:"slot",disabled:!logsReady||future,on:{click:()=>openForm("inj",q,{day,slot:x})}},el("b",null,`${x==="am"?"Manhã":"Noite"} ${cfg[x]}`),el("span",null,q?`${stTxt(q)} ${hm(q.ts)}`:future?"Mais tarde":x===slot?"Por dar":"Sem registo"))});
 $("inj").replaceChildren(hero,el("div",{class:"slots"},chips));
}
function renderCare(now){
 const today=dkey(now),todays=t=>logs.filter(r=>r.type===t&&dkey(r.ts)===today);
 const multi=(t,label)=>{const l=todays(t);const v=l[0]&&(t==="meal"?l[0].d.appetite:l[0].d.mood);return item(t,label,l.length?`${v} às ${hm(l[0].ts)}${l.length>1?` · ${l.length} registos`:""}`:"Por registar",()=>openForm(t),l.length?"":"off","plus")};
 const once=(t,label,txt)=>{const r=todays(t)[0];return item(t,label,r?txt(r.d):"Por registar",()=>openForm(t,r),r?"":"off",r?"chev":"plus")};
 const w=logs.find(r=>r.type==="weight"),wOld=w&&now-w.ts>=7*864e5;
 const main=el("div",{class:"list"},multi("meal","Apetite"),multi("mood","Humor"),once("water","Água",waterTxt),once("urine","Urina",urineTxt),
  item("weight","Peso",w?`${fmt(w.d.kg)} kg · ${dkey(w.ts)===today?"hoje":dmy(w.ts)}${wOld?" · pesar esta semana":""}`:"Por registar",()=>openForm("weight",w&&dkey(w.ts)===today?w:undefined),w&&!wOld?"":wOld?"warn":"off",w&&dkey(w.ts)===today?"chev":"plus"));
 const other=el("div",{class:"list"},item("alert","Ocorrência ou nota","Hipoglicemia, vómito, diarreia, nota",()=>openForm("event"),"warn","plus"),item("lab","Análises","Glicemia ou cetonas, se o vet pedir",()=>openForm("glucose"),"off","plus"));
 const extra=logs.filter(r=>dkey(r.ts)===today&&["event","glucose","ketones","note"].includes(r.type)).map(r=>({r,ph:[]}));
 const allPh=logs.filter(r=>dkey(r.ts)===today).flatMap(photosOf);
 $("care").replaceChildren(main,other,extra.length?el("div",{class:"list"},extra.map(entry)):"",allPh.length?el("div",null,el("div",{class:"day"},"Fotos de hoje"),thumbs(allPh,"free")):"");
}
function render(){
 const now=Date.now(),cur=currentSlot(now);
 $("date").textContent=new Date(now).toLocaleDateString("pt-PT",{weekday:"long",day:"numeric",month:"long"});
 const al=[];
 if(!cfg.confirmed)al.push(banner("",`Dose por confirmar com o vet: ${fmt(cfg.units)} U de ${cfg.insulin} (${cfg.conc} U/ml), seringa ${cfg.syringe}.`));
 const hyp=logs.find(r=>r.type==="event"&&r.d.kind==="hypo"&&now-r.ts<864e5);
 if(hyp)al.push(banner("bad",`Sinais de hipoglicemia registados às ${hm(hyp.ts)}. Contactar o vet e não dar insulina até o vet dizer.`));
 $("alerts").replaceChildren(...al);
 renderInj(now,cur);renderCare(now);
 const hc=[cfg.syrup?`Xarope para o Rufis (indicação do vet): ${cfg.syrup}.`:"Pedir ao vet a quantidade de xarope para o Rufis e escrevê-la nos Ajustes.",cfg.vetPhone?"":" Falta o contacto do vet nos Ajustes."].join("");
 $("hypoCfg").replaceChildren(hc,cfg.vetPhone?el("div",null,el("b",null,`${cfg.vet||"Vet"}: `),el("a",{href:"tel:"+cfg.vetPhone.replace(/\s/g,"")},cfg.vetPhone)):"");
 renderHist();renderSummary();
}
function renderHist(){
 const min=Date.now()-histDays*864e5,days=new Map();
 for(const r of logs){if(r.ts<min)break;const k=dkey(r.ts);if(!days.has(k))days.set(k,[]);days.get(k).push(r)}
 const out=[];for(const rows of days.values())out.push(el("div",{class:"day"},new Date(rows[0].ts).toLocaleDateString("pt-PT",{weekday:"long",day:"numeric",month:"long"})),el("div",{class:"list"},groupDay(rows).map(entry)));
 $("hist").replaceChildren(...(out.length?out:[el("div",{class:"card small"},"Ainda sem registos.")]));
}

/* ---------- report data ---------- */
function period(){const n=+$("days").value,s=new Date();s.setHours(0,0,0,0);s.setDate(s.getDate()-n+1);return{n,from:s.getTime(),rows:logs.filter(r=>r.ts>=s.getTime()).slice().reverse()}}
function series(rows,type,key){return rows.filter(r=>r.type===type).map(r=>({t:r.ts,v:r.d[key]})).filter(p=>p.v!=null)}
function stats(p){const c=(f)=>p.rows.filter(f).length,w=series(p.rows,"weight","kg");
 const obs=(t,levels)=>levels.map(k=>[k,c(r=>r.type===t&&r.d.level===k)]).filter(([,q])=>q).map(([k,q])=>`${k}: ${q}`).join(" · ")||"sem registos";
 return[["Injeções dadas",c(r=>r.type==="inj"&&r.d.status==="dada")],["Injeções falhadas",c(r=>r.type==="inj"&&r.d.status==="falhada")],["Injeções incertas",c(r=>r.type==="inj"&&r.d.status==="incerta")],["Episódios de hipoglicemia",c(r=>r.type==="event"&&r.d.kind==="hypo")],["Vómitos",c(r=>r.type==="event"&&r.d.kind==="vomit")],["Diarreia",c(r=>r.type==="event"&&r.d.kind==="diarrhea")],["Peso (primeiro → último)",w.length?`${fmt(w[0].v)} → ${fmt(w[w.length-1].v)} kg`:"sem registos"],["Água (observações)",obs("water",WATER)],["Urina (observações)",obs("urine",URINE)]]}
function chart(title,pts){if(pts.length<2)return null;const NS="http://www.w3.org/2000/svg",s=(n,a,t)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(t!=null)e.textContent=t;return e};
 const W=320,H=130,vs=pts.map(p=>p.v),lo=Math.min(...vs),hi=Math.max(...vs),t0=pts[0].t,t1=pts[pts.length-1].t;
 const x=t=>t1===t0?W/2:34+(W-44)*(t-t0)/(t1-t0),y=v=>hi===lo?H/2:12+(H-34)*(1-(v-lo)/(hi-lo));
 const g=s("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":title});
 g.append(s("polyline",{points:pts.map(p=>x(p.t)+","+y(p.v)).join(" "),fill:"none",stroke:"var(--acc)","stroke-width":2}));
 for(const p of pts)g.append(s("circle",{cx:x(p.t),cy:y(p.v),r:3,fill:"var(--acc)"}));
 const tx=(a,b,t)=>g.append(s("text",{x:a,y:b,fill:"var(--mut)","font-size":10},t));
 tx(0,y(hi)+4,fmt(hi));if(hi!==lo)tx(0,y(lo)+4,fmt(lo));tx(30,H-4,dmy(t0));if(t1!==t0)tx(W-32,H-4,dmy(t1));
 return el("div",{class:"card chart"},el("b",null,title),g)}
function renderSummary(){const p=period();
 const st=stats(p);$("summary").replaceChildren(el("div",{class:"stats"},st.slice(0,6).map(([a,b])=>el("div",{class:"stat"},el("b",null,String(b)),el("span",null,a)))),el("div",{class:"card"},el("div",{class:"small"},st[6][0]),el("b",null,String(st[6][1]))),el("div",{class:"card"},st.slice(7).map(([a,b])=>el("div",null,el("div",{class:"small"},a),el("b",null,b))),el("div",{class:"small"},OBS_NOTE)),
  ...[chart("Peso (kg)",series(p.rows,"weight","kg")),chart("Água em 24 h (ml)",series(p.rows,"water","ml")),chart("Torrões de urina por dia",series(p.rows,"urine","count")),chart("Glicemia (mg/dl)",series(p.rows,"glucose","mgdl"))].filter(Boolean))}

/* ---------- PDF ---------- */
async function loadImg(id){let u;try{u=await store.photoUrl(id)}catch(e){return null}return new Promise(res=>{const i=new Image();i.onload=()=>{const k=Math.min(1,700/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=i.width*k;c.height=i.height*k;c.getContext("2d").drawImage(i,0,0,c.width,c.height);res({data:c.toDataURL("image/jpeg",.7),w:c.width,h:c.height})};i.onerror=()=>res(null);i.src=u})}
async function makePdf(){
 const p=period(),{jsPDF}=window.jspdf,doc=new jsPDF({unit:"mm",format:"a4"});let y=16;
 const clean=s=>String(s).replace(/→/g,"->").replace(/[^\x20-\x7E\xA0-\xFF\n]/g,"");
 const need=h=>{if(y+h>285){doc.addPage();y=16}};
 const line=(t,size=10,bold=false,gap=1.2)=>{doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);for(const l of doc.splitTextToSize(clean(t),180)){need(size*.42+gap);doc.text(l,15,y);y+=size*.42+gap}};
 const head=t=>{y+=4;need(14);line(t,12,true,2)};
 line("Rufis: diário para o veterinário",16,true,3);
 line(`Período: ${new Date(p.from).toLocaleDateString("pt-PT")} a ${new Date().toLocaleDateString("pt-PT")}`);
 line(`Insulina: ${cfg.insulin}, ${cfg.conc} U/ml, seringa ${cfg.syringe}, ${fmt(cfg.units)} U às ${cfg.am} e ${cfg.pm}${cfg.confirmed?"":" (dose por confirmar)"}`);
 if(cfg.opened)line("Frasco aberto em "+new Date(cfg.opened+"T12:00").toLocaleDateString("pt-PT"));
 head("Resumo");for(const[a,b]of stats(p))line(`${a}: ${b}`);line(OBS_NOTE,9);
 const graph=(title,pts)=>{if(pts.length<2)return;y+=3;need(48);line(title,10,true);const vs=pts.map(q=>q.v),lo=Math.min(...vs),hi=Math.max(...vs),t0=pts[0].t,t1=pts[pts.length-1].t,x=t=>30+160*(t1===t0?.5:(t-t0)/(t1-t0)),yy=v=>y+2+28*(hi===lo?.5:1-(v-lo)/(hi-lo));
  doc.setDrawColor(200);doc.line(30,y+31,190,y+31);doc.setDrawColor(31,111,92);doc.setFillColor(31,111,92);pts.forEach((q,i)=>{if(i)doc.line(x(pts[i-1].t),yy(pts[i-1].v),x(q.t),yy(q.v));doc.circle(x(q.t),yy(q.v),.7,"F")});
  doc.setFontSize(8);doc.text(fmt(hi),15,y+4);doc.text(fmt(lo),15,y+31);doc.text(dmy(t0),30,y+36);doc.text(dmy(t1),181,y+36);y+=40};
 graph("Peso (kg)",series(p.rows,"weight","kg"));graph("Água em 24 h (ml)",series(p.rows,"water","ml"));graph("Torrões de urina por dia",series(p.rows,"urine","count"));graph("Glicemia (mg/dl)",series(p.rows,"glucose","mgdl"));
 head("Registos por dia");let day="";
 for(const r of p.rows){const k=dkey(r.ts);if(k!==day){day=k;y+=2;need(12);line(new Date(r.ts).toLocaleDateString("pt-PT",{weekday:"long",day:"numeric",month:"long"}),10,true)}line(`${hm(r.ts)}  ${describe(r)}${r.note?"  Nota: "+r.note:""}`,9)}
 if(!p.rows.length)line("Sem registos neste período.");
 const all=p.rows.flatMap(r=>(r.photos||[]).map(id=>({id,r}))),ph=all.slice(-24);
 if(ph.length){head(`Fotos${all.length>24?` (as 24 mais recentes de ${all.length})`:""}`);let x=15,rowH=0;for(const{id,r}of ph){const im=await loadImg(id);if(!im)continue;const k=Math.min(56/im.w,56/im.h),w=im.w*k,h=im.h*k;if(x>140){x=15;y+=rowH+8;rowH=0}need(h+8);doc.addImage(im.data,"JPEG",x,y,w,h);doc.setFontSize(8);doc.text(clean(`${dmy(r.ts)} ${hm(r.ts)} ${r.type==="photo"?r.d.cat:TYPES[r.type]}`),x,y+h+4);rowH=Math.max(rowH,h);x+=62}}
 return doc.output("blob")}

/* ---------- photos ---------- */
function shrink(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const k=Math.min(1,1600/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error("foto")),"image/jpeg",.8)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("Este formato não abre neste navegador. Use JPEG ou abra no Safari."))};i.src=u})}

/* ---------- forms ---------- */
let draft=null;
function seg(name,opts,val,multi,after){const box=el("div",{class:"seg"});let cur=multi?new Set(val||[]):val;const paint=()=>[...box.children].forEach(b=>{const on=multi?cur.has(b.dataset.v):cur===b.dataset.v;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});
 for(const[v,l]of opts)box.append(el("button",{type:"button","data-v":v,on:{click:()=>{if(multi)cur.has(v)?cur.delete(v):cur.add(v);else cur=v;draft[name]=multi?[...cur]:cur;paint();after&&after(draft[name])}}},l||v));draft[name]=multi?[...cur]:cur;paint();return box}
function field(label,name,val,attrs={}){draft[name]=val??"";const i=el(attrs.tag||"input",{...attrs,tag:null,id:"f-"+name,on:{input:e=>draft[name]=e.target.value}});i.value=draft[name];return[el("label",{for:"f-"+name},label),i]}
const same=a=>a.map(v=>[v,v]);
const head=(title,dlg)=>el("div",{class:"sh"},el("h3",null,title),el("button",{on:{click:()=>dlg.close()}},"Fechar"));

function openForm(type,rec,slot){
 if(!logsReady){alertBox(semDados());return}
 draft={};const d=rec?rec.d:{},sh=$("sheet"),parts=[];
 const nump={inputmode:"decimal",class:"num",placeholder:"0"};
 if(type==="inj"){slot=rec?{day:rec.id.slice(4,14),slot:rec.slot}:slot;
  const meal=logs.find(r=>r.type==="meal"&&Date.now()-r.ts<4*36e5);
  const last=logs.find(r=>r.type==="inj"&&r.d.status==="dada"&&r.id!==rec?.id);
  if(rec)parts.push(banner("bad",`Já existe registo desta injeção (${who(rec)}, ${hm(rec.ts)}). Não repetir a dose. Aqui só se corrige o registo.`));
  else{if(meal&&["nada","pouco"].includes(meal.d.appetite))parts.push(banner("bad",`Última refeição: apetite ${meal.d.appetite}. Ligar ao vet antes de injetar.`));
   if(last&&Date.now()-last.ts<10*36e5)parts.push(banner("bad",`Houve uma dose há menos de 10 h (${hm(last.ts)}). Confirmar antes de injetar.`));
   parts.push(banner("","Atraso de mais de 2 h ou dúvida se a dose entrou: não compensar nem repetir; falar com o vet."))}
  parts.push(el("label",null,"Estado"),seg("status",[["dada","Dada"],["falhada","Falhada"],["incerta","Incerta"]],d.status||"dada"),...field("Unidades (U)","units",d.units??cfg.units,nump))}
 if(type==="meal")parts.push(el("label",null,"Quanto comeu"),seg("appetite",same(["nada","pouco","normal","muito"]),d.appetite));
 if(type==="mood")parts.push(el("label",null,"Humor e atividade"),seg("mood",same(["bem-disposto","normal","apático","estranho"]),d.mood));
 if(type==="water")parts.push(el("label",null,"Quanta água bebeu"),seg("level",same(WATER),d.level));
 if(type==="urine")parts.push(el("label",null,"Quanta urina"),seg("level",same(URINE),d.level),...field("Número de torrões, só se souberem (opcional)","count",d.count,{inputmode:"numeric"}));
 if(type==="weight")parts.push(...field("Peso (kg)","kg",d.kg,nump));
 if(type==="event"){const signs=el("div",null,el("label",null,"Sinais observados"),seg("signs",same(HYPO),d.signs,true),...field("O que se fez","done",d.done));
  const vis=k=>signs.classList.toggle("hidden",k!=="hypo");
  parts.push(el("label",null,"Tipo"),seg("kind",[["hypo","Hipoglicemia"],["vomit","Vómito"],["diarrhea","Diarreia"],["other","Nota ou outra"]],d.kind,false,vis),signs);vis(d.kind)}
 let kind=type;
 if(type==="glucose"||type==="ketones"){const g=el("div",null,...field("Glicemia (mg/dl)","mgdl",d.mgdl,{...nump,inputmode:"numeric"}),...field("Aparelho","device",d.device)),k=el("div",null,...field("Valor ou resultado da tira","value",d.value));
  const vis=v=>{kind=v;g.classList.toggle("hidden",v!=="glucose");k.classList.toggle("hidden",v!=="ketones")};
  if(!rec)parts.push(el("label",null,"Análise"),seg("lab",[["glucose","Glicemia"],["ketones","Cetonas"]],type,false,vis));
  parts.push(g,k);vis(type)}
 if(type==="photo")parts.push(el("label",null,"A foto é de"),seg("cat",same(CATS),d.cat||"Outra"),thumbs(photosOf(rec),"free"));
 parts.push(...field("Data e hora","when",local(rec?rec.ts:Date.now()),{type:"datetime-local"}),...field("Nota","note",rec?.note,{tag:"textarea",rows:2}));
 const msg=el("div",{class:"banner bad hidden",style:"margin-top:12px"});const say=t=>{msg.textContent=t;msg.classList.remove("hidden");msg.scrollIntoView({block:"nearest"})};
 const save=el("button",{class:"pri",on:{click:async()=>{
   const data=collect(kind,say,d);if(!data)return;
   const ts=new Date(draft.when).getTime();if(!ts){say("Falta a data e hora.");return}
   if(ts>Date.now()+6e5){say("A data está no futuro.");return}
   save.disabled=true;save.textContent="A guardar…";
   try{
    const body={type:kind,ts,by:rec?rec.by:(me||""),d:data,note:(draft.note||"").trim(),photos:[...(rec?.photos||[])]};
    if(kind==="inj"){body.slot=slot.slot;
     if(!rec){
      try{await store.create(`inj-${slot.day}-${slot.slot}`,body)}
      catch(e){
       if(e.code==="23505"){say("Esta injeção já foi registada. NÃO repetir a dose. Feche e confirme.");save.textContent="Guardar";store.refresh();return}
       say("Sem ligação: não foi possível confirmar se a dose já foi registada. Confirme com a outra pessoa.");save.textContent="Guardar";save.disabled=false;return}
     }else await store.save(rec.id,body)}
    else await store.save(rec?rec.id:store.newId(),body);
    sh.close()
   }catch(e){say("Não foi possível guardar. "+(e&&e.message||e));save.disabled=false;save.textContent="Guardar"}
 }}},"Guardar");
 const del=rec&&el("button",{class:"bad",on:{click:async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Confirmar apagar";return}try{await store.remove(rec.id);sh.close()}catch(x){say("Não foi possível apagar.")}}}},"Apagar");
 const titles={inj:slot&&`Injeção da ${slotName(slot.slot)}`,meal:"Apetite",mood:"Humor",event:"Ocorrência ou nota",glucose:"Análises",ketones:"Análises"};
 sh.replaceChildren(head(titles[type]||TYPES[type],sh),...parts.filter(Boolean),msg,el("div",{class:"actions"},del||"",save));
 sh.showModal();sh.scrollTop=0}

/* entrada única de fotos: tirar ou escolher, depois dizer de que é */
function openPhotos(files){
 draft={};const sh=$("sheet"),urls=files.map(f=>URL.createObjectURL(f)),done=[];
 const msg=el("div",{class:"banner bad hidden",style:"margin-top:12px"});const say=t=>{msg.textContent=t;msg.classList.remove("hidden")};
 const id=store.newId();
 const save=el("button",{class:"pri",on:{click:async()=>{if(!draft.cat){say("Escolha de que é a foto.");return}
  save.disabled=true;save.textContent="A guardar…";
  try{for(let i=done.length;i<files.length;i++){done.push(await store.upload(await shrink(files[i])))}
   await store.save(id,{type:"photo",ts:Date.now(),by:me||"",d:{cat:draft.cat},note:(draft.note||"").trim(),photos:done});sh.close()}
  catch(e){say("Não foi possível guardar. "+(e&&e.message||e));save.disabled=false;save.textContent="Guardar"}}}},"Guardar");
 sh.replaceChildren(head("Nova foto",sh),el("div",{class:"thumbs free"},urls.map(u=>el("img",{src:u,alt:"Pré-visualização"}))),el("label",null,"A foto é de"),seg("cat",same(CATS),null),...field("Nota","note","",{tag:"textarea",rows:2}),msg,el("div",{class:"actions"},save));
 sh.showModal();sh.scrollTop=0}
$("cam").addEventListener("click",()=>{if(!logsReady){alertBox(semDados());return}$("pick").click()});
$("pick").addEventListener("change",e=>{const f=[...e.target.files];e.target.value="";if(f.length)openPhotos(f)});
function collect(type,say,old={}){const x=draft,bad=t=>{say(t);return null};
 const n=(k,max,label)=>{const v=num(x[k]);return v==null||v<0||v>max?bad("Valor inválido: "+label+"."):v};
 switch(type){
  case"inj":{if(x.status==="falhada")return{status:x.status,conc:cfg.conc};const u=n("units",10,"unidades (máximo 10)");return u==null?null:{status:x.status,units:u,conc:cfg.conc}}
  case"meal":return x.appetite?{appetite:x.appetite}:bad("Escolha o apetite.");
  case"mood":return x.mood?{mood:x.mood}:bad("Escolha o humor.");
  /* ao editar um registo antigo sem escolher nível, os valores antigos mantêm-se */
  case"water":return x.level||old.ml!=null?{...old,...(x.level&&{level:x.level})}:bad("Escolha quanta água.");
  case"urine":{const c=String(x.count).trim()===""?null:n("count",30,"torrões");if(String(x.count).trim()!==""&&c==null)return null;
   if(!x.level&&c==null)return bad("Escolha quanta urina.");return{...(x.level&&{level:x.level}),...(c!=null&&{count:c}),...(!x.level&&old.size&&{size:old.size})}}
  case"weight":{const v=n("kg",20,"peso");return v==null?null:{kg:v}}
  case"event":return!x.kind?bad("Escolha o tipo."):x.kind==="other"&&!x.note.trim()?bad("Escreva a nota."):{kind:x.kind,signs:x.kind==="hypo"?x.signs:[],done:x.kind==="hypo"?x.done.trim():""};
  case"glucose":{const v=n("mgdl",900,"glicemia");return v==null?null:{mgdl:v,device:x.device.trim()}}
  case"ketones":return x.value.trim()?{value:x.value.trim()}:bad("Escreva o resultado.");
  case"photo":return{cat:x.cat};
  default:return x.note.trim()?{}:bad("Escreva a nota.")}}
function alertBox(t){const b=$("big");b.replaceChildren(el("p",null,t),el("div",{class:"actions"},el("button",{class:"pri",on:{click:()=>b.close()}},"Fechar")));b.showModal()}

/* ---------- settings ---------- */
function renderCfg(){
 const f={...cfg},inp=(label,k,attrs={})=>{const i=el("input",{id:"c-"+k,...attrs,on:{input:e=>f[k]=e.target.value}});i.value=f[k];return[el("label",{for:"c-"+k},label),i]};
 const chk=el("input",{type:"checkbox",id:"c-ok",on:{change:e=>f.confirmed=e.target.checked}});chk.checked=f.confirmed;
 const msg=el("div",{class:"small"}),grp=t=>el("div",{class:"group"},t);
 $("cfg").replaceChildren(grp("Insulina"),...inp("Nome","insulin"),...inp("Concentração (U/ml)","conc",{inputmode:"numeric"}),...inp("Seringa","syringe"),...inp("Dose por injeção (U)","units",{inputmode:"decimal"}),el("label",{class:"check"},chk,"O vet confirmou a dose e a seringa"),...inp("Frasco aberto em","opened",{type:"date"}),
  grp("Horários"),...inp("Manhã","am",{type:"time"}),...inp("Noite","pm",{type:"time"}),
  grp("Veterinário"),...inp("Nome","vet"),...inp("Telefone de urgência","vetPhone",{type:"tel"}),...inp("Xarope de glicose indicado","syrup"),
  el("div",{class:"actions",style:"position:static"},el("button",{class:"pri",on:{click:async()=>{const u=num(f.units),c=num(f.conc);if(!(u>0&&u<=10)||!(c>0)||!f.am||!f.pm){msg.textContent="Verifique a dose, a concentração e as horas.";return}
   if(!cfgReady){msg.textContent=semDados();return}
   try{await store.saveConfig({...f,units:u,conc:String(c)});msg.textContent="Guardado."}catch(e){msg.textContent="Não foi possível guardar."}}}},"Guardar ajustes")),msg,
  el("p",{class:"small",style:"margin:28px 2px 4px"},"A entrada fica feita neste aparelho. Não é preciso terminar sessão no dia a dia."),
  el("button",{class:"link",on:{click:async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Tocar outra vez para sair";return}await store.signOut();location.reload()}}},"Terminar sessão"))}

/* ---------- boot ---------- */
const TITLES={hoje:"Rufis",hist:"Histórico",rel:"Para o vet",def:"Ajustes"};
function show(v){for(const s of["hoje","hist","rel","def"])$("v-"+s).classList.toggle("hidden",s!==v);document.querySelectorAll("nav button[data-v]").forEach(b=>b.classList.toggle("on",b.dataset.v===v));$("title").textContent=TITLES[v];scrollTo(0,0)}
document.querySelectorAll("nav button[data-v]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.v)));
$("more").addEventListener("click",()=>{histDays+=30;renderHist()});
$("days").addEventListener("change",renderSummary);
let pdfFile=null;
$("days").addEventListener("change",()=>{pdfFile=null;$("share").classList.add("hidden");$("pdfMsg").textContent=""});
$("pdf").addEventListener("click",async()=>{const m=$("pdfMsg");if(!logsReady){m.textContent=semDados();return}
 m.textContent="A preparar o PDF…";$("share").classList.add("hidden");
 try{pdfFile=new File([await makePdf()],`rufis-${dkey(Date.now())}.pdf`,{type:"application/pdf"});m.textContent="PDF pronto.";$("share").classList.remove("hidden")}catch(e){m.textContent="Não foi possível criar o PDF. "+(e&&e.message||"")}});
/* partilhar num segundo toque: o iPhone só abre a folha de partilha em resposta direta a um toque */
$("share").addEventListener("click",async()=>{if(!pdfFile)return;
 if(navigator.canShare&&navigator.canShare({files:[pdfFile]})){try{await navigator.share({files:[pdfFile]});return}catch(e){if(e.name==="AbortError")return}}
 const u=URL.createObjectURL(pdfFile);el("a",{href:u,download:pdfFile.name}).click();setTimeout(()=>URL.revokeObjectURL(u),60000)});
renderCfg();render();setInterval(render,60000);

let started=false,problem="";
const semDados=()=>problem||"Os registos ainda estão a carregar.";
function onData(data){
 problem="";logs=data.logs;names=data.names;if(data.cfg){cfg={...DEF,...data.cfg}}cfgReady=true;logsReady=true;
 $("status").classList.add("hidden");if(!$("cfg").contains(document.activeElement))renderCfg();render()}
function onError(e){const st=$("status");
 problem=e&&e.code==="no-access"?"Esta conta ainda não tem acesso aos registos do Rufis.":"Sem ligação aos registos. Os dados podem estar desatualizados.";
 st.textContent=problem;
 st.className="banner bad"}
/* neste aparelho fica só o email; a palavra-passe é do gestor de palavras-passe do telemóvel */
const EMAIL_KEY="rufis-email";
function showLogin(on){document.body.classList.toggle("out",on);$("login").classList.toggle("hidden",!on);
 if(!on)return;const e=localStorage.getItem(EMAIL_KEY);if(e){$("email").value=e;$("pass").focus()}}
async function enter(user){me=user.id;if(user.email)localStorage.setItem(EMAIL_KEY,user.email);showLogin(false);if(started)return;started=true;await store.watch(onData,onError)}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();const m=$("loginMsg"),b=e.target.querySelector("button");m.classList.add("hidden");b.disabled=true;
 try{await enter(await store.signIn($("email").value.trim(),$("pass").value))}
 catch(x){m.textContent=x.status===400?"Email ou palavra-passe errados.":"Não foi possível entrar. Verifique a ligação.";m.classList.remove("hidden")}
 b.disabled=false});
/* o iPhone pode reabrir uma cópia guardada: se houver versão nova publicada, recarrega */
const VERSION=(document.querySelector('script[src^="app.js"]').getAttribute("src").split("v=")[1])||"";
async function checkVersion(){try{const t=await(await fetch("./",{cache:"reload"})).text(),m=t.match(/app\.js\?v=(\w+)/);if(m&&m[1]!==VERSION&&!$("sheet").open)location.reload()}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkVersion()});checkVersion();
(async()=>{const u=await store.user();u?enter(u):showLogin(true)})();

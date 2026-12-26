"use strict";
/* Relatório para o veterinário. Descreve os registos; não interpreta nem sugere doses.
   Usa só as fontes do jsPDF (Latin-1) e tem de se ler impresso a preto e branco. */
const buildReport=(()=>{
 const W=210,H=297,M=14,CW=W-2*M,TOP=28,BOTTOM=H-16;
 const INK=[25,25,28],MUT=[105,105,112],LINE=[205,205,210],SOFT=[242,242,244],ACC=[15,118,110];
 const CAT="M37 8C41 13 46 19 49 23C53 22 59 22 63 23C66 19 71 13 75 8C78 16 79 25 78 32C81 37 81 45 77 50C74 54 71 56 69 59C69 66 76 71 81 80C88 92 89 108 82 117C79 121 74 123 68 123L44 123C38 123 30 121 27 114C22 103 24 90 31 80C36 72 43 66 43 59C41 56 38 54 35 50C31 45 31 37 34 32C33 25 34 16 37 8Z";
 const TAIL="M74 118C90 124 106 118 108 104C110 92 100 88 100 78C100 72 104 68 108 69";
 const pad=n=>String(n).padStart(2,"0");
 const dkey=t=>{const d=new Date(t);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
 const hm=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
 const dmy=t=>{const d=new Date(t);return pad(d.getDate())+"/"+pad(d.getMonth()+1)};
 const full=t=>dmy(t)+"/"+new Date(t).getFullYear();
 const wd=t=>["dom","seg","ter","qua","qui","sex","sáb"][new Date(t).getDay()];
 const num=n=>String(Math.round(n*100)/100).replace(".",",");
 /* o valor guardado continua "falhada"; só o nome mostrado mudou */
 const stName=s=>s==="falhada"?"não dada":s;
 const clean=s=>String(s??"").replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"').replace(/[\u2013\u2014]/g,"-").replace(/\u2026/g,"...").replace(/\u2192/g,"->").replace(/[^\x20-\x7E\xA0-\xFF\n]/g,"");
 const EVN={hypo:"Sinais de hipoglicemia",vomit:"Vómito",diarrhea:"Diarreia",other:"Nota"};

 /* escalas: a altura da barra é o nível; "u" = não visto; "m" = só medida (registos antigos) */
 const SCALE={
  meal:{name:"Apetite",key:"appetite",levels:["nada","pouco","normal","muito"],bar:{nada:0,pouco:1,normal:2,muito:3}},
  water:{name:"Água",key:"level",levels:["pouca","normal","muita"],unseen:"não vi",bar:{pouca:1,normal:2,muita:3,menos:1,mais:3,"muito mais":3}},
  urine:{name:"Urina",key:"level",levels:["pouca","normal","muita"],unseen:"não sei",bar:{pouca:1,normal:2,muita:3}},
  mood:{name:"Humor",key:"mood",levels:["bem-disposto","normal","apático","estranho"],letter:{"bem-disposto":"B",normal:"N","apático":"A",estranho:"E"}}};
 const PLAY=[["correr","C"],["fazer patinhas","P"],["arranhar","A"],["ronronar","R"]];
 const actName=a=>a==="fazer patinhas"?"patinhas":a;
 const waterTxt=d=>[{menos:"menos que o habitual",mais:"mais que o habitual","muito mais":"muito mais que o habitual"}[d.level]||d.level,d.ml!=null?num(d.ml)+" ml":""].filter(Boolean).join(", ");
 const urineTxt=d=>[d.level,d.count!=null?d.count+" torrões":"",d.size].filter(Boolean).join(", ");
 const valueTxt=r=>r.type==="meal"?r.d.appetite:r.type==="mood"?r.d.mood:r.type==="water"?waterTxt(r.d):urineTxt(r.d);

 return function({jsPDF,logs,cam=[],cfg,names={},from,now=Date.now(),photo}){
  const doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  let y=TOP;
  const color=c=>doc.setTextColor(...c),stroke=(c,w=.2)=>{doc.setDrawColor(...c);doc.setLineWidth(w)},fill=c=>doc.setFillColor(...c);
  const font=(size,bold,c=INK)=>{doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);color(c)};
  const text=(t,x,yy,o)=>doc.text(clean(t),x,yy,o);
  const wrap=(t,w)=>doc.splitTextToSize(clean(t),w);
   const newPage=()=>{doc.addPage();y=TOP};
  const need=h=>{if(y+h>BOTTOM){newPage();return true}return false};
  const title=(t,h=20)=>{need(h);font(12,true,ACC);text(t,M,y+4);stroke(ACC,.5);doc.line(M,y+6,W-M,y+6);y+=10};

  /* período: não conta como "sem registo" os dias anteriores ao primeiro registo */
  const all=[...logs].sort((a,b)=>a.ts-b.ts);
  const dayOf=r=>r.type==="inj"?r.id.slice(4,14):dkey(r.ts);
  const first=all.length?new Date(dayOf(all[0])+"T00:00").getTime():now;
  const start=new Date(Math.max(from,first));start.setHours(0,0,0,0);
  const days=[];
  for(const d=new Date(start);dkey(d)<=dkey(now);d.setDate(d.getDate()+1))days.push({k:dkey(d),t:new Date(dkey(d)+"T12:00").getTime(),rows:[]});
  const byKey=new Map(days.map(d=>[d.k,d]));
  for(const r of all)byKey.get(dayOf(r))?.rows.push(r);
  const rows=days.flatMap(d=>d.rows);
  const of=(d,type)=>d.rows.filter(r=>r.type===type);
  const lastOf=(d,type)=>of(d,type).pop();
  const inj=(d,slot)=>d.rows.find(r=>r.type==="inj"&&r.slot===slot);
  const isDue=(d,slot)=>new Date(d.k+"T"+cfg[slot]).getTime()+2*36e5<=now;
  const weights=rows.filter(r=>r.type==="weight").map(r=>({t:r.ts,v:r.d.kg}));
  const glucose=rows.filter(r=>r.type==="glucose").map(r=>({t:r.ts,v:r.d.mgdl}));
  const events=rows.filter(r=>r.type==="event");

  /* ---------- página 1: identificação ---------- */
  const pet=cfg.petName||"Rufis";
  font(20,true);text(pet,M,y+6);const nameW=doc.getTextWidth(clean(pet));
  font(10,false,MUT);text(`Gato com diabetes mellitus${pet==="Rufis"?"":" · em casa chamam-lhe Rufis"}`,M+nameW+5,y+6);
  y+=11;
  const info=[
   ["Período",`${full(days[0].t)} a ${full(days[days.length-1].t)} (${days.length} ${days.length===1?"dia":"dias"}; ${days.filter(d=>d.rows.length).length} com registos)`],
   ["Insulina",`${cfg.insulin}, ${cfg.conc} U/ml, seringa ${cfg.syringe}`],
   ["Dose e horas",`${num(cfg.units)} U às ${cfg.am} e às ${cfg.pm} (${cfg.confirmed?"confirmada com o veterinário, segundo os ajustes":"POR CONFIRMAR com o veterinário"})`]];
  if(cfg.opened)info.push(["Frasco aberto em",full(new Date(cfg.opened+"T12:00"))]);
  if(cfg.vet)info.push(["Veterinário",cfg.vet]);
  const lines=info.map(([a,b])=>[a,(font(9.5),wrap(b,CW-36))]);
  const boxH=lines.reduce((s,[,l])=>s+l.length*4.6,0)+5;
  fill(SOFT);doc.roundedRect(M,y,CW,boxH,2,2,"F");y+=6;
  for(const[a,l]of lines){font(9.5,true,MUT);text(a,M+4,y);font(9.5);doc.text(l,M+36,y);y+=l.length*4.6}
  y+=5;

  /* ---------- ocorrências em destaque ---------- */
  const alerts=[];
  for(const d of days)for(const s of["am","pm"]){const r=inj(d,s);if(r&&r.d.status!=="dada")alerts.push({t:new Date(d.k+"T"+cfg[s]).getTime(),head:`Injeção da ${s==="am"?"manhã":"noite"} ${stName(r.d.status)}`,note:r.note})}
  for(const r of events)alerts.push({t:r.ts,head:EVN[r.d.kind]||"Ocorrência",hypo:r.d.kind==="hypo",note:[(r.d.signs||[]).join(", ").toLowerCase(),r.d.done?"feito: "+r.d.done:"",r.note].filter(Boolean).join("; ")});
  alerts.sort((a,b)=>(b.hypo?1:0)-(a.hypo?1:0)||b.t-a.t);
  title("Ocorrências");
  if(!alerts.length){font(9.5,false,MUT);text("Nenhuma ocorrência, injeção não dada ou incerta registada no período.",M,y+1);y+=6}
  for(const a of alerts.slice(0,6)){
   font(9.5,!!a.hypo);const l=wrap(`${dmy(a.t)} ${hm(a.t)}  ${a.head}${a.note?": "+a.note.replace(/\n/g," "):""}`,CW-8);
   if(l.length>2){l.length=2;l[1]=l[1].replace(/.{3}$/,"")+"..."}
   const h=l.length*4.2;if(a.hypo){stroke(INK,.6);doc.rect(M,y-3,CW,h+1.6)}
   doc.text(l,M+2,y+1);y+=h+(a.hypo?2.4:1)}
  if(alerts.length>6){font(8.5,false,MUT);text(`Mais ${alerts.length-6} no registo diário.`,M+2,y+1);y+=5}
  y+=3;

  /* ---------- resumo ---------- */
  title("Resumo do período",45);
  let given=0,missed=0,unsure=0,blank=0;
  for(const d of days)for(const s of["am","pm"]){const r=inj(d,s);if(r)r.d.status==="dada"?given++:r.d.status==="falhada"?missed++:unsure++;else if(isDue(d,s))blank++}
  const pair=(a,b)=>{need(6);font(9.5,true);text(a,M,y+1);font(9.5);const l=wrap(b,CW-30);doc.text(l,M+30,y+1);y+=Math.max(1,l.length)*4.4+1.6;stroke(LINE);doc.line(M,y-2.4,W-M,y-2.4)};
  pair("Insulina",`${given} dadas · ${missed} não dadas · ${unsure} incertas · ${blank} sem registo`);
  if(weights.length){const a=weights[0],b=weights[weights.length-1],diff=b.v-a.v;
   pair("Peso",weights.length===1?`${num(a.v)} kg em ${dmy(a.t)} (uma pesagem)`:`${num(a.v)} kg (${dmy(a.t)}) -> ${num(b.v)} kg (${dmy(b.t)}): ${diff>0?"+":""}${num(diff)} kg (${diff>0?"+":""}${num(diff/a.v*100)}%), ${weights.length} pesagens`)}
  else pair("Peso","sem registo");
  /* com 2 semanas ou mais, mostra também os últimos 7 dias para se ver a mudança */
  const recent=days.length>=14?days.slice(-7):null,before=recent?days.slice(0,-7):days;
  const dist=(type,set)=>{const s=SCALE[type],l=set.flatMap(d=>of(d,type)),seen=set.filter(d=>of(d,type).length).length;
   const count=v=>l.filter(r=>r.d[s.key]===v).length;
   const extra=l.filter(r=>![...s.levels,s.unseen].includes(r.d[s.key]));
   const parts=s.levels.map(v=>[v,count(v)]).filter(([,n])=>n).map(([v,n])=>`${v} ${n}`);
   if(s.unseen&&count(s.unseen))parts.push(`${s.unseen} ${count(s.unseen)}`);
   if(extra.length)parts.push(`outros ${extra.length}`);
   return parts.length?`${parts.join(" · ")} (${seen} de ${set.length} dias)`:"sem registo"};
  for(const type of["meal","water","urine","mood"])
   pair(SCALE[type].name,recent?`Antes: ${dist(type,before)}\nÚltimos 7 dias: ${dist(type,recent)}`:dist(type,days));
  const played=set=>{const l=set.flatMap(d=>of(d,"play")),parts=PLAY.map(([k])=>[k,l.filter(r=>r.d.acts.includes(k)).length]).filter(([,n])=>n).map(([k,n])=>`${actName(k)} ${n}`);
   return parts.length?`${parts.join(" · ")} (${set.filter(d=>of(d,"play").length).length} de ${set.length} dias)`:"sem registo"};
  pair("Brincadeiras",recent?`Antes: ${played(before)}\nÚltimos 7 dias: ${played(recent)}`:played(days));
  font(8,false,MUT);text("Contagem de registos. Água e urina são observações numa casa com 4 gatos, não são medições.",M,y+1);y+=7;

  /* ---------- grelha diária alinhada por datas ---------- */
  const GRID=[["Insulina manhã","am"],["Insulina noite","pm"],["Apetite","meal"],["Água","water"],["Urina","urine"],["Humor","mood"],["Brincadeiras","play"],["Ocorrências","event"]];
  const LAB=27,RH=6.4,PER=31,gridH=GRID.length*RH+9;
  title("Dia a dia",gridH+20);
  const cross=(x,yy)=>{stroke(INK,.6);doc.line(x-1.4,yy-1.4,x+1.4,yy+1.4);doc.line(x-1.4,yy+1.4,x+1.4,yy-1.4)};
  const dot=(x,yy)=>{fill(INK);doc.circle(x,yy,1.35,"F")};
  const bars=(x,yy,n)=>{stroke(INK,.5);if(n===0){doc.line(x-1.6,yy+2,x+1.6,yy+2);font(7,true);text("0",x,yy+.8,{align:"center"});return}
   fill(n===3?INK:n===2?[105,105,110]:[165,165,170]);const h=n*1.5;doc.rect(x-1.4,yy+2.4-h,2.8,h,"F")};
  const none=(x,yy)=>{stroke(LINE,.3);doc.line(x-.8,yy,x+.8,yy)};
  const mark=(x,yy,t,bold)=>{font(7.5,bold);text(t,x,yy+1.3,{align:"center"})};
  const drawCell=(d,key,x,yy)=>{
   if(key==="am"||key==="pm"){const r=inj(d,key);if(!r)return isDue(d,key)?none(x,yy):null;return r.d.status==="dada"?dot(x,yy):r.d.status==="falhada"?cross(x,yy):mark(x,yy,"?",true)}
   if(key==="event"){const l=of(d,"event");if(!l.length)return;const h=l.some(r=>r.d.kind==="hypo");
    if(h){stroke(INK,.5);doc.rect(x-2,yy-2.1,4,4.2)}return mark(x,yy,h?"H":l.some(r=>r.d.kind==="vomit")?"V":l.some(r=>r.d.kind==="diarrhea")?"D":"n",true)}
   if(key==="play"){const l=of(d,"play");if(!l.length)return none(x,yy);
    font(5.5,true);return text(PLAY.filter(([k])=>l.some(r=>r.d.acts.includes(k))).map(([,c])=>c).join(""),x,yy+1,{align:"center"})}
   const s=SCALE[key];let r=lastOf(d,key);if(!r)return none(x,yy);
   /* água e urina têm várias observações por dia: mostra a maior; "não vi/não sei" só conta se não houver outra */
   if(key==="water"||key==="urine"){const h=of(d,key).filter(q=>s.bar[q.d[s.key]]!=null).sort((a,b)=>s.bar[a.d[s.key]]-s.bar[b.d[s.key]]).pop();if(h)r=h}
   const v=r.d[s.key];
   if(s.letter)return mark(x,yy,s.letter[v]||"?",v!=="normal");
   if(v===s.unseen)return mark(x,yy,"?",false);
   if(s.bar[v]==null){stroke(INK,.3);return doc.circle(x,yy,1,"S")}
   bars(x,yy,s.bar[v])};
  /* blocos a partir do fim, para o mais recente ficar sempre completo */
  const blocks=[];for(let e=days.length;e>0;e-=PER)blocks.unshift(days.slice(Math.max(0,e-PER),e));
  for(const block of blocks){
   need(gridH);
   const cw=Math.min(11,(CW-LAB)/(blocks.length>1?PER:block.length));
   const every=cw>=7?1:Math.ceil(8/cw);
   block.forEach((d,i)=>{const x=M+LAB+cw*(i+.5);if((block.length-1-i)%every===0){font(cw>=7?7:6.5,false,MUT);if(cw>=7)text(wd(d.t),x,y+2.5,{align:"center"});text(dmy(d.t),x,y+5.5,{align:"center"})}});
   y+=7;
   GRID.forEach(([name,key],j)=>{const yy=y+j*RH;if(j%2===0){fill(SOFT);doc.rect(M,yy,LAB+cw*block.length,RH,"F")}
    font(8,true);text(name,M+1.5,yy+4.2);block.forEach((d,i)=>drawCell(d,key,M+LAB+cw*(i+.5),yy+RH/2))});
   stroke(LINE,.15);for(let i=0;i<=block.length;i++)doc.line(M+LAB+cw*i,y,M+LAB+cw*i,y+GRID.length*RH);
   y+=GRID.length*RH+4}
  /* legenda */
  need(23);
  let x=M;const key=(draw,label,w,gap=5)=>{draw(x+2,y);font(7.5,false,MUT);text(label,x+gap,y+1.2);x+=w};
  const line=()=>{x=M;y+=5.4};
  key(dot,"dose dada",24);key(cross,"injeção não dada",30);key((a,b)=>mark(a,b,"?",true),"incerta, não vi ou não sei",45);key(none,"sem registo",25);
  line();
  key((a,b)=>{bars(a,b,1);bars(a+4,b,2);bars(a+8,b,3)},"apetite, água e urina: pouco, normal, muito",78,13);
  key((a,b)=>bars(a,b,0),"não comeu",26);key(()=>{},"círculo: só medida",30,0);
  line();font(7.5,false,MUT);text("Humor: B bem-disposto, N normal, A apático, E estranho.",M,y+1.2);
  y+=4.2;text("Ocorrências: H hipoglicemia, V vómito, D diarreia, n nota. Várias no dia: água e urina mostram a maior; o resto, a última.",M,y+1.2);
  y+=4.2;text("Brincadeiras: C correr, P patinhas, A arranhar, R ronronar (junta todas as do dia).",M,y+1.2);
  y+=8;

  /* ---------- gráficos (só com 2 ou mais valores) ---------- */
  const chart=(name,unit,pts,minSpan,step)=>{if(pts.length<2)return;
   title(name,62);const L=M+14,R=W-M-4,T=y+3,B=y+43,vs=pts.map(p=>p.v);
   let lo=Math.min(...vs),hi=Math.max(...vs);const mid=(lo+hi)/2,span=Math.max(minSpan,(hi-lo)*1.3);
   lo=Math.floor((mid-span/2)/step)*step;hi=Math.ceil((mid+span/2)/step)*step;
   const t0=pts[0].t,t1=pts[pts.length-1].t,px=t=>L+(R-L)*(t1===t0?.5:(t-t0)/(t1-t0)),py=v=>B-(B-T)*(v-lo)/(hi-lo);
   let tick=step;while((hi-lo)/tick>5)tick*=2;
   for(let v=lo;v<=hi+1e-9;v+=tick){stroke(LINE,.15);doc.line(L,py(v),R,py(v));font(7.5,false,MUT);text(num(v),L-2,py(v)+1,{align:"right"})}
   font(7.5,false,MUT);text(unit,M,T-1);
   stroke(ACC,.7);pts.forEach((p,i)=>{if(i)doc.line(px(pts[i-1].t),py(pts[i-1].v),px(p.t),py(p.v))});
   const gap=Math.ceil(pts.length/10);let lastX=-99;
   pts.forEach((p,i)=>{fill(INK);doc.circle(px(p.t),py(p.v),.9,"F");
    if((i%gap===0&&px(p.t)-lastX>13&&px(pts[pts.length-1].t)-px(p.t)>13)||i===pts.length-1){lastX=px(p.t);
     font(7.5,true);text(num(p.v),px(p.t),py(p.v)-2,{align:"center"});font(7,false,MUT);text(dmy(p.t),px(p.t),B+4,{align:"center"})}});
   y=B+9};
  chart("Peso","kg",weights,1,.25);
  chart("Glicemia","mg/dl",glucose,100,25);

  /* ---------- câmara: contagem automática, sempre separada do que foi registado à mão ---------- */
  const seen=cam.filter(r=>r.ts>=from&&r.ts<=now).sort((a,b)=>a.ts-b.ts);
  if(seen.length){
   const CC=[["Data",18],["Bebeu",66],["Comeu",60],["Foi à caixa (provável)",38]],cx=CC.reduce((a,[,w])=>[...a,a[a.length-1]+w],[M]);
   const head=()=>{fill([30,30,34]);doc.rect(M,y,CW,6,"F");font(8,true,[255,255,255]);CC.forEach(([n],i)=>text(n,cx[i]+1.5,y+4.1));y+=6};
   title("Visto pela câmara da cozinha",40);
   font(8,false,MUT);const n=wrap("Contagem automática por um programa que reconhece o gato nas imagens; não foi confirmada uma a uma. Pode falhar visitas ou enganar-se no gato, por isso um dia com poucas ou nenhumas visitas não quer dizer que não comeu nem bebeu. Não mede quantidades. Mostra, no máximo, os últimos 30 dias.",CW);
   doc.text(n,M,y+1);y+=n.length*3.5+2;head();
   const cd=new Map();for(const r of seen){const k=dkey(r.ts);if(!cd.has(k))cd.set(k,[]);cd.get(k).push(r)}
   let j=0;for(const l of cd.values()){
    const c=a=>{const v=l.filter(r=>r.acao===a);return v.length?`${v.length} ${v.length===1?"vez":"vezes"}: ${v.map(r=>hm(r.ts)).join(", ")}`:"não visto"};
    const cells=[`${wd(l[0].ts)} ${dmy(l[0].ts)}`,c("bebeu"),c("comeu"),c("caixa")];
    font(8);const w=cells.map((t,i)=>wrap(t,CC[i][1]-3)),h=Math.max(...w.map(t=>t.length))*3.6+2.4;
    if(need(h))head();
    if(j++%2){fill(SOFT);doc.rect(M,y,CW,h,"F")}
    w.forEach((t,i)=>{font(8,i===0,cells[i]==="não visto"?MUT:INK);doc.text(t,cx[i]+1.5,y+3.9)});
    y+=h;stroke(LINE,.15);doc.line(M,y,W-M,y)}
   y+=6}

  /* ---------- registo diário ---------- */
  const COLS=[["Data",18],["Manhã",21],["Noite",21],["Apetite",22],["Água",21],["Urina",24],["Humor",22],["Brincadeiras",23],["Peso",10]];
  const colX=COLS.reduce((a,[,w])=>[...a,a[a.length-1]+w],[M]);
  const header=()=>{fill([30,30,34]);doc.rect(M,y,CW,6,"F");font(8,true,[255,255,255]);COLS.forEach(([n],i)=>text(n,colX[i]+1.5,y+4.1));y+=6};
  title("Registo diário",30);header();
  const injTxt=(d,s)=>{const r=inj(d,s);if(!r)return isDue(d,s)?"sem registo":"";return r.d.status==="dada"?`${hm(r.ts)} · ${num(r.d.units)} U`:stName(r.d.status)};
  days.forEach((d,n)=>{
   const many=type=>{const l=of(d,type);return l.length?l.map(valueTxt).join("; "):"sem registo"};
   const w=lastOf(d,"weight");
   const cells=[`${wd(d.t)} ${dmy(d.t)}`,injTxt(d,"am"),injTxt(d,"pm"),many("meal"),many("water"),many("urine"),many("mood"),of(d,"play").length?PLAY.map(([k])=>k).filter(k=>of(d,"play").some(r=>r.d.acts.includes(k))).map(actName).join(", "):"sem registo",w?num(w.d.kg):""];
   font(8);const wrapped=cells.map((c,i)=>wrap(c,COLS[i][1]-2.5));
   const notes=[];
   for(const r of d.rows){
    let t="";
    if(r.type==="event")t=[EVN[r.d.kind],(r.d.signs||[]).join(", ").toLowerCase(),r.d.done?"feito: "+r.d.done:"",r.note].filter(Boolean).join("; ");
    else if(r.type==="glucose")t=[`Glicemia ${num(r.d.mgdl)} mg/dl`,r.d.device,r.note].filter(Boolean).join("; ");
    else if(r.type==="ketones")t=[`Cetonas: ${r.d.value}`,r.note].filter(Boolean).join("; ");
    else if(r.note){const what={inj:"Injeção",meal:"Refeição",mood:"Humor",play:"Brincadeiras",water:"Água",urine:"Urina",weight:"Peso",note:"Nota",photo:null}[r.type];if(what)t=`${what}: ${r.note}`}
    if(t)notes.push(...wrap(`${hm(r.ts)}  ${t.replace(/\n/g," ")}${names[r.by]?` (${names[r.by]})`:""}`,CW-25))}
   const rowH=Math.max(...wrapped.map(l=>l.length))*3.6+2.4;
   const h=rowH+(notes.length?notes.length*3.5+1.2:0);
   if(need(Math.min(h,BOTTOM-TOP-10)))header();
   if(n%2){fill(SOFT);doc.rect(M,y,CW,Math.min(h,BOTTOM-y),"F")}
   wrapped.forEach((l,i)=>{const empty=cells[i]==="sem registo";font(8,i===0,empty?MUT:INK);doc.text(l,colX[i]+1.5,y+3.9)});
   y+=rowH;
   for(const l of notes){if(need(4))header();font(7.8,false,MUT);doc.text(l,colX[1]+1.5,y+2.4);y+=3.5}
   if(notes.length)y+=1.2;
   stroke(LINE,.15);doc.line(M,y,W-M,y)});

  /* ---------- fotos ---------- */
  const TYPE={meal:"Refeição",water:"Água",urine:"Urina",weight:"Peso",inj:"Injeção",mood:"Humor",play:"Brincadeiras",event:"Ocorrência",note:"Nota",glucose:"Glicemia",ketones:"Cetonas"};
  const pics=rows.flatMap(r=>(r.photos||[]).map(id=>({id,r})));
  return(async()=>{
   const shown=pics.slice(-24),loaded=[];
   if(photo)for(const p of shown){const im=await photo(p.id);if(im)loaded.push({...p,im})}
   if(shown.length){
    y+=6;title("Fotografias",78);
    if(pics.length>shown.length||loaded.length<shown.length){font(8,false,MUT);text(`${loaded.length} de ${pics.length} fotografias do período.`,M,y);y+=4}
    const cw=(CW-8)/3,ih=50,ch=ih+13;
    loaded.forEach(({r,im},i)=>{const c=i%3;if(c===0)need(ch);
     const px=M+c*(cw+4),k=Math.min(cw/im.w,ih/im.h),w=im.w*k,h=im.h*k;
     fill(SOFT);doc.rect(px,y,cw,ih,"F");doc.addImage(im.data,"JPEG",px+(cw-w)/2,y+(ih-h)/2,w,h);
     font(8,true);text(`${dmy(r.ts)} ${hm(r.ts)} · ${r.type==="photo"?r.d.cat:TYPE[r.type]}`,px,y+ih+4);
     if(r.note){font(7.5,false,MUT);doc.text(wrap(r.note.replace(/\n/g," "),cw).slice(0,2),px,y+ih+7.8)}
     if(c===2||i===loaded.length-1)y+=ch})}
   decorate();
   return doc})();

  /* cabeçalho e rodapé em todas as páginas */
  function decorate(){
   const shape=(d,s,ox,oy)=>{for(const[,c,args]of d.matchAll(/([MCLZ])([^MCLZ]*)/g)){const a=(args.match(/-?[\d.]+/g)||[]).map((v,i)=>(i%2?oy:ox)+v*s);
     if(c==="M")doc.moveTo(...a);else if(c==="L")doc.lineTo(...a);else if(c==="C")doc.curveTo(...a);else doc.close()}};
   const n=doc.getNumberOfPages();
   for(let i=1;i<=n;i++){doc.setPage(i);
    const s=.11,ox=M-18*s,oy=8-4*s;fill(ACC);shape(CAT,s,ox,oy);doc.fill();
    stroke(ACC,9*s);doc.setLineCap(1);shape(TAIL,s,ox,oy);doc.stroke();doc.setLineCap(0);
    font(11,true);text("Diário do Rufis",M+13,14);font(8.5,false,MUT);text("Relatório para o veterinário",M+13,18.5);
    text(`${full(days[0].t)} a ${full(days[days.length-1].t)}`,W-M,14,{align:"right"});
    stroke(LINE,.3);doc.line(M,23,W-M,23);doc.line(M,H-12,W-M,H-12);
    font(7.5,false,MUT);text(`Registos feitos em casa. Gerado em ${full(now)} às ${hm(now)}.`,M,H-7.5);
    text(`Página ${i} de ${n}`,W-M,H-7.5,{align:"right"})}}
 };
})();

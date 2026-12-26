"use strict";
/* Separador Câmara: o que a câmara da cozinha viu o Rufis fazer. Quem cria os registos é o programa no Mac; na app podem ser confirmados, corrigidos ou apagados.
   Aparece também no Hoje e no Histórico, e numa secção própria do relatório para o vet; os dados ficam à parte dos registos feitos à mão. */
const CAM={bebeu:["Bebeu","water","Vezes que bebeu"],comeu:["Comeu","meal","Vezes que comeu"],caixa:["Foi à caixa","urine","Idas à caixa"]};
let camDays=2;
const camDur=s=>!s?"":s<60?`${s} s`:`${Math.floor(s/60)} min${s%60?" "+pad(s%60)+" s":""}`;
const camSub=r=>[hm(r.ts),camDur(r.dur),r.certo?"":"provável"].filter(Boolean).join(" · ");
const CAM_DE={water:"bebeu",meal:"comeu",urine:"caixa"};
/* linha do Histórico */
const camEntry=r=>el("div",null,item(CAM[r.acao][1],CAM[r.acao][0],camSub(r)+" · câmara",()=>camPhoto(r)));
/* acrescento às linhas do Hoje: última vez que a câmara viu, e quantas */
function camHoje(tipo,dia){const l=cam.filter(r=>r.acao===CAM_DE[tipo]&&dkey(r.ts)===dia);
 return l.length?`${CAM[l[0].acao][0]} às ${hm(l[0].ts)}${l[0].certo?"":" (provável)"}${l.length>1?` · ${l.length} vezes`:""} · câmara`:""}
/* resumo do período no separador Vet */
const camResumo=from=>{const l=cam.filter(r=>r.ts>=from);return Object.keys(CAM).map(k=>[k,l.filter(r=>r.acao===k).length]).filter(([,n])=>n).map(([k,n])=>`${CAM[k][0].toLowerCase()}: ${n}${k==="caixa"?" (provável)":""}`).join(" · ")||"sem registos"};
function camPhoto(r){const b=$("big");
 const msg=el("div",{class:"banner bad hidden"});
 /* corrigir o que a câmara viu: confirmar, mudar a ação ou apagar */
 /* nada abre a cor: o botão só muda de cor quando é tocado */
 const fix=patch=>async e=>{const x=e.currentTarget;x.classList.add("on");msg.classList.add("hidden");
  try{await Promise.all([store.updateCam(r.id,patch),new Promise(ok=>setTimeout(ok,350))]);b.close()}
  catch(_){x.classList.remove("on");msg.textContent="Não foi possível guardar. Verifique a ligação.";msg.classList.remove("hidden")}};
 /* o título recebe o foco ao abrir: sem isto o navegador marca o primeiro botão e parece que está escolhido */
 const title=el("h3",{class:"camtitle",tabindex:"-1",autofocus:true},`Registado: ${CAM[r.acao][0]}${r.certo?"":" (provável)"}`);
 b.replaceChildren(title,photoImg(r.foto,{alt:CAM[r.acao][0]}),el("p",{class:"small"},`${dmy(r.ts)} ${[hm(r.ts),camDur(r.dur)].filter(Boolean).join(" · ")}`),
  r.certo?"":el("div",{class:"seg"},el("button",{on:{click:fix({certo:true})}},`Confirmar: ${CAM[r.acao][0].toLowerCase()}`)),
  el("label",null,"Se não foi isso, toque no que foi"),
  el("div",{class:"seg"},Object.entries(CAM).filter(([k])=>k!==r.acao).map(([k,v])=>el("button",{on:{click:fix({acao:k,certo:true})}},v[0]))),
  msg,
  el("div",{class:"actions"},
   el("button",{class:"bad",on:{click:async e=>{const x=e.currentTarget;if(!x.dataset.sure){x.dataset.sure=1;x.textContent="Confirmar apagar";return}try{await store.removeCam(r);b.close()}catch(_){x.textContent="Não foi possível apagar"}}}},"Não é isto, apagar"),
   el("button",{class:"pri",on:{click:()=>b.close()}},"Fechar")));b.showModal()}
function renderCam(rows){
 const days=new Map();for(const r of rows){if(!CAM[r.acao])continue;const k=dkey(r.ts);if(!days.has(k))days.set(k,[]);days.get(k).push(r)}
 const out=[];
 for(const l of[...days.values()].slice(0,camDays))out.push(
  el("div",{class:"day"},new Date(l[0].ts).toLocaleDateString("pt-PT",{weekday:"long",day:"numeric",month:"long"})),
  el("div",{class:"stats"},Object.entries(CAM).map(([k,v])=>el("div",{class:"stat"},el("b",null,String(l.filter(r=>r.acao===k).length)),el("span",null,v[2])))),
  el("div",{class:"list camlist"},l.map(r=>el("button",{class:"item",on:{click:()=>camPhoto(r)}},photoImg(r.foto,{alt:""}),el("span",{class:"t"},el("b",null,CAM[r.acao][0]),el("span",null,camSub(r))),icon("chev","chev")))));
 $("camara").replaceChildren(...(out.length?out:[el("div",{class:"card small"},"Ainda sem registos da câmara.")]),el("p",{class:"small"},"Visto pela câmara da cozinha. Pode falhar visitas ou enganar-se no gato, por isso não substitui o que vocês registam."));
 $("camMore").classList.toggle("hidden",days.size<=camDays)}

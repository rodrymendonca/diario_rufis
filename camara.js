"use strict";
/* Separador Câmara: o que a câmara da cozinha viu o Rufis fazer. Só mostra; quem escreve é o programa no Mac.
   Fica à parte dos registos feitos à mão e não entra no relatório para o vet. */
const CAM={bebeu:["Bebeu","water","Vezes que bebeu"],comeu:["Comeu","meal","Vezes que comeu"],caixa:["Foi à caixa","urine","Idas à caixa"]};
let camDays=2;
const camDur=s=>!s?"":s<60?`${s} s`:`${Math.floor(s/60)} min${s%60?" "+pad(s%60)+" s":""}`;
const camSub=r=>[hm(r.ts),camDur(r.dur),r.certo?"":"provável"].filter(Boolean).join(" · ");
function camPhoto(r){const b=$("big");
 b.replaceChildren(photoImg(r.foto,{alt:CAM[r.acao][0]}),el("p",{class:"small"},`${CAM[r.acao][0]} · ${dmy(r.ts)} ${camSub(r)}`),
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

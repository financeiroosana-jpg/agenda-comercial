/* Agenda Rede Osana (site com login, dados no Supabase).
   Cada pessoa lê e grava só os próprios itens; assistente e responsável também leem os itens um do outro, sem alterar; o master lê os de todos. Quem garante isso é o banco (banco.sql), não esta tela.
   Tipos de item: cals (agendas), lists (listas de tarefas), events, tasks. "_d" é o dono e "_v" a versão, só em memória.
   Datas são texto local AAAA-MM-DD e horas HH:MM (horário de Brasília); nada passa por UTC. */
{
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ic=n=>`<i class="ms" aria-hidden="true">${n}</i>`;
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- datas ---------- */
const p2=n=>String(n).padStart(2,'0');
const D=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const iso=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const add=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)};
const mdays=(y,m)=>new Date(y,m+1,0).getDate();
const addM=(s,n)=>{const d=D(s),t=new Date(d.getFullYear(),d.getMonth()+n,1,12);t.setDate(Math.min(d.getDate(),mdays(t.getFullYear(),t.getMonth())));return iso(t)};
const diff=(a,b)=>Math.round((D(b)-D(a))/864e5);
const dow=s=>D(s).getDay();
const mins=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};
const hhmm=n=>p2(Math.floor(n/60))+':'+p2(n%60);
const today=()=>iso(new Date());
const nowM=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const E0='2020-01-01',abs=(d,t)=>diff(E0,d)*1440+(t?mins(t):0);
const unabs=n=>[add(E0,Math.floor(n/1440)),hhmm(((n%1440)+1440)%1440)];
const nowA=()=>abs(today())+nowM();
const F=o=>{const f=new Intl.DateTimeFormat('pt-BR',o);return s=>f.format(D(s))};
const fMY=F({month:'long',year:'numeric'}),fM=F({month:'long'}),fm=F({month:'short'}),fDM=F({day:'numeric',month:'long'}),fDMY=F({day:'numeric',month:'long',year:'numeric'}),fdmy=F({day:'numeric',month:'short',year:'numeric'}),fW=F({weekday:'long'}),fw=F({weekday:'short'}),fL=F({weekday:'long',day:'numeric',month:'long'}),fS=F({weekday:'short',day:'numeric',month:'short'}),fdm=F({day:'numeric',month:'short'});
const sameY=s=>s.slice(0,4)===today().slice(0,4);
const dLong=s=>cap(fL(s))+(sameY(s)?'':' de '+s.slice(0,4)),dShort=s=>fS(s)+(sameY(s)?'':' de '+s.slice(0,4));
const WD=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'],WI=['D','S','T','Q','Q','S','S'];
const wkStart=d=>add(d,-((dow(d)-(S.mon?1:0)+7)%7));

/* ---------- cores ---------- */
const COLORS=[['Rabanete','#ad1457'],['Flor de cerejeira','#d81b60'],['Flamingo','#e67c73'],['Tomate','#d50000'],['Tangerina','#f4511e'],['Abóbora','#ef6c00'],['Manga','#f09300'],['Banana','#f6bf26'],['Cidra','#e4c441'],['Abacate','#c0ca33'],['Pistache','#7cb342'],['Manjericão','#0b8043'],['Sálvia','#33b679'],['Eucalipto','#009688'],['Pavão','#039be5'],['Cobalto','#4285f4'],['Lavanda','#7986cb'],['Mirtilo','#3f51b5'],['Glicínia','#b39ddb'],['Ametista','#9e69af'],['Uva','#8e24aa'],['Cacau','#795548'],['Grafite','#616161'],['Bétula','#a79b8e'],['Azul Osana','#00a9e0'],['Marinho Osana','#003865'],['Laranja Osana','#ffb81c']];
const hex=(c,d)=>/^#[0-9a-f]{6}$/i.test(c||'')?c:d;
const inkOn=c=>{const L=[1,3,5].map(i=>parseInt(c.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4),l=.2126*L[0]+.7152*L[1]+.0722*L[2];return 1.05/(l+.05)>3.6?'#fff':'#1f1f1f'};
const cv=c=>`--c:${c};--t:${inkOn(c)}`;

/* ---------- estado ---------- */
let KEY='',SEEN='',seen=[];
const S={view:innerWidth<680?'d':'w',mode:'cal',date:today(),hide:{},lhide:{},phide:{},weekend:true,showDone:true,mon:false,noside:false,tcolor:'#3f51b5'};
/* preferências ficam separadas por pessoa, para quem divide o computador */
function prefs(){
  KEY='agenda-comercial:'+ME.id;SEEN=KEY+':avisos';
  try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'));seen=JSON.parse(localStorage.getItem(SEEN)||'[]')}catch{}
  S.date=today();if(S.mode==='rh')S.mode='cal';if(innerWidth<=900)S.noside=true;
}
const save=()=>{try{const{date,...r}=S;if(innerWidth<=900)delete r.noside;localStorage.setItem(KEY,JSON.stringify(r))}catch{}};
const DB={cals:[],lists:[],events:[],tasks:[]};
let sb=null,ME={id:null},PES=[],VIN=[],Q='',INST=new Map(),ED=null,drag=null,noClick=false,allOpen=false,fresh=true;
const canW=()=>!!ME.id,own=o=>!o._d||o._d===ME.id,master=()=>ME.papel==='master';
/* vínculos: o responsável vê a agenda do assistente; o assistente só vê a do responsável do setor Comercial (quem garante é o banco, privado.visiveis). O responsável também inclui atividades na do assistente; no resto, nenhum altera nada na do outro */
const resp=(id=ME.id)=>VIN.filter(v=>v.assistente===id).map(v=>v.responsavel),assi=(id=ME.id)=>VIN.filter(v=>v.responsavel===id).map(v=>v.assistente),abre=id=>(pes(id)?.setor||'').toLowerCase()==='comercial',liga=id=>assi().includes(id)||resp().includes(id)&&abre(id),nomes=ids=>ids.map(i=>pes(i)?.nome).filter(Boolean).join(', ');
const pes=id=>PES.find(p=>p.id===id),team=()=>PES.filter(p=>p.id!==ME.id&&(master()||liga(p.id))),pcor=id=>hex(pes(id)?.cor,'#616161'),tagOf=o=>own(o)?'':pes(o._d)?.nome||'Equipe';
const cals=()=>{const l=DB.cals.filter(own);return l.length?l:[{id:'c-'+ME.id,name:'Minha agenda',color:'#003865'}]};
const corT=()=>hex(S.tcolor,'#3f51b5');
const lists=()=>{const l=DB.lists.filter(own);return l.length?l:[{id:'l-'+ME.id,name:'Minhas tarefas'}]};
const calOf=e=>own(e)?cals().find(c=>c.id===e.cal)||cals()[0]:DB.cals.find(c=>c.id===e.cal&&c._d===e._d)||{id:'',name:'Agenda',color:'#616161'};
const listOf=t=>own(t)?lists().find(l=>l.id===t.list)||lists()[0]:DB.lists.find(l=>l.id===t.list&&l._d===t._d)||{id:'',name:'Tarefas'};
const clean=o=>{const{id,_d,_v,...r}=o;if(!r.org)delete r.org;if(!r.por)delete r.por;if(!r.ped)delete r.ped;return JSON.parse(JSON.stringify(r))};
/* "org" marca a cópia de um convite aceito: {id e nome de quem convidou, item original}. O que é comum só quem convidou altera */
/* "por" marca a atividade que o responsável incluiu na agenda do assistente: {id e nome dele}. Enquanto houver vínculo, só ele altera e exclui; o assistente conclui e escolhe o aviso */
const trava=o=>own(o)&&!!o.por&&resp().includes(o.por.id)&&pes(o.por.id)?.ativo!==false,mando=o=>!own(o)&&o.por?.id===ME.id&&assi().includes(o._d),subs=()=>assi().map(pes).filter(p=>p?.ativo);
const edita=o=>own(o)?!o.org&&!trava(o):mando(o),raiz=o=>o.org?.item||o.id;
const newId=()=>[...crypto.getRandomValues(new Uint8Array(14))].map(b=>b.toString(16).padStart(2,'0')).join('');

/* aceita só registros no formato esperado */
const RC=/^([0-9A-Z]{12}\d{2}|\d{11})$/,RD=/^\d{4}-\d\d-\d\d$/,RP=/^[0-9a-z-]{20,64}\|(x|\d{4}-\d\d-\d\d)$/,RT=/^([01]\d|2[0-3]):[0-5]\d$/;
function norm(c,o){
  if(c==='cals'||c==='lists')return{...o,name:String(o.name||'Sem nome'),color:hex(o.color,'#003865')};
  o={...o,title:String(o.title||''),desc:String(o.desc||''),ex:Array.isArray(o.ex)?o.ex:[],rec:o.rec&&'dwmy'.includes(o.rec.f)?o.rec:null,forn:RC.test(o.forn)?o.forn:null,guests:Array.isArray(o.guests)?o.guests.filter(g=>g&&(g.id||g.n)):[],org:o.org?.id&&o.org.item?o.org:null,por:o.por?.id?o.por:null,ped:RP.test(o.ped)?o.ped:null};
  if(c==='tasks'){o.d1=RD.test(o.d1)?o.d1:null;o.t1=o.d1&&RT.test(o.t1)?o.t1:null;o.done=o.done&&typeof o.done==='object'?o.done:{};if(!o.d1)o.rec=null;return o}
  if(!RD.test(o.d1))return null;
  o.d2=RD.test(o.d2)&&o.d2>=o.d1?o.d2:o.d1;o.loc=String(o.loc||'');
  if(!RT.test(o.t1)||!RT.test(o.t2))o.allDay=true;
  return o;
}

/* ---------- repetição ---------- */
function nth(y,m,wd,n){const f=(wd-new Date(y,m,1).getDay()+7)%7+1;let d=f+(n-1)*7;const L=mdays(y,m);if(n===9){d=f;while(d+7<=L)d+=7}return d<=L?`${y}-${p2(m+1)}-${p2(d)}`:null}
function occ(it,a,b){
  const s=it.d1;if(!s)return[];
  const span=it.d2?diff(s,it.d2):0,r=it.rec;
  if(!r)return s<=b&&add(s,span)>=a?[s]:[];
  const out=[],ex=new Set(it.ex),n=Math.max(1,r.n|0),lim=r.until&&r.until<b?r.until:b,lo=add(a,-span);let c=0;
  const push=d=>{if(d<s)return true;if(d>lim)return false;if(r.count&&++c>r.count)return false;if(d>=lo&&!ex.has(d))out.push(d);return true};
  const jump=(from,step)=>r.count||lo<=from?0:Math.max(0,Math.floor(diff(from,lo)/step)-1);
  if(r.f==='d')for(let k=jump(s,n);push(add(s,k*n));k++);
  else if(r.f==='w'){const w0=add(s,-dow(s)),wd=(r.wd?.length?[...r.wd]:[dow(s)]).sort();for(let k=jump(w0,7*n),go=true;go;k++)for(const w of wd)if(!push(add(w0,k*7*n+w))){go=false;break}}
  else{const d0=D(s),y0=d0.getFullYear(),m0=d0.getMonth(),dd=d0.getDate(),st=r.f==='y'?12*n:n,k0=r.f==='m'&&r.by==='sem'?Math.ceil(dd/7):r.by==='ult'?9:0;
    for(let k=jump(s,st*31);;k++){const M=m0+k*st,y=y0+Math.floor(M/12),m=M%12;if(`${y}-${p2(m+1)}-01`>lim)break;const d=k0?nth(y,m,dow(s),k0):dd<=mdays(y,m)?`${y}-${p2(m+1)}-${p2(dd)}`:null;if(d&&!push(d))break}}
  return out;
}
const ORD=['','primeir','segund','terceir','quart','quint'];
const ordDow=(k,w)=>{const f=w>0&&w<6;return(f?'na ':'no ')+(k==='u'?'últim':ORD[k])+(f?'a ':'o ')+WD[w]};
function recText(r,d){
  if(!r)return'';const n=r.n||1,wd=(r.wd?.length?r.wd:[dow(d)]).slice().sort();let t;
  if(r.f==='d')t=n>1?`A cada ${n} dias`:'Todos os dias';
  else if(r.f==='w')t=n===1&&wd.join()==='1,2,3,4,5'?'Todos os dias da semana (segunda a sexta-feira)':(n>1?`A cada ${n} semanas: `:'Semanal: cada ')+wd.map(w=>WD[w]).join(', ');
  else if(r.f==='m')t=(n>1?`A cada ${n} meses `:'Mensal ')+(r.by==='sem'?ordDow(Math.ceil(D(d).getDate()/7),dow(d)):r.by==='ult'?ordDow('u',dow(d)):`no dia ${D(d).getDate()}`);
  else t=(n>1?`A cada ${n} anos em `:'Anual em ')+fDM(d);
  return t+(r.until?`, até ${fdmy(r.until)}`:r.count?`, ${r.count} ${r.count>1?'vezes':'vez'}`:'');
}
const shiftRec=(r,n)=>r&&r.f==='w'&&r.wd&&n%7?{...r,wd:r.wd.map(w=>((w+n)%7+7)%7)}:r;

/* ---------- feriados e datas do varejo ---------- */
const HY={};
function hol(y){
  if(HY[y])return HY[y];
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,g=Math.floor((8*b+13)/25),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),P=`${y}-${p2(mo)}-${p2((h+l-7*m+114)%31+1)}`,N='Feriado nacional',O='Ponto facultativo',C='Data comemorativa';
  return HY[y]=[[`${y}-01-01`,'Confraternização Universal',N],[add(P,-48),'Carnaval',O],[add(P,-47),'Carnaval',O],[add(P,-46),'Quarta-feira de Cinzas',O],[`${y}-03-15`,'Dia do Consumidor',C],[add(P,-2),'Sexta-feira Santa',N],[P,'Páscoa',C],[`${y}-04-21`,'Tiradentes',N],[`${y}-05-01`,'Dia do Trabalho',N],[nth(y,4,0,2),'Dia das Mães',C],[add(P,60),'Corpus Christi',O],[`${y}-06-12`,'Dia dos Namorados',C],[nth(y,7,0,2),'Dia dos Pais',C],[`${y}-09-07`,'Independência do Brasil',N],[`${y}-10-12`,'Nossa Senhora Aparecida',N],[`${y}-10-12`,'Dia das Crianças',C],[`${y}-11-02`,'Finados',N],[`${y}-11-15`,'Proclamação da República',N],[`${y}-11-20`,'Dia da Consciência Negra',N],[add(nth(y,10,4,4),1),'Black Friday',C],[`${y}-12-24`,'Véspera de Natal',O],[`${y}-12-25`,'Natal',N],[`${y}-12-31`,'Véspera de Ano-Novo',O]].map(([d,title,tipo],n)=>({id:y+'-'+n,d,title,tipo}));
}

/* ---------- ocorrências ---------- */
function fin(x){
  if(x.allDay){x.a0=abs(x.d1);x.a1=abs(x.d2)+1440}else{x.a0=abs(x.d1,x.t1);x.a1=x.kind==='t'?x.a0+30:Math.max(x.a0,abs(x.d2,x.t2))}
  x.bar=x.allDay||x.a1-x.a0>=1440;
  x.e=x.bar?(x.allDay?x.d2:unabs(x.a1-1)[0]):x.d1;
  x.past=x.kind!=='t'&&x.kind!=='g'&&x.a1<=nowA();
  return x;
}
const mkE=(it,d)=>fin({kind:'e',k:`e:${it.id}|${d}`,it,d,d1:d,d2:add(d,diff(it.d1,it.d2)),t1:it.t1,t2:it.t2,allDay:!!it.allDay,title:it.title||'(Sem título)',tag:tagOf(it),color:own(it)?hex(it.color,calOf(it).color):pcor(it._d)});
const dk=(it,d)=>it.rec?d:'x';
function mkT(it,d){const x={kind:'t',k:`t:${it.id}|${d||''}`,it,d,d1:d,d2:d,t1:it.t1,allDay:!it.t1,title:it.title||'(Sem título)',tag:tagOf(it),color:own(it)?hex(it.color,corT()):pcor(it._d),done:!!it.done[dk(it,d)]};if(d)fin(x);x.late=!!d&&!x.done&&(x.allDay?d<today():x.a0<nowA());return x}
const mkH=h=>fin({kind:'h',k:`h:${h.id}|${h.d}`,it:h,d:h.d,d1:h.d,d2:h.d,allDay:true,title:h.title,color:'#0b8043'});
function byKey(k){const[h,d]=k.split('|'),id=h.slice(2);if(h[0]==='h'){const o=hol(+id.slice(0,4)).find(o=>o.id===id);return o&&mkH(o)}const it=DB[h[0]==='e'?'events':'tasks'].find(i=>i.id===id);if(!it||(d&&!occ(it,d,d).includes(d)))return null;return h[0]==='e'?mkE(it,d):mkT(it,d||null)}
const byTime=(a,b)=>b.bar-a.bar||(a.bar?a.d1<b.d1?-1:a.d1>b.d1?1:diff(b.d1,b.e)-diff(a.d1,a.e):a.a0-b.a0||b.a1-a.a1)||a.title.localeCompare(b.title);
function inst(a,b,every){
  let out=[];
  for(const e of DB.events)if(every||(own(e)?!S.hide[calOf(e).id]:!S.phide[e._d]))for(const d of occ(e,a,b))out.push(mkE(e,d));
  for(const t of DB.tasks)if(every||(own(t)?!S.hide._t:!S.phide[t._d]))for(const d of occ(t,a,b))out.push(mkT(t,d));
  if(every||!S.hide._h)for(let y=+a.slice(0,4);y<=+b.slice(0,4);y++)for(const h of hol(y))if(h.d>=a&&h.d<=b)out.push(mkH(h));
  if(!every){
    /* convite aceito está na agenda de mais de uma pessoa: na tela aparece uma vez, de preferência a minha */
    const v=new Map(),peso=x=>own(x.it)?2:x.it.org?0:1;for(const x of out)if(x.kind!=='h'){const k=x.kind+raiz(x.it)+x.d,o=v.get(k);if(!o||peso(x)>peso(o))v.set(k,x)}
    out=out.filter(x=>x.kind==='h'||v.get(x.kind+raiz(x.it)+x.d)===x&&(x.kind!=='t'||S.showDone||!x.done));
    if(drag?.pv){const x=drag.x&&out.find(o=>o.k===drag.x.k);if(x)fin(Object.assign(x,drag.pv));else if(!drag.x)out.push(fin({kind:'g',k:'g',it:{},title:'(Sem título)',color:cals()[0].color,...drag.pv}))}
    const r=ED&&!ED.full&&!ED.dr.src?ED.dr:null;
    if(r&&r.d1)out.push(fin({kind:'g',k:'g',it:{},title:r.title||(r.kind==='e'?'(Sem título)':'(Nova tarefa)'),color:hex(r.color,padrao(r)),allDay:r.kind==='e'?r.allDay:!r.t1,d1:r.d1,d2:r.kind==='e'?r.d2:r.d1,t1:r.t1,t2:r.kind==='e'?r.t2:hhmm(Math.min(1439,mins(r.t1||'00:00')+30))}));
  }
  return out.sort(byTime);
}
const lateTasks=()=>DB.tasks.filter(own).map(curTask).filter(x=>x&&x.d1&&x.d1<today()&&!x.done).sort(byTime);

/* ---------- desenho ---------- */
const reg=x=>(INST.set(x.k,x),x);
const ttl=x=>{const f=x.it?.forn&&FORN.get(x.it.forn)?.razao;return x.title+(f&&!nrm(x.title).includes(nrm(f))?' · '+f:'')+(x.tag?' · '+x.tag:'')};
const st=x=>(x.done?' done':x.past?' past':'')+(x.kind==='g'?' ghost':'')+(x.kind==='t'?' tk':'')+(drag?.moved&&drag.x?.k===x.k?' drag':'');
/* cor de quem não tem cor própria: a da agenda, ou a das Tarefas */
const padrao=o=>o.kind==='t'?corT():calOf(o).color;
/* bolinha da tarefa: clicar nela conclui direto no calendário; no resto da tarefa, abre os detalhes */
const tic=x=>{if(x.kind!=='t')return'';const i=ic(x.done?'check_circle':'radio_button_unchecked');return own(x.it)?`<span class="tck" data-ck="${esc(x.k)}" title="${x.done?'Marcar como não concluída':'Marcar como concluída'}">${i}</span>`:i};
const when=x=>x.allDay?(x.d1===x.d2?dLong(x.d1):`${dShort(x.d1)} – ${dShort(x.d2)}`):x.kind==='t'?`${dLong(x.d1)}, ${x.t1}`:x.d1===x.d2?`${dLong(x.d1)}, ${x.t1} – ${x.t2}`:`${dShort(x.d1)}, ${x.t1} – ${dShort(x.d2)}, ${x.t2}`;
const lbl=x=>esc(`${x.kind==='t'?(x.done?'Tarefa concluída: ':'Tarefa: '):''}${ttl(x)}, ${when(x)}`);
function barH(x,style='',cl,cr){reg(x);const dot=!x.bar;return`<button class="ev bar${dot?' dotted':''}${st(x)}${cl?' cl':''}${cr?' cr':''}" data-k="${esc(x.k)}" style="${cv(x.color)};${style}" aria-label="${lbl(x)}">${tic(x)}${dot?`<small>${x.t1}</small><span class="tt">${esc(ttl(x))}</span>`:`<span class="tt">${!x.allDay&&!cl?x.t1+' ':''}${esc(ttl(x))}</span>`}</button>`}
function lanes(list,days){
  const used=[],out=[];
  for(const x of list){let c0=days.findIndex(d=>d>=x.d1),c1=-1;days.forEach((d,i)=>{if(d<=x.e)c1=i});if(c0<0||c1<c0)continue;let l=0;for(;;l++){used[l]??=[];let ok=true;for(let c=c0;c<=c1;c++)if(used[l][c])ok=false;if(ok)break}for(let c=c0;c<=c1;c++)used[l][c]=1;out.push({x,c0,c1,l})}
  return{out,n:used.length,at:c=>{let m=0;used.forEach((u,i)=>{if(u[c])m=i+1});return m}};
}
function pack(segs){
  segs.sort((a,b)=>a.s-b.s||b.e-a.e);let cl=[],end=-1;const hit=(o,g)=>o.s<g.e&&o.e>g.s;
  const flush=()=>{const n=Math.max(...cl.map(g=>g.c))+1;for(const g of cl){let w=1;while(g.c+w<n&&!cl.some(o=>o.c===g.c+w&&hit(o,g)))w++;g.l=g.c/n;g.w=w/n}cl=[]};
  for(const g of segs){if(cl.length&&g.s>=end){flush();end=-1}let c=0;while(cl.some(o=>o.c===c&&hit(o,g)))c++;g.c=c;cl.push(g);end=Math.max(end,g.e)}
  if(cl.length)flush();return segs;
}
const viewDays=()=>S.view==='d'?[S.date]:S.view==='u'?[1,2,3,4,5].map(i=>add(S.date,i-dow(S.date))):S.view==='4'?[0,1,2,3].map(i=>add(S.date,i)):[0,1,2,3,4,5,6].map(i=>add(wkStart(S.date),i)).filter(d=>S.weekend||dow(d)%6);
/* primeiro e último dia que a visão atual mostra */
const faixa=()=>{const d=S.date,f=d.slice(0,8)+'01',v=viewDays();return S.view==='m'?[wkStart(f),add(wkStart(add(addM(f,1),-1)),6)]:S.view==='y'?[d.slice(0,4)+'-01-01',d.slice(0,4)+'-12-31']:S.view==='p'?[d,add(addM(d,1),-1)]:[v[0],v.at(-1)]};

function vGrid(){
  const days=viewDays(),n=days.length,T=today(),all=inst(days[0],days[n-1]),bars=all.filter(x=>x.bar),timed=all.filter(x=>!x.bar),L=lanes(bars,days);
  const late=!S.hide._t&&days.includes(T)?lateTasks().length:0,off=late?1:0,max=allOpen||L.n+off<=4?99:3;let items='';
  if(late)items+=`<button class="ev bar late" data-late style="grid-column:${days.indexOf(T)+2};grid-row:1">${late} ${late>1?'tarefas pendentes':'tarefa pendente'}</button>`;
  for(const o of L.out)if(o.l+off<max)items+=barH(o.x,`grid-column:${o.c0+2}/${o.c1+3};grid-row:${o.l+1+off}`,o.x.d1<days[0],o.x.e>days[n-1]);
  if(max<99)days.forEach((d,c)=>{const h=L.out.filter(o=>o.l+off>=max&&o.c0<=c&&o.c1>=c).length;if(h)items+=`<button class="more" data-a="allopen" style="grid-column:${c+2};grid-row:${max+1}">Mais ${h}</button>`});
  const exp=L.n+off>4?`<button class="ib s exp" data-a="allopen" aria-label="${allOpen?'Recolher':'Expandir'} dia inteiro" title="${allOpen?'Recolher':'Expandir'}">${ic('arrow_drop_down')}</button>`:'';
  let cols='';
  for(const d of days){
    const o=abs(d),segs=[];for(const x of timed){const s=Math.max(x.a0-o,0),e=Math.min(x.a1-o,1440);if(e>s||(x.a0===x.a1&&x.d1===d&&s<1440))segs.push({x,s,e:Math.max(e,s+24)})}
    cols+=`<div class="col${dow(d)%6?'':' fds'}" data-col="${d}">${d===T?`<div class="now" style="top:${nowM()/14.4}%"></div>`:''}${pack(segs).map(({x,s,e,l,w})=>{reg(x);const sm=e-s<=45,h=(e-s)/14.4;return`<button class="ev${sm?' sm':''}${st(x)}" data-k="${esc(x.k)}" aria-label="${lbl(x)}" style="${cv(x.color)};top:${s/14.4}%;height:${h}%;left:${l*96}%;width:${w*96}%"><b>${tic(x)}${esc(ttl(x))}</b>${sm?`<span>${x.t1}</span>`:`<span>${x.t1} – ${x.kind==='t'?hhmm((mins(x.t1)+30)%1440):x.t2}</span>${x.it.loc&&e-s>=75?`<br><span>${esc(x.it.loc)}</span>`:''}`}${x.kind==='e'&&edita(x.it)&&x.a1-o<=1440?'<i class="rz"></i>':''}</button>`}).join('')}</div>`;
  }
  return`<div class="tg" style="--n:${n}"><div class="th"><div class="tr"><div class="gmt">GMT-03</div>${days.map(d=>`<div class="dh${d===T?' td':''}">${OL()&&innerWidth>1200?fW(d):cap(fw(d))}<button data-go="${d}" aria-label="${esc(dLong(d))}">${+d.slice(8)}</button></div>`).join('')}</div>
  <div class="ad"><div class="cells"><span></span>${days.map(d=>`<i data-day="${d}"></i>`).join('')}</div><div class="tr items">${exp}${items}</div></div></div>
  <div class="tr tb"><div class="hr">${Array.from({length:23},(_,h)=>`<span style="top:${(h+1)/.24}%">${p2(h+1)}:00</span>`).join('')}</div>${cols}</div></div>`;
}
function vMonth(){
  const f=S.date.slice(0,8)+'01',a=wkStart(f),last=add(addM(f,1),-1),wn=Math.ceil((diff(a,last)+1)/7),T=today(),all=inst(a,add(a,wn*7-1));
  const H=Math.max(84,($('#main').clientHeight-27)/wn),max=Math.max(1,Math.floor((H-31)/24));let h='',cols;
  for(let w=0;w<wn;w++){
    const days=[0,1,2,3,4,5,6].map(i=>add(a,w*7+i)).filter(d=>S.weekend||dow(d)%6),L=lanes(all.filter(x=>x.d1<=days.at(-1)&&x.e>=days[0]),days),lim=days.map((_,c)=>L.at(c)>max?max-1:99),hid=days.map(()=>0);cols=days;let it='';
    for(const o of L.out){let ok=true;for(let c=o.c0;c<=o.c1;c++)if(o.l>=lim[c])ok=false;if(ok)it+=barH(o.x,`grid-column:${o.c0+1}/${o.c1+2};grid-row:${o.l+1}`,o.x.d1<days[0],o.x.e>days.at(-1));else for(let c=o.c0;c<=o.c1;c++)hid[c]++}
    hid.forEach((n,c)=>{if(n)it+=`<button class="more" data-more="${days[c]}" style="grid-column:${c+1};grid-row:${max}">Mais ${n}</button>`});
    h+=`<div class="wk"><div>${days.map(d=>`<div class="mc${d===T?' td':''}${d.slice(0,7)!==f.slice(0,7)?' o':''}" data-day="${d}"><button data-go="${d}" aria-label="${esc(dLong(d))}">${d.endsWith('-01')?fdm(d):+d.slice(8)}</button></div>`).join('')}</div><div class="items">${it}</div></div>`;
  }
  return`<div class="mo" style="--n:${cols.length}"><div class="md">${cols.map(d=>`<span>${cap(fw(d))}</span>`).join('')}</div>${h}</div>`;
}
function mini(m,sel,{nav=true,dots}={}){
  const f=m.slice(0,8)+'01',a=wkStart(f),T=today(),hd=[0,1,2,3,4,5,6].map(i=>dow(add(a,i)));
  return`<div class="mini"><header><span>${cap(nav?fMY(f):fM(f))}</span>${nav?`<button class="ib s" data-mm="${addM(f,-1)}" aria-label="Mês anterior">${ic('chevron_left')}</button><button class="ib s" data-mm="${addM(f,1)}" aria-label="Próximo mês">${ic('chevron_right')}</button>`:''}</header><div class="g">${hd.map(i=>`<span>${WI[i]}</span>`).join('')}${Array.from({length:42},(_,i)=>{const d=add(a,i);return`<button data-d="${d}" class="${d===T?'td':d===sel?'sel':''}${d.slice(0,7)!==f.slice(0,7)?' o':''}${dots?.has(d)?' dot':''}" aria-label="${esc(dLong(d))}">${+d.slice(8)}</button>`}).join('')}</div></div>`;
}
function vYear(){
  const y=S.date.slice(0,4),dots=new Set();for(const x of inst(y+'-01-01',y+'-12-31'))for(let d=x.d1,n=0;d<=x.e&&n<366;d=add(d,1),n++)dots.add(d);
  return`<div class="yr">${Array.from({length:12},(_,m)=>mini(`${y}-${p2(m+1)}-01`,null,{nav:false,dots})).join('')}</div>`;
}
function listH(xs,from,to){
  const by={};for(const x of xs){const a=from&&x.d1<from?from:x.d1,b=to&&x.e>to?to:x.e;for(let d=a,n=0;d<=b&&n<62;d=add(d,1),n++)(by[d]??=[]).push(x)}
  return Object.keys(by).sort().map(d=>`<div class="ld${d===today()?' td':''}"><div class="d"><button data-go="${d}" aria-label="${esc(dLong(d))}">${+d.slice(8)}</button>${cap(fm(d))}${sameY(d)?'':' '+d.slice(0,4)}, ${fw(d)}</div><div>${by[d].map(x=>{reg(x);return`<button class="lr${x.kind==='t'?' tk':''}${x.done?' done':''}" data-k="${esc(x.k)}" style="--c:${x.color}">${tic(x)}<small>${x.bar?'Dia inteiro':x.kind==='t'?x.t1:`${x.t1} – ${x.t2}`}</small><span>${esc(ttl(x))}${x.it.loc?` <em>${esc(x.it.loc)}</em>`:''}</span></button>`}).join('')}</div></div>`).join('');
}
const vazio=(b,t,btn)=>`<div class="vazio"><b>${b}</b>${t}${btn||''}</div>`;
function vList(){const b=add(addM(S.date,1),-1),xs=inst(S.date,b);return xs.length?`<div class="li">${listH(xs,S.date,b)}</div>`:vazio('Nada marcado neste período',`De ${fDM(S.date)} a ${fDM(b)}.`,canW()?`<br><button class="btn fill" data-a="new">Criar</button>`:'')}
const nrm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function vSearch(){
  const q=nrm(Q).split(/\s+/).filter(Boolean),ok=x=>{const t=nrm([ttl(x),x.it.forn?x.it.forn+' '+fmtC(x.it.forn):'',x.it.desc,x.it.loc,...(x.it.guests||[]).map(gname),x.it.org?gname(x.it.org):'',x.it.por?gname(x.it.por):''].join(' '));return q.every(w=>t.includes(w))};
  const xs=inst(add(today(),-365),add(today(),365),true).filter(ok),und=DB.tasks.filter(t=>!t.d1).map(t=>mkT(t,null)).filter(ok);
  if(!xs.length&&!und.length)return vazio('Nenhum resultado',`Nada encontrado para “${esc(Q)}” entre um ano atrás e um ano à frente.`);
  return`<div class="li">${listH(xs.slice(0,300))}${und.length?`<div class="ld"><div class="d">Sem data</div><div>${und.map(x=>{reg(x);return`<button class="lr tk${x.done?' done':''}" data-k="${esc(x.k)}" style="--c:${x.color}">${tic(x)}<small>Tarefa</small><span>${esc(ttl(x))}</span></button>`}).join('')}</div></div>`:''}</div>`;
}
/* quadro de tarefas: cada tarefa repetida aparece uma vez, na ocorrência que está em aberto */
function curTask(t){if(!t.rec)return mkT(t,t.d1);const T=today(),p=occ(t,add(T,-60),T),l=p.at(-1);if(l&&!t.done[l])return mkT(t,l);const nx=occ(t,add(T,1),add(T,800)).find(d=>!t.done[d]);return nx?mkT(t,nx):l?mkT(t,l):null}
function taskRow(x){
  reg(x);const T=today(),tg=[];
  if(x.d1)tg.push(`<span class="tag${x.late?' late':x.d1===T?' hj':''}">${ic(x.it.rec?'event_repeat':'event')}${x.d1===T?'Hoje':x.d1===add(T,1)?'Amanhã':x.d1===add(T,-1)?'Ontem':dShort(x.d1)}${x.t1?', '+x.t1:''}</span>`);
  if(x.it.forn)tg.push(`<span class="tag">${ic('storefront')}${esc(fnome(x.it.forn))}</span>`);
  if(x.it.por)tg.push(`<span class="tag">${ic('person')}Incluída por ${x.it.por.id===ME.id?'você':esc(gname(x.it.por))}</span>`);
  return`<div class="tk1${x.done?' done':''}">${own(x.it)?`<button class="ck"${hex(x.it.color)?` style="color:${x.color}"`:''} data-ck="${esc(x.k)}" role="checkbox" aria-checked="${x.done}" aria-label="${x.done?'Marcar como não concluída':'Marcar como concluída'}: ${esc(x.title)}">${ic(x.done?'check_circle':'radio_button_unchecked')}</button>`:`<span class="ck ro" title="${x.done?'Concluída':'Pendente'}">${ic(x.done?'check_circle':'radio_button_unchecked')}</span>`}<button class="tx" data-k="${esc(x.k)}"><span>${esc(x.title)}</span>${x.it.desc?`<p>${esc(x.it.desc)}</p>`:''}${tg.length?`<div class="tags">${tg.join('')}</div>`:''}</button></div>`;
}
function vTasks(){
  const xs=DB.tasks.map(curTask).filter(Boolean).sort((a,b)=>(a.d1||'9')<(b.d1||'9')?-1:(a.d1||'9')>(b.d1||'9')?1:(a.t1||'')<(b.t1||'')?-1:1),first=lists()[0].id,ids=new Set(lists().map(l=>l.id)),dn=x=>Math.max(0,...Object.values(x.it.done).map(Number));
  const cols=[...lists().filter(l=>!S.lhide[l.id]).map(l=>({k:l.id,name:l.name,w:true,m:xs.filter(x=>own(x.it)&&(ids.has(x.it.list)?x.it.list:first)===l.id)})),...team().filter(p=>!S.phide[p.id]).map(p=>({k:p.id,name:p.nome,c:hex(p.cor,'#616161'),s:p.ativo&&assi().includes(p.id),m:xs.filter(x=>x.it._d===p.id)}))];
  if(!cols.length)return vazio('Nada selecionado','Marque uma lista na barra lateral.');
  return`<div class="kb">${cols.map(l=>{const p=l.m.filter(x=>!x.done),d=l.m.filter(x=>x.done).sort((a,b)=>dn(b)-dn(a));return`<section class="kl"><header>${l.c?`<i class="pt" style="--c:${l.c}"></i>`:''}<span>${esc(l.name)}</span>${l.w?`<button class="ib" data-lm="${esc(l.k)}" aria-label="Opções da lista ${esc(l.name)}">${ic('more_vert')}</button>`:`<small>${p.length} ${p.length===1?'pendente':'pendentes'}</small>`}</header>${l.w?`<button class="addt" data-addt="${esc(l.k)}">${ic('add')}Adicionar uma tarefa</button>`:l.s?`<button class="addt" data-addp="${esc(l.k)}">${ic('add')}Incluir uma tarefa</button>`:''}${p.map(taskRow).join('')||`<div class="nada">${d.length?'Todas as tarefas concluídas.':'Nenhuma tarefa ainda.'}</div>`}${d.length?`<details data-dl="${esc(l.k)}"${openD.has(l.k)?' open':''}><summary>Concluídas (${d.length})</summary>${d.slice(0,100).map(taskRow).join('')}</details>`:''}</section>`}).join('')}</div>`;
}
const openD=new Set();

function title(){
  if(S.mode==='tasks')return'Tarefas';if(S.mode==='forn')return'Fornecedores';if(S.mode==='rh')return'RH';const d=S.date;
  if(S.view==='d')return innerWidth<680?fdm(d):fDMY(d);if(S.view==='m')return cap(fMY(d));if(S.view==='y')return d.slice(0,4);
  const a=S.view==='p'?d:viewDays()[0],b=S.view==='p'?add(addM(d,1),-1):viewDays().at(-1);
  if(OL()&&S.view!=='p')return a.slice(0,7)===b.slice(0,7)?`${+a.slice(8)}–${+b.slice(8)} de ${innerWidth<680?fm(a)+' '+a.slice(0,4):fMY(a)}`:`${fdm(a)} – ${fdm(b)} de ${b.slice(0,4)}`;
  return a.slice(0,7)===b.slice(0,7)?cap(innerWidth<680?`${fm(a)} de ${a.slice(0,4)}`:fMY(a)):cap(a.slice(0,4)===b.slice(0,4)?`${fm(a)} – ${fm(b)} de ${b.slice(0,4)}`:`${fm(a)} de ${a.slice(0,4)} – ${fm(b)} de ${b.slice(0,4)}`);
}
const VN={d:['Dia','D'],w:['Semana','W'],m:['Mês','M'],y:['Ano','Y'],p:['Programação','A'],4:['4 dias','X'],u:['Semana de trabalho','']};
let miniM=S.date;
/* visual estilo Outlook: o master liga por pessoa (perfis.visual). Mesmos dados e mesmas ações; muda a aparência e a posição dos comandos. */
const OL=()=>ME.visual==='outlook';
function visual(){
  const o=OL(),cab=$('#cab'),nav=$('.nav'),la=nav.parentElement===cab,largo=innerWidth>900;document.body.classList.toggle('ol',o);
  if(o&&!la)cab.append(nav,$('#ttl'),$('#vbtn'));
  if(!o&&la){$('#busca').before(nav,$('#ttl'));$('.tools .seg').before($('#vbtn'))}
  if(o){if(largo){$('#busca').hidden=false;$('#ttl').hidden=false}else if(!Q&&document.activeElement!==$('#q')){$('#busca').hidden=true;$('#ttl').hidden=false}}
  else if(la&&!Q)qx();
  const b=(v,i)=>`<button class="fb" data-a="vis" data-v="${v}" aria-pressed="${S.mode==='cal'&&S.view===v}">${ic(i)}${VN[v][0]}</button>`;
  const h=!o?'':`<span class="novo"><button class="btn fill" data-a="novoev">${ic('add')}Novo evento</button><button class="btn fill" data-a="new" aria-haspopup="menu" aria-label="Escolher entre evento e tarefa" title="Evento ou tarefa">${ic('arrow_drop_down')}</button></span><i class="sep"></i>${b('d','calendar_view_day')}${b('u','view_week')}${b('w','calendar_view_week')}${b('m','calendar_view_month')}<i class="sep"></i><button class="fb" data-a="views" aria-haspopup="menu">Exibir${ic('arrow_drop_down')}</button><i class="sep"></i><button class="fb" data-a="mforn" aria-pressed="${S.mode==='forn'}">${ic('storefront')}Fornecedores</button>${RHI?`<button class="fb" data-a="mrh" aria-pressed="${S.mode==='rh'}">${ic('badge')}RH</button>`:''}`;
  if($('#fita').dataset.h!==h){$('#fita').dataset.h=h;$('#fita').innerHTML=h}
}
function side(){  const row=(at,id,name,c,on,more)=>`<div class="cal"><label style="${cv(c)}"><input type="checkbox" id="${at}-${esc(id)}" data-${at}="${esc(id)}"${on?' checked':''}><span>${esc(name)}</span></label>${more||''}</div>`;
  const opc=(at,id,name)=>`<button class="ib s" data-${at}="${esc(id)}" aria-label="Opções de ${esc(name)}">${ic('more_vert')}</button>`,tc=hex(S.tcolor,'#3f51b5');
  const criar=`<button class="criar" id="criar" data-a="new" aria-haspopup="menu">${ic('add')}Criar${ic('arrow_drop_down')}</button>`;
  const gr=master()?[['Equipe',team()]]:[['Sou assistente de',team().filter(p=>resp().includes(p.id))],['Meus assistentes',team().filter(p=>!resp().includes(p.id))]].filter(g=>g[1].length);
  const equipe=gr.map(([nome,l],n)=>`<div class="sh"><span>${nome}</span>${!n&&team().length>1?`<button class="ib s" data-a="toda" aria-label="Mostrar ou ocultar toda a equipe" title="Mostrar ou ocultar toda a equipe">${ic('group')}</button>`:''}${master()?`<button class="ib s" data-a="pessoas" aria-label="Pessoas e acessos" title="Pessoas e acessos">${ic('add')}</button>`:''}</div>${(master()?porSetor(l):[['',l]]).map(([s,g])=>(s?`<div class="sh st"><span>${esc(s)}</span>${opc('st',s,'setor '+s)}</div>`:'')+g.map(p=>row('pes',p.id,p.nome,pcor(p.id),!S.phide[p.id],(p.ativo||!master()?'':`<button class="lib" data-lib="${esc(p.id)}">Liberar</button>`)+opc('pm',p.id,p.nome))).join('')).join('')||'<p class="dica">Crie as pessoas no botão + acima.</p>'}`).join('');
  if(S.mode==='tasks')return criar+`<div class="sh"><span>Minhas listas</span><button class="ib s" data-a="newlist" aria-label="Criar lista" title="Criar lista">${ic('add')}</button></div>${lists().map(l=>row('list',l.id,l.name,tc,!S.lhide[l.id])).join('')}${equipe}`;
  return criar+mini(miniM,S.date)+`<div class="sh"><span>Minhas agendas</span><button class="ib s" data-a="newcal" aria-label="Criar agenda" title="Criar agenda">${ic('add')}</button></div>${cals().map(c=>row('cal',c.id,c.name,c.color,!S.hide[c.id],opc('cm',c.id,c.name))).join('')}${row('cal','_t','Tarefas',tc,!S.hide._t,opc('cm','_t','Tarefas'))}${equipe}<div class="sh"><span>Outras agendas</span></div>${row('cal','_h','Feriados e datas do varejo','#0b8043',!S.hide._h)}`;
}
function render(){
  if(drag&&!drag.moved)return;
  const af=document.activeElement,fk=af&&$('#body').contains(af)?(af.id?'#'+CSS.escape(af.id):af.dataset.k?`[data-k="${CSS.escape(af.dataset.k)}"]`:af.dataset.ck?`[data-ck="${CSS.escape(af.dataset.ck)}"]`:''):'';
  const M=$('#main'),sc=$('.tg,.li,.kb,.yr,.mo',M),pos=sc?[sc.scrollTop,sc.scrollLeft,sc.className]:null,ss=$('#side').scrollTop;
  INST=new Map();const rh=S.mode==='rh',fp=S.mode==='forn'||rh;if(!rh)RHT?.fecha();for(const b of $$('.seg [data-a=mrh],#trilho [data-a=mrh]')){b.hidden=!RHI;b.setAttribute('aria-pressed',rh)}document.body.classList.toggle('noside',!!S.noside||fp);document.body.classList.toggle('forn',fp);visual();
  $('#logod').textContent=new Date().getDate();$('#ttl').textContent=Q?'Resultados da pesquisa':title();$('#vname').textContent=VN[S.view][0];
  const tk=S.mode==='tasks';$('.nav').hidden=tk||fp;$('#vbtn').hidden=tk||fp;for(const b of $$('[data-a=mcal]'))b.setAttribute('aria-pressed',!tk&&!fp);for(const b of $$('.seg [data-a=mforn],#trilho [data-a=mforn]'))b.setAttribute('aria-pressed',fp&&!rh);for(const b of $$('[data-a=mtask]'))b.setAttribute('aria-pressed',tk);$('#fab').hidden=!canW()||fp;
  $('#side').innerHTML=side();$('#side').scrollTop=ss;
  if(rh&&!Q){if(!$('.rh',M))M.innerHTML='<div class="rh"></div>';RHT.draw()}else if(fp&&!Q){if(!$('.fp',M))M.innerHTML=vForn();drawForn()}else M.innerHTML=Q?vSearch():tk?vTasks():S.view==='m'?vMonth():S.view==='y'?vYear():S.view==='p'?vList():vGrid();
  const nn=conta();for(const b of $$('.bd')){b.hidden=!nn;b.textContent=nn>99?'99+':nn;b.parentElement.setAttribute('aria-label',nn?`Notificações: ${nn}`:'Notificações')}
  const n=$('.tg,.li,.kb,.yr,.mo',M);
  if(n&&pos&&pos[2]===n.className&&!fresh){n.scrollTop=pos[0];n.scrollLeft=pos[1]}
  else if(n?.className==='tg'){n.scrollTop=(viewDays().includes(today())?clamp(nowM()-150,0,900):7*60-10)*.8;fresh=false}
  if(fk)$(fk)?.focus({preventScroll:true});
}
let rq=0;const refresh=()=>{if(!rq&&ME.id)rq=requestAnimationFrame(()=>{rq=0;render();for(const p of pops)p.re?.();telaPes?.();for(const f of TELAS)f()})};
addEventListener('resize',()=>refresh());
matchMedia('(max-width:900px)').addEventListener('change',e=>{S.noside=e.matches;refresh()});

/* ---------- convites: só para quem tem cadastro (GENTE). Quem cria, copia e cancela é o banco (privado.espalha); esta tela lê e responde ---------- */
let GENTE=[],CONV=[],cSeq=0,cT=0;
const pnome=id=>pes(id)?.nome||GENTE.find(p=>p.id===id)?.nome||'',gname=g=>pnome(g?.id)||String(g?.n||''),face=g=>`<span class="av">${esc(gname(g).charAt(0).toUpperCase())}</span>`;
async function loadConv(){
  const n=++cSeq,[c,g]=await Promise.all([sb.from('convites').select('item,pessoa,de,tipo,dados,estado,feito,novo_convidado,novo_dono,mudou_em').order('mudou_em',{ascending:false}),sb.rpc('pessoas_agenda')]);
  if(c.error||g.error)throw c.error||g.error;if(n!==cSeq)return;CONV=c.data;GENTE=g.data||[];refresh();remind();
}
const convMudou=()=>{clearTimeout(cT);cT=setTimeout(()=>loadConv().catch(()=>{}),250)};
async function responde(item,r,msg,volta){
  const{error}=await sb.rpc('responder_convite',{item,resposta:r});await Promise.all([loadConv(),loadAll()]).catch(()=>{});
  if(error){snack(erro(error,'Não foi possível responder. Confira a conexão e tente de novo.'));return false}
  snack(msg,volta?'Desfazer':'',()=>responde(item,volta,'Ação desfeita'));return true;
}
async function lido1(item,pessoa){
  const{error}=await sb.rpc('ler_convites',item?{item,pessoa}:{});
  if(!error)for(const c of['events','tasks'])for(const o of DB[c])if(o.por&&(!item||o.id===item))delete o.por[own(o)?'nv':'ok'];
  await loadConv().catch(()=>{});
}
/* atividades que o responsável incluiu ou alterou na minha agenda, e tarefas minhas que o assistente concluiu */
const novasPor=()=>['events','tasks'].flatMap(c=>DB[c].filter(o=>own(o)?o.por?.nv:o.por?.ok&&mando(o)).map(o=>{const n=own(o)?o.por.nv:'concluiu',d=o.rec&&n!=='concluiu'?occ(o,today(),add(today(),400))[0]||o.d1:o.d1;return{o,n,q:own(o)?gname(o.por):pnome(o._d),x:c==='tasks'?mkT(o,d):mkE(o,d)}})).sort((a,b)=>b.o._v-a.o._v);
/* o convite como item da agenda, para mostrar data e procurar choque de horário */
function convX(c){const t=c.tipo==='tasks',o=norm(c.tipo,{...c.dados,done:{},id:c.item,_d:ME.id});if(!o)return null;const d=o.rec?occ(o,today(),add(today(),400))[0]||o.d1:o.d1;return t?mkT(o,d):mkE(o,d)}
/* convite sem resposta para evento que já passou continua por uma semana */
const pedidos=()=>CONV.filter(c=>c.pessoa===ME.id&&c.estado==='pendente').map(c=>({c,x:convX(c)})).filter(o=>o.x&&!(o.x.past&&o.x.a1<nowA()-10080)).sort((a,b)=>(a.x.a0??1e12)-(b.x.a0??1e12)),novas=()=>CONV.filter(c=>c.pessoa===ME.id?c.novo_convidado:c.novo_dono).map(c=>({c,x:convX(c)})).filter(o=>o.x);
const deHoje=()=>DB.tasks.filter(own).map(curTask).filter(x=>x&&x.d1===today()&&!x.done).sort(byTime),rhN=()=>RHI?.nivel?RHI.atestados+RHI.prazos:0,conta=()=>pedidos().length+novas().length+novasPor().length+paraConferir().length+lateTasks().length+deHoje().length+rhN()+presoH().length;
/* como está cada convidado, para quem convidou */
const CE={aceito:['check_circle','vai participar'],pendente:['schedule','ainda não respondeu'],recusado:['block','recusou']};
function estadoDe(it,g,d){const c=CONV.find(c=>c.item===it.id&&c.pessoa===g.id);if(!c||!CE[c.estado])return null;if(c.tipo==='tasks'&&c.estado==='aceito')return c.feito?.[dk(it,d)]?['check_circle','concluiu']:['radio_button_unchecked','aceitou, ainda não concluiu'];return CE[c.estado]}

/* ---------- choque de horário: conta o que tem hora marcada e não foi concluído. Se repete, olha as próximas 8 semanas ---------- */
/* janela(d): dias a olhar [a, z], cada início "seg" em minutos e a duração "du"; nulo se não tem hora marcada */
function janela(d){
  if(!d.d1||!d.t1||d.allDay&&d.kind==='e')return null;
  const e=d.kind==='e',a=d.rec&&d.d1<today()?today():d.d1,z=d.rec?add(a,56):d.d1,du=e?abs(d.d2,d.t2)-abs(d.d1,d.t1):30;
  const seg=occ({d1:d.d1,d2:e?d.d2:null,rec:d.rec,ex:d.ex||[]},a,z).map(s=>abs(s,d.t1));
  return seg.length&&du>0?{a,z:add(z,e?diff(d.d1,d.d2):1),seg,du}:null;
}
function choques(d,id,dono){
  const j=janela(d);if(!j)return[];
  return inst(j.a,j.z,true).filter(x=>(x.kind==='e'||x.kind==='t')&&(x.it._d||ME.id)===dono&&!x.allDay&&!x.done&&raiz(x.it)!==id&&j.seg.some(s=>x.a0<s+j.du&&x.a1>s));
}
/* convidado de quem eu não posso ver a agenda: o banco entrega só os horários, sem título (horarios_ocupados), e a tela diz só "ocupado" */
const OCU=new Map(),semVer=d=>(d.guests||[]).filter(g=>g.id&&g.id!==ME.id&&!vejo(g.id)),chO=(g,id,j)=>[g.id,id||'',j.a,j.z].join('|');
async function buscaO(d,id,denovo){
  const j=janela(d),gs=j?semVer(d).filter(g=>denovo||!OCU.get(chO(g,id,j))):[];if(!gs.length)return false;
  const{data,error}=await Promise.race([sb.rpc('horarios_ocupados',{pessoas:gs.map(g=>g.id),de:j.a,ate:j.z,item:id||null}),new Promise(r=>setTimeout(r,6000,{error:1}))]).catch(e=>({error:e}));
  for(const g of gs)OCU.set(chO(g,id,j),error?null:(data?.[g.id]||[]).map(o=>norm(o.t2?'events':'tasks',o)).filter(o=>o?.t1&&!o.allDay));
  return true;
}
/* inícios em que o convidado está ocupado; nulo se a consulta falhou */
function ocupadoEm(d,id,g){
  const j=janela(d),l=j?OCU.get(chO(g,id,j)):[];if(!l)return l===null?null:[];
  const b=l.flatMap(o=>{const du=o.t2?abs(o.d2,o.t2)-abs(o.d1,o.t1):30;return occ(o,j.a,j.z).map(s=>abs(s,o.t1)).map(s=>[s,s+du])});
  return j.seg.filter(s=>b.some(([x,y])=>x<s+j.du&&y>s));
}
/* os títulos só aparecem para quem já pode ver a agenda da pessoa. "falha" inclui de quem não deu para conferir */
function choqueH(d,id,falha){
  return[d.para?[d.para,pnome(d.para)+' já tem']:[ME.id,'Você já tem'],...(d.guests||[]).filter(g=>g.id&&g.id!==ME.id&&vejo(g.id)).map(g=>[g.id,gname(g)+' já tem'])].map(([p,t])=>{const l=choques(d,id,p);return l.length?`<div>${esc(t)} neste horário: ${l.slice(0,3).map(x=>`<b>${esc(x.title)}</b> (${d.rec||x.d1!==d.d1?dShort(x.d1)+', ':''}${x.kind==='t'?'tarefa às '+x.t1:x.d1===x.d2?x.t1+' – '+x.t2:when(x)})`).join('; ')}${l.length>3?` e mais ${l.length-3}`:''}.</div>`:''}).join('')
  +semVer(d).map(g=>{const l=ocupadoEm(d,id,g),n=esc(gname(g));if(!l)return falha?`<div>Não foi possível conferir se ${n} está ocupado.</div>`:'';return l.length?`<div>${n} está <b>ocupado</b> ${d.rec?`em: ${l.slice(0,3).map(s=>dShort(unabs(s)[0])).join('; ')}${l.length>3?` e mais ${l.length-3} ${l.length>4?'datas':'data'}`:''}`.replace(/\.$/,''):'neste horário'}.</div>`:''}).join('');
}
const ocupado=(h,b)=>dlg(`<h3>Horário ocupado</h3><div class="ocup">${h}</div><div class="ft"><button class="btn" data-r="">Voltar</button><button class="btn fill" data-r="ok">${b}</button></div>`);

/* ---------- banco ---------- */
const TCH=new Map(); /* itens mexidos durante uma leitura completa: a leitura não pode desfazê-los */
const ord=()=>{for(const c of['cals','lists'])DB[c].sort((a,b)=>(a.o||0)-(b.o||0))};
function row2(r){return norm(r.tipo,{...r.dados,id:r.id,_d:r.dono,_v:Date.parse(r.atualizado_em)||0})}
/* além da trava do banco: esta tela só mostra itens da própria pessoa, de quem está vinculado a ela ou, para o master, de todos */
const vejo=d=>d===ME.id||master()||liga(d);
function aplica(r){
  if(!DB[r.tipo]||!vejo(r.dono))return;const l=DB[r.tipo],i=l.findIndex(o=>o.id===r.id),o=row2(r);if(!o||(i>=0&&l[i]._v>o._v))return;
  TCH.set(r.id,performance.now());if(o.forn!==l[i]?.forn)fornMudou();DB[r.tipo]=i<0?[...l,o]:l.map((x,n)=>n===i?o:x);ord();refresh();
}
function tira(id){TCH.set(id,performance.now());for(const c in DB){const o=DB[c].find(o=>o.id===id);if(o){if(o.forn)fornMudou();DB[c]=DB[c].filter(o=>o.id!==id)}}refresh()}
let lido=0;
async function loadAll(){
  const t0=performance.now(),nx={cals:[],lists:[],events:[],tasks:[]},novo=id=>(TCH.get(id)||0)>t0;
  for(let i=0;;){const{data,error}=await sb.from('itens').select('id,dono,tipo,dados,atualizado_em').order('id').range(i,i+999);if(error)throw error;if(!data.length)break;i+=data.length;for(const r of data){const o=!novo(r.id)&&vejo(r.dono)&&row2(r);if(o)nx[r.tipo]?.push(o)}}
  for(const c in DB)DB[c]=[...nx[c],...DB[c].filter(o=>novo(o.id))];ord();lido=Date.now();bar('');refresh();
}
async function loadPes(uid){
  const[{data,error},v]=await Promise.all([sb.from('perfis').select('id,nome,papel,ativo,cor,visual,setor').order('nome'),sb.from('vinculos').select('assistente,responsavel')]);if(error||v.error)throw error||v.error;
  const eu=data.find(p=>p.id===uid);if(ME.id&&(!eu?.ativo||eu.papel!==ME.papel))return location.reload();
  PES=data;VIN=v.data;if(eu?.ativo)ME=eu;return eu;
}
/* grava um item: [tipo, id, dados ou nulo para excluir, dono]. O dono só é outro na atividade incluída na agenda do assistente */
const put=async([c,id,d,de])=>{
  if(!d){const{error}=await sb.from('itens').delete().eq('id',id);if(error)throw error;return tira(id)}
  const dono=de||DB[c].find(o=>o.id===id)?._d||ME.id,{data,error}=await sb.from('itens').upsert({id,dono,tipo:c,dados:{...d,at:Date.now()}}).select('dados,atualizado_em').single();if(error)throw error;
  aplica({id,dono,tipo:c,...data});
};

/* ---------- gravação ---------- */
async function commit(ops,msg,undo=true){
  const inv=[];
  try{for(const o of ops){const cur=DB[o[0]].find(i=>i.id===o[1]),b=[o[0],o[1],cur?clean(cur):null,cur?._d];await put(o);inv.unshift(b)}}
  catch(e){for(const o of inv)try{await put(o)}catch{}snack(erro(e,'Não foi possível salvar. Confira a conexão e tente de novo.'));return false}
  if([...ops,...inv].some(o=>o[2]?.guests?.length))convMudou();
  if(msg)snack(msg,undo?'Desfazer':'',()=>commit(inv,'Ação desfeita',false));
  return true;
}
const erro=(e,p)=>{
  const c=e?.code||'',m=e?.message||'';
  if(c==='invalid_credentials'||/invalid login/i.test(m))return'Usuário ou senha incorretos.';
  if(e?.status===429||/rate limit/i.test(m))return'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if(c==='email_not_confirmed')return'Esta conta ainda não foi confirmada no Supabase.';
  if(c==='same_password')return'A nova senha precisa ser diferente da atual.';
  if(c==='reauthentication_needed')return'Por segurança, saia, entre de novo e troque a senha em seguida.';
  if(c==='weak_password')return'Senha fraca. Use mais caracteres, com letras e números.';
  const av=m.match(/^(?:RH|PED): (.)(.*)/s);if(av)return av[1].toUpperCase()+av[2]+'.';
  if(/^PGRST30/.test(c)||/jwt/i.test(m))return'Sua sessão expirou. Saia e entre de novo.';
  if(c==='42501'||c==='22023')return/master|senha|Pessoa|Convite/.test(m)?m+'.':'Seu acesso não permite esta alteração.';
  if(c==='23514')return'Texto grande demais para salvar. Reduza a descrição.';
  return p;
};
async function askScope(verb,kind,opts){
  const n=kind==='t'?['tarefa','Esta tarefa','Esta e as seguintes','Todas as tarefas']:['evento','Este evento','Este e os seguintes','Todos os eventos'],o={one:n[1],next:n[2],all:n[3]};
  return dlg(`<h3>${verb} ${n[0]} que se repete</h3>${opts.map((k,i)=>`<label class="rd"><input type="radio" name="sc" value="${k}"${i?'':' checked'}>${o[k]}</label>`).join('')}<div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">OK</button></div>`,d=>{d.get=v=>v?$('input:checked',d).value:null});
}
const colOf=x=>x.kind==='t'?'tasks':'events';
const live=x=>{const c=DB[colOf(x)].find(i=>i.id===x.it.id);if(!c)snack('Este item já foi excluído.');return c};
async function applyEdit(x,body,msg,recCh){
  const C=colOf(x),cur=live(x);if(!cur)return false;const base=clean(cur),pd=cur.forn?{ped:chP(cur,x.d)}:{};
  if(!cur.rec)return commit([[C,cur.id,{...base,...body,...(body.rec?pd:{})}]],msg);
  let sc=await askScope('Alterar',x.kind,recCh?['next','all']:['one','next','all']);if(!sc)return false;
  const dl=body.d1?diff(x.d,body.d1):0,sh=o=>Object.fromEntries(Object.entries(o||{}).map(([d,v])=>[add(d,dl),v]));
  if(sc==='one'){const nb={...base,...body,rec:null,ex:[],deriva:cur.id,...pd};if(x.kind==='t')nb.done=cur.done[x.d]?{x:cur.done[x.d]}:{};return commit([[C,newId(),nb,cur._d],[C,cur.id,{...base,ex:[...base.ex,x.d]}]],msg)}
  if(sc==='next'&&x.d>cur.d1){
    const nb={...base,...body,ex:base.ex.filter(d=>d>x.d).map(d=>add(d,dl)),deriva:cur.id,...pd},r=nb.rec;
    if(r?.count&&r.count===cur.rec.count)nb.rec={...r,count:Math.max(1,r.count-occ({...cur,d2:null,ex:[]},cur.d1,add(x.d,-1)).length)};
    if(x.kind==='t')nb.done=nb.rec?sh(Object.fromEntries(Object.entries(cur.done).filter(([d])=>d>=x.d))):cur.done[x.d]?{x:cur.done[x.d]}:{};
    return commit([[C,newId(),nb,cur._d],[C,cur.id,{...base,rec:{...cur.rec,until:add(x.d,-1),count:null}}]],msg);
  }
  const nb={...base,...body};
  if(body.rec){nb.d1=add(cur.d1,dl);if(x.kind==='e')nb.d2=add(nb.d1,diff(body.d1,body.d2));nb.ex=base.ex.map(d=>add(d,dl));if(x.kind==='t')nb.done=sh(cur.done)}
  else{nb.ex=[];Object.assign(nb,pd);if(x.kind==='t')nb.done=cur.done[x.d]?{x:cur.done[x.d]}:{}}
  return commit([[C,cur.id,nb]],msg);
}
/* a cor é de cada pessoa: não muda a dos convidados nem a de quem incluiu. Numa repetição só dela, pergunta em quais datas */
async function pinta(x,c){
  const cur=live(x);if(!cur||hex(cur.color,null)===c)return;
  if(cur.rec&&edita(cur)&&!cur.guests.length)return applyEdit(x,{color:c,d1:x.d1,...(x.kind==='e'?{d2:x.d2}:{}),rec:cur.rec},'Cor alterada');
  return commit([[colOf(x),cur.id,{...clean(cur),color:c}]],'Cor alterada');
}
async function remove(x){
  const C=colOf(x),cur=live(x),t=x.kind==='t';if(!cur)return true;const base=clean(cur),msg=t?'Tarefa excluída':'Evento excluído';
  if(cur.org)return sai(cur,t);
  /* com convidados, desfazer pediria o aceite de todos outra vez: confirma antes e não oferece desfazer */
  const tudo=async()=>{const n=cur.guests.length,ac=cur.guests.filter(g=>CONV.some(c=>c.item===cur.id&&c.pessoa===g.id&&c.estado==='aceito')).map(gname).join(', ');if(n&&!await certeza(t?'Excluir a tarefa?':'Excluir o evento?',ac?`Sai também da agenda de quem aceitou o convite: ${esc(ac)}.`:'Os convites enviados serão cancelados.','Excluir'))return false;return commit([[C,cur.id,null]],msg,!n)};
  if(!cur.rec)return tudo();
  const sc=await askScope('Excluir',x.kind,['one','next','all']);if(!sc)return false;
  if(sc==='one')return commit([[C,cur.id,{...base,ex:[...base.ex,x.d]}]],msg);
  if(sc==='next'&&x.d>cur.d1)return commit([[C,cur.id,{...base,rec:{...cur.rec,until:add(x.d,-1),count:null}}]],msg);
  return tudo();
}
/* o convidado tira da própria agenda; quem convidou fica sabendo */
async function sai(it,t){
  if(!await certeza(t?'Tirar esta tarefa da sua agenda?':'Tirar este evento da sua agenda?',`${esc(gname(it.org))} vai ver que você recusou o convite.${it.rec?' Saem todas as datas da repetição.':''}`,'Tirar'))return false;
  if(!CONV.some(c=>c.item===it.org.item&&c.pessoa===ME.id&&c.estado==='aceito'))return commit([[t?'tasks':'events',it.id,null]],'Tirado da sua agenda',false);
  return responde(it.org.item,'recusado','Tirado da sua agenda','aceito');
}
async function toggle(x){const cur=live(x);if(!cur)return;const k=dk(cur,x.d),b=clean(cur),on=!b.done[k];if(on)b.done[k]=Date.now();else delete b.done[k];if(on)baixa(x.k);await commit([['tasks',cur.id,b]],on?'Tarefa concluída':'Tarefa marcada como não concluída')}
function moveTo(x,pv){
  const b=clean(x.it),n=diff(x.d1,pv.d1);delete b.ex;delete b.done;
  Object.assign(b,{d1:pv.d1,rec:shiftRec(x.it.rec,n)});if(x.kind==='e'){b.d2=pv.d2;if(!x.allDay){b.t1=pv.t1;b.t2=pv.t2}}else if(x.t1)b.t1=pv.t1;
  return applyEdit(x,b,x.kind==='t'?'Tarefa movida':'Evento atualizado');
}

/* ---------- janelas ---------- */
const pops=[];
function pop(html,cls,rect,o={}){const el=document.createElement('div');el.className='pop '+cls;el.innerHTML=html;(o.host||document.body).append(el);const p={el,rect,...o};pops.push(p);place(p);return p}
function place(p){
  const r=p.rect,w=p.el.offsetWidth,h=p.el.offsetHeight,X=innerWidth,Y=innerHeight;let x,y;
  if(p.side){x=r.right+8;if(x+w>X-8)x=r.left-w-8;if(x<8)x=(r.left+r.right-w)/2;y=r.top-16}else{x=p.end?r.right-w:r.left;y=r.bottom+4;if(y+h>Y-8&&r.top-h-4>8)y=r.top-h-4}
  p.el.style.left=clamp(x,8,Math.max(8,X-w-8))+'px';p.el.style.top=clamp(y,8,Math.max(8,Y-h-8))+'px';
}
function closePop(p){const i=pops.indexOf(p);if(i<0)return;for(const q of pops.splice(i).reverse()){q.el.remove();q.onclose?.()}}
const closeAll=()=>pops[0]&&closePop(pops[0]);
const rc=e=>e.getBoundingClientRect();
function menu(at,items,o={}){
  const p=pop(items.map((m,i)=>m==='-'?'<hr>':m.html||`<button class="mi" role="menuitem" data-i="${i}">${m.ic!==undefined?ic(m.ic):''}<span>${esc(m.t)}</span>${m.k?`<kbd>${m.k}</kbd>`:''}</button>`).join(''),'menu',at.left!==undefined?at:rc(at),o);
  p.el.setAttribute('role','menu');
  p.el.addEventListener('click',e=>{const b=e.target.closest('[data-i],[data-pc]');if(!b)return;closePop(p);'pc'in b.dataset?o.color(b.dataset.pc||null):items[b.dataset.i].f()});
  p.el.addEventListener('change',e=>{if(e.target.type==='color'){closePop(p);o.color(e.target.value)}});
  if(!o.keep)$('button',p.el)?.focus();return p;
}
const palette=(cur)=>`<div class="pal">${COLORS.map(([n,c])=>`<button data-pc="${c}" style="${cv(c)}" title="${n}" aria-label="Cor ${n}">${c===cur?ic('check'):''}</button>`).join('')}</div>`;
/* cores nos menus: o lápis escolhe qualquer cor; "Padrão" volta à cor da agenda */
const cores=(cur,pad)=>{const c=hex(cur,''),on=c&&!COLORS.some(o=>o[1]===c);return`<label class="lp${on?' on':''}" title="Escolher outra cor"${on?` style="${cv(c)}"`:''}><input type="color" value="${c||pad||'#003865'}" aria-label="Escolher outra cor">${ic('edit')}</label>${palette(c)}${pad?`<button class="pd" role="menuitem" data-pc=""><i style="${cv(pad)}">${c?'':ic('check')}</i>Padrão</button>`:''}`};
/* botão direito num evento ou numa tarefa */
function itemMenu(x,at){
  const meu=own(x.it),sai=meu&&x.it.org,ex=edita(x.it)||sai;if(x.kind==='h'||!meu&&!ex)return false;
  menu(at,[ex&&{t:sai?'Tirar da minha agenda':'Excluir',ic:'delete',f:()=>remove(x)},ex&&meu&&'-',meu&&{html:cores(x.it.color,padrao({...x.it,kind:x.kind}))}].filter(Boolean),{color:c=>pinta(x,c)});return true;
}
function dlg(html,init){return new Promise(r=>{
  const d=document.createElement('dialog');d.innerHTML=html;document.body.append(d);
  const done=v=>{const o=d.get?d.get(v):v;if(o===undefined)return;r(o);d.close()};
  d.addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b)done(b.dataset.r)});
  d.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();$('.fill',d).click()}});
  d.addEventListener('close',()=>{pops.filter(p=>d.contains(p.el)).forEach(closePop);r(null);d.remove()});init?.(d);d.showModal();
})}
let sT=0;
function snack(t,act,fn){$('#snack')?.remove();clearTimeout(sT);const s=document.createElement('div');s.id='snack';s.setAttribute('role','status');s.innerHTML=`<span>${esc(t)}</span>${act?`<button class="btn">${act}</button>`:''}<button class="ib s" aria-label="Fechar aviso">${ic('close')}</button>`;s.onclick=e=>{const b=e.target.closest('button');if(!b)return;s.remove();if(b.className==='btn')fn()};document.body.append(s);sT=setTimeout(()=>s.remove(),act?9000:5500)}
const bar=(t,calm)=>{const b=$('#bar');b.hidden=!t;b.textContent=t||'';b.className=calm?'calm':''};
async function nameDlg(h,o,color,max=60){return dlg(`<h3>${h}</h3><input class="f" id="n-name" maxlength="${max}" placeholder="Nome" aria-label="Nome" value="${esc(o.name||'')}">${color?`<div style="margin:12px -16px 0">${palette(o.color)}</div>`:''}<div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Salvar</button></div>`,d=>{let c=o.color;d.addEventListener('click',e=>{const b=e.target.closest('[data-pc]');if(b){c=b.dataset.pc;$('.pal',d).outerHTML=palette(c)}});d.get=v=>{if(!v)return null;const n=$('#n-name',d).value.trim();if(!n){$('#n-name',d).focus();return undefined}return{name:n,color:c}}})}

/* seletor de data */
function pickDate(btn,cur,cb,none){
  let m=cur||today();const host=btn.closest('dialog');
  const p=pop('','minip',rc(btn),{host});const draw=()=>{p.el.innerHTML=mini(m,cur)+(none?'<button class="mi" data-none><span>Sem data</span></button>':'');place(p)};draw();
  p.el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();if(b.dataset.mm){m=b.dataset.mm;draw();return}closePop(p);cb(b.dataset.d||null)});
}

/* ---------- detalhe ---------- */
const link=t=>esc(t).replace(/https:\/\/[^\s<&]+(?:&#38;[^\s<&]+)*/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const REM=[[null,'Sem notificação'],[0,'Na hora do evento'],[5,'5 minutos antes'],[10,'10 minutos antes'],[15,'15 minutos antes'],[30,'30 minutos antes'],[60,'1 hora antes'],[120,'2 horas antes'],[1440,'1 dia antes']],REMD=[[null,'Sem notificação'],[-540,'No dia, às 09:00'],[900,'1 dia antes, às 09:00'],[2340,'2 dias antes, às 09:00'],[9540,'1 semana antes, às 09:00']];
/* antecedência do aviso: cada pessoa define a sua (S.na) e pode trocar em cada item. Tarefa antiga, sem escolha gravada, segue a da pessoa */
const avs=()=>S.na??10,lemb=(k,i)=>i.remind===undefined&&(k==='t'||(i.org||i.por)&&!i.allDay)?avs():i.remind??null,remL=(k,dia)=>k==='t'?REM.map(r=>r[0]===0?[0,'Na hora da tarefa']:r):dia?REMD:REM;
function detH(x){
  const t=x.kind==='t',h=x.kind==='h',i=x.it,R=(n,c)=>`<div class="dr">${ic(n)}<div>${c}</div></div>`,w=!h&&own(i),cv1=w&&(i.org||trava(i)),ed=!h&&edita(i);
  const rt=i.rec?recText(i.rec,i.d1):'',ppl=i.guests||[],rq=h||t&&!x.t1||!w&&i.remind===undefined?null:lemb(x.kind,i),rm=rq!=null?remL(x.kind,i.allDay).find(r=>r[0]===rq)?.[1]:'';
  return`<div class="tpb">${w&&i.org?`<button class="ib" data-x="del" aria-label="Tirar da minha agenda" title="Tirar da minha agenda">${ic('delete')}</button>`:ed?`<button class="ib" data-x="edit" aria-label="Editar" title="Editar (E)">${ic('edit')}</button><button class="ib" data-x="dup" aria-label="Duplicar" title="Duplicar">${ic('content_copy')}</button><button class="ib" data-x="del" aria-label="Excluir" title="Excluir (Delete)">${ic('delete')}</button>`:''}<button class="ib" data-x="close" aria-label="Fechar" title="Fechar">${ic('close')}</button></div>
  <div class="dr${x.done?' done':''}" style="${cv(x.color)}"><i class="sq"></i><div><h3>${esc(x.title)}</h3><small style="font-size:14px;color:inherit">${x.d1?esc(when(x)):'Sem data'}</small>${rt?`<small>${esc(rt)}</small>`:''}</div></div>
  ${i.forn?R('storefront',`<div class="ff"><div>${esc(fnome(i.forn))}<small>${rot(i.forn)} ${fmtC(i.forn)}</small></div><button class="ib s" data-x="fm" aria-label="Opções do fornecedor" title="Opções do fornecedor">${ic('more_vert')}</button></div>${contatosDe(i.forn).slice(0,5).map(o=>`<div class="cw"><span>${esc(o.nome)} <small>${esc(o.tipo)}</small></span>${wa(o.fone)}</div>`).join('')}`):''}${!h&&temP(i)?R('shopping_cart',pedR(x)):''}${i.loc?R('location_on',link(i.loc)):''}${i.org?R('person',`Convite de ${esc(gname(i.org))}`):''}${i.por?R('person',`Atividade incluída por ${i.por.id===ME.id?'você':esc(gname(i.por))}`):''}${ppl.length?R('group',`${ppl.length+(ppl.length>1?' convidados':' convidado')}<div class="gl">${ppl.map(g=>{const e=estadoDe(i,g,x.d);return`<div>${face(g)}<span>${esc(gname(g))}${g.id===ME.id?' (você)':''}${e?`<small>${e[1]}</small>`:''}</span>${e?ic(e[0]):''}</div>`}).join('')}</div>`):''}${i.desc?R('notes',link(i.desc)):''}${cv1&&(t?x.t1:true)?R('notifications',`<select class="f" data-y="remind" aria-label="Notificação">${remL(x.kind,i.allDay).map(([v,n])=>opt(String(v),n,v===(rq??null))).join('')}</select>`):rm?R('notifications',rm):''}
  ${R(t?'task_alt':'calendar_today',cv1&&!t&&cals().length>1?`<select class="f" data-y="cal" aria-label="Agenda">${cals().map(c=>opt(c.id,c.name,c.id===calOf(i).id)).join('')}</select>`:h?esc(i.tipo):esc(t?listOf(i).name:calOf(i).name))}${x.tag?R('person',`Agenda de ${esc(x.tag)}`):''}
  ${t&&w?`<div class="ft"><button class="btn${x.done?'':' fill'}" data-x="ck">${x.done?'Marcar como não concluída':'Marcar como concluída'}</button></div>`:''}`;
}
function openDetail(k,rect){
  let x=INST.get(k)||byKey(k);if(!x||x.kind==='g')return;for(const q of pops)if(q.det)closePop(q);
  const p=pop(detH(x),'dt',rect,{side:true,det:true});p.el.setAttribute('role','dialog');p.el.setAttribute('aria-label',x.title);
  p.re=()=>{const n=byKey(k);if(!n){closePop(p);return}x=n;const f=document.activeElement?.dataset?.x;p.el.innerHTML=detH(x);if(f)$(`[data-x="${f}"]`,p.el)?.focus()};
  p.act=async a=>{
    if(a==='close')return closePop(p);if(a==='ck'?!own(x.it):!edita(x.it)&&!(a==='del'&&own(x.it)&&x.it.org))return;
    if(a==='edit'){const r=p.rect;closeAll();return openForm(fromInst(x),r,x.kind==='e')}
    if(a==='dup'){const d=fromInst(x);delete d.src;closeAll();return openForm(d,p.rect,d.kind==='e')}
    if(a==='del'){if(await remove(x))closePop(p);return}
    if(a==='ck'){closePop(p);return toggle(x)}
  };
  p.el.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(b)b.dataset.x==='fm'?fornMenu(b,x.it.forn):b.dataset.x==='ped'?pedido(x.k):p.act(b.dataset.x)});
  /* no convite aceito, a pessoa só escolhe o aviso e a agenda dela */
  p.el.addEventListener('change',e=>{const k=e.target.dataset.y,cur=k&&live(x),v=e.target.value;if(cur)commit([[colOf(x),cur.id,{...clean(cur),...(k==='remind'?{remind:v==='null'?null:+v}:{cal:v,color:null})}]],k==='remind'?'Notificação alterada':'Agenda alterada')});
  $('[data-x=close]',p.el).focus({preventScroll:true});
}
function dayPop(d,rect,late){
  const h=()=>{const xs=late?lateTasks():inst(d,d).filter(x=>x.kind!=='g');return`<div class="hd">${late?'<b style="font-size:19px;padding:6px 0">Tarefas pendentes</b>':`${cap(fw(d))}<b>${+d.slice(8)}</b>`}<button class="ib" data-x="close" aria-label="Fechar">${ic('close')}</button></div>${xs.map(x=>late?taskRow(x):barH(x)).join('')||`<p style="text-align:center;color:var(--mut)">${late?'Nenhuma tarefa atrasada.':'Nada marcado neste dia.'}</p>`}${late||!canW()?'':`<div class="ft" style="justify-content:center"><button class="btn" data-x="new">${ic('add')}Criar neste dia</button></div>`}`};
  const p=pop(h(),'dp',rect,{side:true});p.re=()=>{p.el.innerHTML=h()};
  p.el.addEventListener('click',e=>{const x=e.target.closest('[data-x]');if(!x)return;closePop(p);if(x.dataset.x==='new')openForm(blank({d1:d,d2:d,allDay:true}),rect)});
}

/* ---------- aba de notificações: convites, respostas e tarefas pendentes ---------- */
const NOV={incluiu:'incluiu na sua agenda',mudou:'alterou',cancelou:'cancelou',aceitou:'aceitou',recusou:'recusou',concluiu:'concluiu a tarefa'};
function notif(b){
  const h=()=>{
    const pd=pedidos(),nv=novas(),np=novasPor(),nn=nv.length+np.length,pp=paraConferir(),lt=lateTasks(),hj=deHoje(),sd=DB.tasks.filter(o=>own(o)&&!o.d1).map(curTask).filter(x=>x&&!x.done),q=x=>x.d1?esc(when(x)):'Sem data',sec=(t,n,c,a='')=>n?`<div class="nh"><span>${t}</span>${a}</div>${c}`:'';
    return`<div class="hd"><b>Notificações</b><button class="ib" data-x="close" aria-label="Fechar">${ic('close')}</button></div>
    ${sec('RH',rhN(),[[RHI?.atestados,'atestado para conferir','atestados para conferir','atestado'],[RHI?.prazos,'prazo chegando ou vencido','prazos chegando ou vencidos','prazos']].filter(o=>o[0]).map(([n,a,b,v])=>`<div class="nv ln"><button data-rhv="${v}"><span><b>${n}</b> ${n>1?b:a}</span><small>Abrir a área do RH</small></button></div>`).join(''))}${sec('Convites para responder',pd.length,pd.map(({c,x})=>{const d={...x.it,kind:x.kind,d1:x.d1,d2:x.d2,guests:[]},ch=choqueH(d,c.item);return`<div class="nv"><b>${esc(x.title)}</b><small>${esc(gname({id:c.de}))} convidou você · ${x.kind==='t'?'Tarefa':'Evento'}</small><small>${q(x)}${x.past?' · já passou':''}${x.it.rec?' · '+esc(recText(x.it.rec,x.it.d1)):''}</small>${x.it.loc?`<small>${esc(x.it.loc)}</small>`:''}${x.it.desc?`<p>${esc(x.it.desc)}</p>`:''}${ch?`<div class="choq">${ic('event_busy')}<div>${ch}</div></div>`:''}<div class="ft"><button class="btn" data-rs="recusado" data-it="${esc(c.item)}">Recusar</button><button class="btn fill" data-rs="aceito" data-it="${esc(c.item)}">Aceitar</button></div></div>`}).join(''))}
    ${sec('Novidades',nn,np.map(({o,n,q:quem,x})=>`<div class="nv ln"><button data-ver="${esc(x.k)}"><span><b>${esc(quem)}</b> ${NOV[n]}: ${esc(x.title)}</span><small>${q(x)}</small></button><button class="ib s" data-lido="${esc(o.id)}" data-ps="${esc(ME.id)}" aria-label="Marcar como lida" title="Marcar como lida">${ic('check')}</button></div>`).join('')+nv.map(({c,x})=>{const eu=c.pessoa===ME.id,n=eu?c.novo_convidado:c.novo_dono,o=DB[c.tipo].find(o=>own(o)&&raiz(o)===c.item),k=o&&(x.kind==='e'?'e:':'t:')+o.id+'|'+(x.d1||'');return`<div class="nv ln"><button${k?` data-ver="${esc(k)}"`:' disabled'}><span><b>${esc(gname({id:eu?c.de:c.pessoa}))}</b> ${NOV[n]}: ${esc(x.title)}</span><small>${q(x)}${n==='cancelou'?' · saiu da sua agenda':''}</small></button><button class="ib s" data-lido="${esc(c.item)}" data-ps="${esc(c.pessoa)}" aria-label="Marcar como lida" title="Marcar como lida">${ic('check')}</button></div>`}).join(''),nn>1?'<button class="lk" data-lido="">Marcar todas como lidas</button>':'')}
    ${sec('Pedidos para conferir',pp.length,pp.map(({e,x})=>`<div class="nv ln"><button data-pdk="${esc(x.k)}"><span><b>${esc(fnome(x.it.forn))}</b></span><small>${esc([e.s==='ok'?'OK suspenso: há mensagem nova':valP(e.pr)||'Pedido pronto',x.tag?'Agenda de '+x.tag:'',x.d1?when(x):''].filter(Boolean).join(' · '))}</small></button></div>`).join(''))}${sec('Reservados para digitar no Sysmo',PRESAS.length,PRESAS.map(o=>`<div class="nv ln"><button data-prs="${o.id}"><span><b>${esc(o.razao)}</b></span><small>${esc(`Loja ${o.loja} · reservado há ${haT(o)}`)}${presoH().includes(o)?' · pode estar preso':''}</small></button></div>`).join(''))}${sec('Tarefas atrasadas',lt.length,lt.map(taskRow).join(''))}${sec('Tarefas de hoje',hj.length,hj.map(taskRow).join(''))}${sec('Tarefas sem data',sd.length,sd.map(taskRow).join(''))}
    ${PRESAS.length+rhN()+pd.length+nn+pp.length+lt.length+hj.length+sd.length?'':'<p class="nada">Nenhuma notificação e nenhuma tarefa pendente.</p>'}`;
  };
  for(const r of $$('#rems [data-rk]'))if(/^[cnopqr](:|$)/.test(r.dataset.rk))baixa(r.dataset.rk); /* já está tudo aqui */
  const p=pop(h(),'dp nt',rc(b),{end:true});p.el.setAttribute('role','dialog');p.el.setAttribute('aria-label','Notificações');p.re=()=>{const y=p.el.scrollTop;p.el.innerHTML=h();p.el.scrollTop=y;place(p)};loadPresas();
  p.el.addEventListener('click',e=>{
    let b;if(e.target.closest('[data-x=close]'))return closePop(p);
    if(b=e.target.closest('[data-rhv]')){closePop(p);return A.mrh(b.dataset.rhv)}
    if(b=e.target.closest('[data-pdk]'))return pedido(b.dataset.pdk);
    if(b=e.target.closest('[data-prs]'))return soltaP(+b.dataset.prs);
    if(b=e.target.closest('[data-ver]')){const k=b.dataset.ver;return byKey(k)?openDetail(k,rc(b)):snack('Este item não está mais nesta data.')}
    if(b=e.target.closest('[data-lido]')){b.disabled=true;return lido1(b.dataset.lido,b.dataset.ps)}
    if(b=e.target.closest('[data-rs]')){const a=b.dataset.rs==='aceito';$$('[data-rs]',b.parentElement).forEach(o=>o.disabled=true);responde(b.dataset.it,b.dataset.rs,a?'Convite aceito. Já está na sua agenda.':'Convite recusado','pendente')}
  });
}

/* ---------- formulário ---------- */
const lastCal=()=>cals().find(c=>c.id===S.lcal)?.id||cals()[0].id,lastList=()=>lists().find(l=>l.id===S.llist)?.id||lists()[0].id;
function blank(o={}){const n=Math.min(22,new Date().getHours()+1),d=S.date;return{kind:'e',title:'',desc:'',loc:'',allDay:false,d1:d,t1:hhmm((d===today()?n:9)*60),d2:d,t2:hhmm((d===today()?n+1:10)*60%1440),cal:lastCal(),list:lastList(),color:null,rec:null,guests:[],forn:null,remind:o.allDay?null:avs(),...o}}
function fromInst(x){const i=x.it,b=blank();return{...b,...clean(i),kind:x.kind,d1:x.d1,d2:x.d2||x.d1||b.d2,t1:i.t1||(x.kind==='t'?null:b.t1),t2:i.t2||b.t2,remind:lemb(x.kind,i),rec:i.rec&&{...i.rec},guests:(i.guests||[]).filter(g=>g.id),para:own(i)?null:i._d,src:x,r0:JSON.stringify(i.rec||null)}}
const cid=d=>d.kind==='e'?{title:d.title.trim(),allDay:!!d.allDay,d1:d.d1,t1:d.allDay?null:d.t1,d2:d.d2,t2:d.allDay?null:d.t2,cal:d.cal,color:d.color||null,rec:d.rec||null,loc:d.loc.trim(),desc:d.desc.trim(),guests:d.guests.map(g=>({id:g.id,n:gname(g)})),forn:d.forn||null,remind:d.remind??null}:{title:d.title.trim(),d1:d.d1||null,t1:d.d1&&d.t1||null,list:d.list,rec:d.d1&&d.rec||null,guests:d.guests.map(g=>({id:g.id,n:gname(g)})),forn:d.forn||null,desc:d.desc.trim(),color:d.color||null,remind:d.remind??null};
const opt=(v,t,s)=>`<option value="${esc(v)}"${s?' selected':''}>${esc(t)}</option>`;
function recOpts(d){
  const s=d.d1,k=Math.ceil(D(s).getDate()/7),lastW=D(s).getDate()+7>mdays(D(s).getFullYear(),D(s).getMonth());
  const o=[null,{f:'d',n:1},{f:'w',n:1,wd:[dow(s)]},...(k<5?[{f:'m',n:1,by:'sem'}]:[]),...(lastW?[{f:'m',n:1,by:'ult'}]:[]),{f:'m',n:1,by:'dia'},{f:'y',n:1},{f:'w',n:1,wd:[1,2,3,4,5]}],key=r=>r?[r.f,r.n||1,r.f==='w'?(r.wd||[dow(s)]).slice().sort().join(''):'',r.f==='m'?r.by||'dia':'',r.until||'',r.count||''].join('/'):'';
  if(d.rec&&!o.some(r=>key(r)===key(d.rec)))o.push(d.rec);d.ro=o;
  return o.map((r,i)=>opt(i,r?recText(r,s):'Não se repete',key(r)===key(d.rec))).join('')+opt('c','Personalizar…');
}
const durT=m=>m<60?`${m} min`:`${String(m/60).replace('.',',')} h`;
function timeRow(d,full){
  const T=(v,s)=>{const o=new Set([v]);for(let i=0;i<1440;i+=15)o.add(hhmm(i));return[...o].sort().map(h=>opt(h,h,h===v)).join('')},dt=(k,v)=>`<button class="f" id="f-${k}" data-x="date" data-v="${k}" aria-label="${k==='d1'?'Data de início':'Data de término'}">${v?dShort(v):'Sem data'}</button>`;
  if(d.kind==='t')return`<div class="fl">${dt('d1',d.d1)}${d.d1?`<select class="f" id="f-t1" data-x="t1" aria-label="Horário">${opt('','Sem horário',!d.t1)}${T(d.t1||'08:00').replace(d.t1?'':' selected','')}</select>`:''}</div>${d.d1?`<div class="fl" style="margin-top:6px"><select class="f" id="f-rec" data-x="rec" aria-label="Repetição">${recOpts(d)}</select></div>`:''}`;
  let h=dt('d1',d.d1);
  if(!d.allDay){const u=abs(d.d2,d.t2)-abs(d.d1,d.t1);let e;if(u<1440){const m=new Set([15,30,45]);for(let i=60;i<1440;i+=30)m.add(i);if(u>0)m.add(u);e=[...m].sort((a,b)=>a-b).map(i=>opt('+'+i,`${unabs(abs(d.d1,d.t1)+i)[1]} (${durT(i)})`,i===u)).join('')}else e=T(d.t2);
    h+=`<select class="f" id="f-t1" data-x="t1" aria-label="Hora de início">${T(d.t1)}</select><span>–</span><select class="f" id="f-t2" data-x="t2" aria-label="Hora de término">${e}</select>`}else h+='<span>–</span>';
  if(full||d.allDay||d.d1!==d.d2)h+=dt('d2',d.d2);
  return`<div class="fl">${h}</div><div class="fl" style="margin-top:6px"><label class="chk"><input type="checkbox" id="f-all" data-x="all"${d.allDay?' checked':''}>Dia inteiro</label><select class="f" id="f-rec" data-x="rec" aria-label="Repetição">${recOpts(d)}</select></div>`;
}
const ppl=d=>`<input class="f" id="f-guests" maxlength="60" placeholder="Convidar quem tem cadastro" aria-label="Convidar quem tem cadastro" autocomplete="off" value="${esc(d.gq||'')}"><div class="gs">${d.guests.map((g,i)=>`<span class="g1">${face(g)}<span>${esc(gname(g))}</span><button data-x="rmg" data-n="${i}" aria-label="Remover ${esc(gname(g))}">${ic('close')}</button></span>`).join('')}</div>`;
/* o que muda o horário ou quem participa: sem mudança, não pergunta de novo sobre o choque */
const sigH=d=>JSON.stringify([d.d1,d.t1,d.d2,d.t2,d.allDay,d.rec,d.guests.map(g=>g.id)]);
const LOJAS=['Matriz','Guarani','Vila Rosa','Mercado Roselândia','Frederico Linck','Jamaica','CD','Produção'];
function rowsH(d,full){
  const R=(i,h,c='')=>`<div class="fr${c}">${ic(i)}<div>${h}</div></div>`,ch=choqueH(d,d.src&&raiz(d.src.it),1),gs=R('group',ppl(d)),tm=R('schedule',timeRow(d,full))+`<div class="fr choq" id="f-choq" role="status"${ch?'':' hidden'}>${ic('event_busy')}<div>${ch}</div></div>`+R('storefront',d.forn?`<div class="ff"><div class="fsel">${esc(fnome(d.forn))}<small>${rot(d.forn)} ${fmtC(d.forn)}</small></div><button class="ib s" data-x="rmf" aria-label="Tirar o fornecedor" title="Tirar o fornecedor">${ic('close')}</button><button class="ib s" data-x="fm" aria-label="Opções do fornecedor" title="Opções do fornecedor">${ic('more_vert')}</button></div>`:`<div class="ff"><input class="f" id="f-forn" maxlength="150" placeholder="Fornecedor: nome, CNPJ ou CPF" aria-label="Fornecedor: nome, CNPJ ou CPF" autocomplete="off" value="${esc(d.fq||'')}"><button class="ib s" data-x="forn" aria-label="Consultar fornecedores" title="Consultar fornecedores">${ic('more_vert')}</button></div>`),ds=R('notes',`<textarea class="f" id="f-desc" data-f="desc" maxlength="8000" placeholder="Adicionar descrição" aria-label="Descrição">${esc(d.desc)}</textarea>`);
  const rm=R('notifications',`<select class="f" id="f-rem" data-x="rem" aria-label="Notificação">${remL(d.kind,d.allDay).map(([v,t])=>opt(String(v),t,v===(d.remind??null))).join('')}</select>`);
  /* na agenda do assistente: sem convidados, e o aviso, a cor e a agenda são escolha dele */
  const cb=`<button class="f" id="f-color" data-x="color" aria-label="Cor" title="Cor"><span style="${cv(hex(d.color,padrao(d)))};display:inline-block;width:18px;height:18px;border-radius:50%;background:var(--c);vertical-align:-3px"></span></button>`,as=d.src?[]:subs(),pr=d.para&&d.src?R('person',`Agenda de ${esc(pnome(d.para))}`):as.length?R('person',`<select class="f" id="f-para" data-x="para" aria-label="Na agenda de quem">${opt('','Na minha agenda',!d.para)}${as.map(p=>opt(p.id,'Na agenda de '+p.nome,p.id===d.para)).join('')}</select>${d.para?`<small class="dica">Entra direto, sem convite, com o seu nome. Só você altera ou exclui.</small>`:''}`):'';
  if(d.kind==='t')return pr+tm+(d.para?'':(d.t1?rm:'')+gs+R('task_alt',`<div class="fl"><select class="f" id="f-list" data-x="list" aria-label="Lista">${lists().map(l=>opt(l.id,l.name,l.id===d.list)).join('')}</select>${cb}</div>`))+ds;
  const loc=R('location_on',`<input class="f" id="f-loc" data-f="loc" list="lojas" maxlength="300" placeholder="Adicionar local" aria-label="Local" autocomplete="off" value="${esc(d.loc)}"><datalist id="lojas">${LOJAS.map(l=>`<option value="${l}">`).join('')}</datalist>`),
  cal=R('calendar_today',`<div class="fl"><select class="f" id="f-cal" data-x="cal" aria-label="Agenda">${cals().map(c=>opt(c.id,c.name,c.id===calOf(d).id)).join('')}</select>${cb}</div>`);
  if(!full)return pr+tm+(d.para?loc:rm+gs+loc+cal)+ds;
  return`<div class="two"><div class="pn">${pr+tm+loc+(d.para?'':rm+cal)+ds}</div>${d.para?'':`<div class="pn"><h3>Convidados</h3>${gs}</div>`}</div>`;
}
function formH(d,full){
  const ed=!!d.src,t=`<input class="ttl" id="f-title" data-f="title" maxlength="200" autocomplete="off" placeholder="${d.kind==='t'?'Adicionar título da tarefa':'Adicionar título'}" aria-label="Título" value="${esc(d.title)}">`;
  if(full)return`<div class="hd"><button class="ib" data-x="cancel" aria-label="Fechar" title="Fechar">${ic('close')}</button>${t}<button class="btn fill" data-x="save">Salvar</button></div><div class="err" id="f-err" role="alert">${esc(d.err||'')}</div>${rowsH(d,1)}`;
  return`<div class="tpb"><button class="ib s" data-x="cancel" aria-label="Fechar" title="Fechar">${ic('close')}</button></div>${t}${ed?'':`<div class="tabs"><button data-x="kind" data-v="e" aria-pressed="${d.kind==='e'}">Evento</button><button data-x="kind" data-v="t" aria-pressed="${d.kind==='t'}">Tarefa</button></div>`}${rowsH(d)}<div class="err" id="f-err" role="alert">${esc(d.err||'')}</div><div class="ft">${d.kind==='e'?'<button class="btn" data-x="full">Mais opções</button>':''}<button class="btn fill" data-x="save">Salvar</button></div>`;
}
function openForm(d,rect,full){
  closeAll();if(ED)ED.close(1);if(d.src)d.s0??=sigH(d);OCU.clear();
  const el=document.createElement('div'),E=ED={dr:d,full};let p=null,sug=null;
  if(full){el.id='ed';el.setAttribute('role','dialog');el.setAttribute('aria-label',d.src?'Editar evento':'Novo evento');document.body.append(el)}
  const rid=d.src&&raiz(d.src.it),confere=()=>buscaO(d,rid).then(n=>{const r=n&&ED===E&&$('#f-choq',p?.el||el);if(!r)return;const h=choqueH(d,rid,1);r.hidden=!h;r.lastElementChild.innerHTML=h;if(p)place(p)});
  const draw=()=>{const f=document.activeElement?.id,s=(p?.el||el).scrollTop;(p?.el||el).innerHTML=formH(d,full);if(f?.startsWith('f-'))$('#'+f)?.focus();(p?.el||el).scrollTop=s;if(p)place(p);if(!full)render();confere()};
  E.close=()=>{if(ED!==E)return;ED=null;if(sug)closePop(sug);if(p)closePop(p);else el.remove();render()};
  E.quit=async()=>{if(!d.dirty)return E.close();if(await dlg(`<h3>Descartar as alterações?</h3><p>O que você digitou não foi salvo.</p><div class="ft"><button class="btn" data-r="">Continuar editando</button><button class="btn fill" data-r="ok">Descartar</button></div>`))E.close()};
  if(!full){
    render();const g=$('.ghost');if(g&&!rect)g.scrollIntoView({block:'nearest'});
    p=pop(formH(d),'qk',g&&!d.src?rc(g):rect||{left:innerWidth/2-230,right:innerWidth/2-230,top:120,bottom:120},{side:true,guard:()=>d.dirty&&E.quit,onclose:()=>{p=null;E.close()}});p.el.setAttribute('role','dialog');p.el.setAttribute('aria-label',d.src?'Editar tarefa':'Criar');confere();
  }else draw();
  const root=p?.el||el;
  const setStart=(d1,t1)=>{const u=d.kind==='t'?0:d.allDay?diff(d.d1,d.d2):abs(d.d2,d.t2)-abs(d.d1,d.t1),n=diff(d.d1||d1,d1);d.rec=shiftRec(d.rec,n);d.d1=d1;if(d.kind==='t'){d.t1=t1;return}if(d.allDay)d.d2=add(d1,Math.max(0,u));else{d.t1=t1;[d.d2,d.t2]=unabs(abs(d1,t1)+Math.max(15,u))}};
  /* fornecedor: sugere enquanto digita; Enter escolhe o primeiro ou abre o cadastro */
  const poe=c=>{if(!c||ED!==E)return;if(sug)closePop(sug);d.forn=c;d.fq='';d.dirty=1;draw()};
  const sugere=()=>{
    if(sug)closePop(sug);const v=(d.fq||'').trim(),i=$('#f-forn',root);if(!v||!i)return;
    sug=menu(i,[...achaForn(v).sort((a,b)=>meu(b.cnpj)-meu(a.cnpj)).slice(0,6).map((f,n)=>({html:`<button class="mi" role="menuitem" data-i="${n}"><span>${esc(f.razao)}<small>${fmtC(f.cnpj)}</small></span></button>`,f:()=>poe(f.cnpj)})),{t:docOk(soCnpj(v))?'Cadastrar '+fmtC(v):'Cadastrar fornecedor',ic:'add',f:()=>cadForn(v).then(poe)}],{keep:true,onclose(){sug=null}});
  };
  /* convidados: só gente com cadastro; a lista abre no clique e filtra enquanto digita */
  const achaG=v=>{const t=nrm(v).split(/\s+/).filter(Boolean);return GENTE.filter(g=>g.id!==ME.id&&!d.guests.some(o=>o.id===g.id)&&t.every(w=>nrm(g.nome).includes(w)))};
  const poeG=g=>{if(ED!==E)return;if(sug)closePop(sug);d.guests.push({id:g.id,n:g.nome});d.gq='';d.err='';d.dirty=1;draw();$('#f-guests',root)?.focus()};
  const sugereG=()=>{
    if(sug)closePop(sug);const i=$('#f-guests',root);if(!i)return;const l=achaG(i.value);
    sug=menu(i,l.length?l.map(g=>({t:g.nome,ic:'person',f:()=>poeG(g)})):[{html:`<div class="mi quem">${i.value.trim()?'Ninguém com esse nome tem cadastro na agenda.':'Não há mais ninguém para convidar.'}</div>`}],{keep:true,onclose(){sug=null}});
  };
  /* um salvamento por vez: Enter repetido não grava duas vezes */
  E.save=async()=>{if(E.sv)return;E.sv=1;try{await salva()}finally{E.sv=0}};
  const salva=async()=>{
    d.err='';if(sug)closePop(sug);if(d.fq?.trim()&&!d.forn){if(FORN.has(soCnpj(d.fq)))d.forn=soCnpj(d.fq);else d.err='Escolha o fornecedor na lista ou cadastre pelo CNPJ ou CPF.'}if(d.forn&&!d.title.trim())d.title=fnome(d.forn);const gv=(d.gq||'').trim();if(gv){const l=achaG(gv),g=l.find(o=>nrm(o.nome)===nrm(gv))||l.length===1&&l[0];if(g){d.guests.push({id:g.id,n:g.nome});d.gq=''}else d.err=l.length?'Escolha o convidado na lista.':'Só dá para convidar quem tem cadastro na agenda.'}if(d.kind==='e'){if(d.allDay?d.d2<d.d1:abs(d.d2,d.t2)<=abs(d.d1,d.t1))d.err='O término precisa ser depois do início.'}
    if(d.kind==='t'&&!d.title.trim())d.err='Dê um título para a tarefa.';if(d.err)return draw();
    if(d.rec?.f==='w'&&d.rec.wd?.length&&!d.rec.wd.includes(dow(d.d1))&&!d.src){let n=1;while(!d.rec.wd.includes(dow(add(d.d1,n))))n++;d.d1=add(d.d1,n);if(d.kind==='e')d.d2=add(d.d2,n)}
    let ch='';if(!d.src||d.s0!==sigH(d)){const b=$('[data-x=save]',root);b.disabled=true;await buscaO(d,rid,1);b.disabled=false;if(ED!==E)return;ch=choqueH(d,rid)}
    if(ch&&!await ocupado(ch,'Salvar mesmo assim')||ED!==E)return;
    const b=$('[data-x=save]',root);b.disabled=true;
    const body=cid(d),t=d.kind==='t',C=t?'tasks':'events',[fa,fb]=faixa();let ok;
    /* salvou numa data fora da tela: avisa a data e leva a agenda até lá */
    const fora=S.mode==='cal'&&!Q&&body.d1&&(body.d1>fb||!body.rec&&(body.d2||body.d1)<fa),msg=(d.para&&!d.src?`${t?'Tarefa incluída':'Evento incluído'} na agenda de ${pnome(d.para)}`:t?'Tarefa salva':'Evento salvo')+(fora?` em ${dShort(body.d1)}`:'');
    if(d.src)ok=await applyEdit(d.src,body,msg,JSON.stringify(body.rec)!==JSON.stringify(body.d1&&d.src.d1?shiftRec(JSON.parse(d.r0),diff(d.src.d1,body.d1)):JSON.parse(d.r0)));
    else ok=await commit([[C,newId(),{...body,ex:[],...(t?{done:{}}:{})},d.para||ME.id]],msg);
    if(ok){if(d.para)delete S.phide[d.para];else{if(t)S.llist=d.list;else S.lcal=d.cal;if(!d.src&&!t)delete S.hide[d.cal];if(!d.src&&t)delete S.hide._t}save();E.close();if(fora)go(body.d1)}else b.disabled=false;
  };
  root.addEventListener('focusin',e=>{if(sug&&!sug.el.contains(e.target)&&!/^f-(forn|guests)$/.test(e.target.id))closePop(sug)});
  root.addEventListener('input',e=>{const t=e.target;if(t.id==='f-forn'){d.fq=t.value;d.dirty=1;sugere()}if(t.dataset.f){d[t.dataset.f]=t.value;d.dirty=1;if(t.dataset.f==='title'&&!full){const g=$('.ghost b,.ghost .tt');if(g)g.textContent=t.value||'(Sem título)'}}if(t.id==='f-guests'){d.gq=t.value;d.dirty=1;sugereG()}});
  root.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter')return;if(t.id==='f-guests'){e.preventDefault();const l=t.value.trim()?achaG(t.value):[];l.length?poeG(l[0]):sugereG()}else if(t.id==='f-forn'){e.preventDefault();const l=t.value.trim()?achaForn(t.value):[];if(l.length)poe(l[0].cnpj);else if(t.value.trim())cadForn(t.value).then(poe)}else if(t.id==='f-title'||t.id==='f-loc'){e.preventDefault();E.save()}});
  root.addEventListener('change',async e=>{
    const t=e.target,x=t.dataset.x,v=t.value;if(!x)return;d.dirty=d.dirty||(d.src?1:0);
    if(x==='t1')setStart(d.d1,v||null);
    if(x==='t2'){if(v[0]==='+')[d.d2,d.t2]=unabs(abs(d.d1,d.t1)+ +v.slice(1));else d.t2=v}
    if(x==='all'){d.allDay=t.checked;d.remind=t.checked?null:avs();if(!t.checked&&(d.d1!==d.d2||abs(d.d2,d.t2)<=abs(d.d1,d.t1)))[d.d2,d.t2]=unabs(abs(d.d1,d.t1)+60)}
    if(x==='para'){d.para=v||null;if(v){d.guests=[];d.gq=''}}
    if(x==='cal'){d.cal=v;d.color=null}if(x==='list')d.list=v;if(x==='rem')d.remind=v==='null'?null:+v;
    if(x==='rec'){if(v==='c'){const r=await custom(d);if(r)d.rec=r}else d.rec=d.ro[v]&&{...d.ro[v]}}
    draw();
  });
  root.addEventListener('click',e=>{
    if(e.target.id==='f-guests'&&!sug)return sugereG();
    const b=e.target.closest('[data-x]');if(!b)return;const x=b.dataset.x,v=b.dataset.v;
    if(x==='save')E.save();if(x==='cancel')E.quit();
    if(x==='forn')fornecedores().then(poe);if(x==='rmf'){d.forn=null;d.dirty=1;draw();$('#f-forn').focus()}if(x==='fm')fornMenu(b,d.forn,{form:1,depois:()=>poe(d.forn)});
    if(x==='full'){p.onclose=null;const q=p;p=null;ED=null;closePop(q);openForm(d,null,true)}
    if(x==='kind'&&d.kind!==v){d.kind=v;if(d.allDay)d.remind=v==='e'?null:avs();if(v==='t'){d.wasT=d.t1;if(d.allDay)d.t1=null}else{d.d1??=S.date;d.t1??=d.wasT||'09:00';if(d.d2<d.d1||(!d.allDay&&abs(d.d2,d.t2)<=abs(d.d1,d.t1)))[d.d2,d.t2]=unabs(abs(d.d1,d.t1)+60)}draw();$('#f-title').focus()}
    if(x==='date')pickDate(b,d[v],n=>{if(d.src)d.dirty=1;if(v==='d1'){if(n)setStart(n,d.t1);else{d.d1=null;d.t1=null;d.rec=null}}else{d.d2=n;if(d.d2<d.d1)d.d2=d.d1}draw()},d.kind==='t');
    if(x==='rmg'){d.guests.splice(+b.dataset.n,1);d.dirty=1;draw()}
    if(x==='color')menu(b,[{html:cores(d.color,padrao(d))}],{color:c=>{d.color=c;if(d.src)d.dirty=1;draw()}});
  });
  $('#f-title').focus({preventScroll:true});
}
async function custom(d){
  const r={n:1,wd:[dow(d.d1)],by:'dia',...(d.rec||{f:'w'})};let end=r.until?'u':r.count?'c':'n',until=r.until||addM(d.d1,3),count=r.count||10;
  return dlg('',g=>{
    const draw=()=>{const k=Math.ceil(D(d.d1).getDate()/7);g.innerHTML=`<h3>Repetição personalizada</h3><div class="fl">Repetir a cada <input class="f" type="number" id="r-n" min="1" max="99" value="${r.n}" style="width:72px" aria-label="Intervalo"><select class="f" id="r-f" aria-label="Unidade">${[['d','dia'],['w','semana'],['m','mês'],['y','ano']].map(([v,t])=>opt(v,t,v===r.f)).join('')}</select></div>${r.f==='w'?`<p>Repetir</p><div class="wds">${WI.map((t,i)=>`<button data-w="${i}" aria-pressed="${r.wd.includes(i)}" aria-label="${WD[i]}">${t}</button>`).join('')}</div>`:''}${r.f==='m'?`<div class="fl"><select class="f" id="r-by" aria-label="Dia do mês">${opt('dia',recText({f:'m',by:'dia'},d.d1),r.by==='dia')}${k<5?opt('sem',recText({f:'m',by:'sem'},d.d1),r.by==='sem'):''}${opt('ult',recText({f:'m',by:'ult'},d.d1),r.by==='ult')}</select></div>`:''}<p>Termina</p><label class="rd"><input type="radio" name="end" value="n"${end==='n'?' checked':''}>Nunca</label><label class="rd"><input type="radio" name="end" value="u"${end==='u'?' checked':''}>Em <button class="f" id="r-u">${dShort(until)}</button></label><label class="rd"><input type="radio" name="end" value="c"${end==='c'?' checked':''}>Após <input class="f" type="number" id="r-c" min="1" max="730" value="${count}" style="width:78px;accent-color:auto;height:auto" aria-label="Número de ocorrências"> ocorrências</label><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Concluir</button></div>`};
    draw();
    g.addEventListener('change',e=>{const t=e.target;if(t.name==='end')end=t.value;if(t.id==='r-f'){r.f=t.value;draw()}if(t.id==='r-by')r.by=t.value});
    g.addEventListener('input',e=>{const t=e.target;if(t.id==='r-n')r.n=clamp(+t.value|0||1,1,99);if(t.id==='r-c'){count=clamp(+t.value|0||1,1,730);end='c';$('[value=c]',g).checked=true}});
    g.addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(b){const w=+b.dataset.w,i=r.wd.indexOf(w);if(i<0)r.wd=[...r.wd,w];else if(r.wd.length>1)r.wd=r.wd.filter(o=>o!==w);draw()}
      if(e.target.id==='r-u'){e.preventDefault();pickDate(e.target,until,v=>{until=v<d.d1?d.d1:v;end='u';draw()})}});
    g.get=v=>v?{f:r.f,n:r.n,...(r.f==='w'?{wd:r.wd.slice().sort()}:{}),...(r.f==='m'?{by:r.by}:{}),until:end==='u'?until:null,count:end==='c'?count:null}:null;
  });
}

/* ---------- fornecedores: cadastro único da empresa. O CNPJ (14 caracteres) ou o CPF do produtor (11) fica sem pontos, como no Sysmo ---------- */
const TIPOS=['Vendedor','Financeiro','Entrega'];
let FORN=new Map(),CONT=[],fSeq=0,DONOS={},DNOME={};
/* o dono sai do uso, calculado no banco (privado.donos): uma pessoa só usa, é dela; duas ou mais, fica sem dono */
const dono=c=>DONOS[c]||'',meu=c=>{const k=dono(c);return!!k&&(k===ME.id||resp().includes(k))},dnome=k=>k===ME.id?'Você':pes(k)?.nome||DNOME[k]||'Outra pessoa';
const TELAS=new Set(); /* janelas abertas que se redesenham quando o cadastro muda */
const soCnpj=s=>String(s||'').toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,14);
/* até 11 números, formato de CPF; daí em diante, de CNPJ */
const fmtC=s=>{const c=soCnpj(s);if(/^\d{0,11}$/.test(c))return c.slice(0,3)+(c.length>3?'.'+c.slice(3,6):'')+(c.length>6?'.'+c.slice(6,9):'')+(c.length>9?'-'+c.slice(9):'');return c.slice(0,2)+(c.length>2?'.'+c.slice(2,5):'')+(c.length>5?'.'+c.slice(5,8):'')+(c.length>8?'/'+c.slice(8,12):'')+(c.length>12?'-'+c.slice(12):'')};
const cnpjOk=c=>{if(!RC.test(c)||c.length!==14||/^(.)\1{13}$/.test(c))return false;const v=[...c].map(x=>x.charCodeAt(0)-48),dg=n=>{let s=0;for(let i=n-1,p=2;i>=0;i--,p=p===9?2:p+1)s+=v[i]*p;s%=11;return s<2?0:11-s};return dg(12)===v[12]&&dg(13)===v[13]};
const cpfOk=c=>{if(!/^\d{11}$/.test(c)||/^(.)\1{10}$/.test(c))return false;const dg=n=>{let s=0;for(let i=0;i<n;i++)s+=c[i]*(n+1-i);return s*10%11%10};return dg(9)===+c[9]&&dg(10)===+c[10]};
const docOk=c=>cnpjOk(c)||cpfOk(c),rot=c=>c.length===11?'CPF':'CNPJ',rotN=c=>c.length===11?'nome':'razão social';
/* telefone: só números com DDD; tira o 55 de quem cola com o código do país */
const soFone=s=>{s=String(s||'').trim();let f=s.replace(/\D/g,'').replace(/^0+/,'');if((s[0]==='+'||!s.includes('('))&&f.length>11&&f.startsWith('55'))f=f.slice(2);return f.slice(0,11)};
const fmtF=s=>{if(/^\s*\+/.test(s)&&String(s).replace(/\D/g,'').length<12)return s;const f=soFone(s),k=f.length>10?7:6;return f.length<3?f:`(${f.slice(0,2)}) ${f.slice(2,k)}${f.length>k?'-'+f.slice(k):''}`};
const foneOk=f=>/^[1-9]{2}(9\d{8}|[2-5]\d{7})$/.test(f);
const mascara=(el,f)=>el.addEventListener('input',()=>{if(el.selectionStart===el.value.length){const v=f(el.value);if(v!==el.value)el.value=v}});
const fnome=c=>FORN.get(c)?.razao||'Fornecedor '+fmtC(c),contatosDe=c=>CONT.filter(o=>o.fornecedor===c),podeM=o=>master()||o.criado_por===ME.id;
const wa=f=>`<a class="wa" href="https://wa.me/55${esc(f)}" target="_blank" rel="noopener" title="Abrir conversa no WhatsApp">${ic('chat')}${esc(fmtF(f))}</a>`;
function achaForn(v){const t=nrm(v).split(/\s+/).filter(Boolean),c=soCnpj(v),n=/\d{3}/.test(String(v).replace(/[.\/-]/g,''));return[...FORN.values()].filter(f=>{const r=f.tx??nrm(f.razao);return t.every(w=>r.includes(w))||n&&f.cnpj.includes(c)}).sort((a,b)=>a.razao.localeCompare(b.razao))}
async function tudo(t,cols,o,f=q=>q){const l=[];for(;;){const{data,error}=await f(sb.from(t).select(cols)).order(o).range(l.length,l.length+999);if(error)throw error;if(!data.length)return l;l.push(...data)}}
async function loadForn(){
  const n=++fSeq,[f,c,q]=await Promise.all([tudo('fornecedores','cnpj,razao,criado_por','cnpj'),tudo('contatos','id,fornecedor,nome,fone,tipo,criado_por','id'),sb.rpc('donos_fornecedores')]);
  if(n!==fSeq)return;FORN=new Map(f.map(o=>[o.cnpj,o]));CONT=c.sort((a,b)=>a.nome.localeCompare(b.nome));if(q.data){DONOS=q.data.donos||{};DNOME=q.data.nomes||{}}
  for(const o of f)o.tx=nrm(o.razao);for(const o of CONT){const g=FORN.get(o.fornecedor);if(g)g.tx+=' '+nrm(o.nome)}
  refresh();
}
let fT=0;const fornMudou=()=>{clearTimeout(fT);fT=setTimeout(()=>loadForn().catch(()=>{}),400)};
/* razão social pelos dados públicos da Receita; se um serviço falhar, tenta o outro. null = CNPJ não encontrado */
async function buscaCnpj(c){
  const F=[['https://open.cnpja.com/office/',j=>[j.company?.name,j.status?.text,j.address?.city,j.address?.state]],['https://publica.cnpj.ws/cnpj/',j=>[j.razao_social,j.estabelecimento?.situacao_cadastral,j.estabelecimento?.cidade?.nome,j.estabelecimento?.estado?.sigla]]];let nada=0;
  for(const[u,f]of F)try{const r=await fetch(u+c,{signal:AbortSignal.timeout(7000)});if(r.status===404){nada++;continue}if(!r.ok)continue;const[z,sit,cid,uf]=f(await r.json()),razao=String(z||'').replace(/\s+/g,' ').trim().slice(0,150);if(razao)return{razao,sit:String(sit||''),lugar:[cid,uf].filter(Boolean).join('/')}}catch{}
  if(nada===F.length)return null;throw new Error('sem resposta');
}
const linhaC=(o={})=>`<div class="ct"><input class="f" data-c="nome" maxlength="80" autocomplete="off" placeholder="Nome" aria-label="Nome do contato" value="${esc(o.nome||'')}"><input class="f" data-c="fone" maxlength="22" inputmode="tel" autocomplete="off" placeholder="WhatsApp com DDD" aria-label="WhatsApp do contato, com DDD" value="${esc(o.fone?fmtF(o.fone):'')}"><select class="f" data-c="tipo" aria-label="Tipo do contato">${[...new Set([...TIPOS,...(o.tipo?[o.tipo]:[])])].map(t=>opt(t,t,t===(o.tipo||TIPOS[0]))).join('')}</select></div>`;
function lerC(d){
  const l=[];for(const r of $$('.ct',d)){const g=k=>$(`[data-c=${k}]`,r).value.trim(),nome=g('nome'),fone=soFone(g('fone'));if(!nome&&!fone)continue;
    if(!nome)return{er:'Digite o nome do contato.'};if(!foneOk(fone))return{er:`Confira o telefone de ${nome}: DDD e número.`};l.push({nome,fone,tipo:g('tipo')})}
  return{l};
}
async function cadForn(txt=''){
  let fim=null;txt=txt.trim();const num=/^[\d.\/\s-]+$/.test(txt)||docOk(soCnpj(txt));
  await dlg(`<h3>Cadastrar fornecedor</h3><label class="cp">CNPJ ou CPF<input class="f" id="fo-c" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Digite os números" value="${num?esc(fmtC(txt)):''}"></label><p id="fo-i" role="status"></p><label class="cp">Razão social ou nome<input class="f" id="fo-r" maxlength="150" autocomplete="off" value="${num?'':esc(txt)}"></label><div class="cp" style="margin-bottom:6px">Contatos (opcional)</div><div id="fo-l">${linhaC()}</div><button class="btn" data-x="mais">${ic('add')}Outro contato</button><div class="err" id="fo-e" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-x="salva">Salvar</button></div>`,d=>{
    d.className='largo';const C=$('#fo-c',d),R=$('#fo-r',d),I=$('#fo-i',d),er=t=>{$('#fo-e',d).textContent=t||''},msc=()=>$$('[data-c=fone]',d).forEach(i=>{if(!i.dataset.m){i.dataset.m=1;mascara(i,fmtF)}});
    let tk=0,auto='',ult='';mascara(C,fmtC);msc();
    const info=(t,al)=>{I.textContent=t;I.className=al?'alerta':''};
    const olha=async()=>{
      const c=soCnpj(C.value);if(c===ult)return;ult=c;const n=++tk;if(auto&&R.value===auto)R.value='';auto='';er('');
      if(c.length<14&&!cpfOk(c))return info('');if(!docOk(c))return info('CNPJ inválido. Confira os números.',1);
      if(FORN.has(c)){R.value=auto=fnome(c);return info('Este fornecedor já está cadastrado.'+(dono(c)?dono(c)===ME.id?' Está na sua carteira.':' Está na carteira de '+dnome(dono(c))+'.':''))}if(c.length===11)return info('CPF de produtor: digite o nome.');
      info('Buscando a razão social…');let r=null,f=false;try{r=await buscaCnpj(c)}catch{f=true}if(n!==tk||!d.open)return;
      if(!r)return info(f?'A busca na internet não respondeu. Digite a razão social.':'CNPJ não encontrado na internet. Confira ou digite a razão social.',1);
      R.value=auto=r.razao;const on=!r.sit||/^ativa$/i.test(r.sit);info([on?'Ativa na Receita':'Atenção: situação na Receita é '+r.sit,r.lugar].filter(Boolean).join(' · '),!on);
    };
    C.addEventListener('input',olha);olha();
    d.addEventListener('click',async e=>{
      const b=e.target.closest('[data-x]');if(!b)return;
      if(b.dataset.x==='mais'){$('#fo-l',d).insertAdjacentHTML('beforeend',linhaC());msc();$$('[data-c=nome]',d).at(-1).focus();return}
      if(b.dataset.x!=='salva')return;
      const c=soCnpj(C.value),razao=R.value.replace(/\s+/g,' ').trim(),{l,er:ec}=lerC(d),m=!docOk(c)?'Confira o CNPJ ou CPF.':razao.length<2?'Digite '+(c.length===11?'o nome.':'a razão social.'):ec;er(m);if(m)return;
      b.disabled=true;
      if(!FORN.has(c)){const{error}=await sb.from('fornecedores').insert({cnpj:c,razao});if(error&&error.code!=='23505'){er(erro(error,'Não foi possível salvar. Confira a conexão e tente de novo.'));b.disabled=false;return}if(!error)FORN.set(c,{cnpj:c,razao,criado_por:ME.id})}
      if(l.length){const{error}=await sb.from('contatos').insert(l.map(o=>({...o,fornecedor:c})));if(error){er('O fornecedor foi salvo, mas o contato não. '+erro(error,'Confira a conexão e tente de novo.'));b.disabled=false;loadForn().catch(()=>{});return}}
      await loadForn().catch(()=>{});fim=c;d.close();
    });
  });
  return fim;
}
async function cadContato(c,o){
  let fim=false;
  await dlg(`<h3>${o?'Editar contato':'Adicionar contato'}</h3><p>${esc(fnome(c))}</p>${linhaC(o)}<div class="err" id="ct-e" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-x="salva">Salvar</button></div>`,d=>{
    d.className='largo';mascara($('[data-c=fone]',d),fmtF);
    $('[data-x=salva]',d).onclick=async e=>{
      const b=e.currentTarget,{l,er}=lerC(d),m=er||(l.length?'':'Digite o nome e o telefone.');$('#ct-e',d).textContent=m;if(m)return;b.disabled=true;
      const{data,error}=o?await sb.from('contatos').update(l[0]).eq('id',o.id).select('id'):await sb.from('contatos').insert([{...l[0],fornecedor:c}]).select('id');
      if(error||!data.length){$('#ct-e',d).textContent=erro(error,'Não foi possível salvar. Confira a conexão e tente de novo.');b.disabled=false;return}
      await loadForn().catch(()=>{});fim=true;d.close();
    };
  });
  return fim;
}
const certeza=(h,p,b)=>dlg(`<h3>${h}</h3><p>${p}</p><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">${b}</button></div>`);
/* dados e contatos de um fornecedor */
function ficha(c){
  return dlg('',d=>{
    d.className='largo';let av='',ok=true;const diz=(t,b=true)=>{av=t;ok=b;draw()};
    const draw=()=>{const l=contatosDe(c);d.innerHTML=`<h3>${esc(fnome(c))}</h3><p>${rot(c)} ${fmtC(c)}</p>${PEDE?`<div class="rgr"><div><b>Regras do pedido</b>${regB(c)||'<small>Nenhuma regra preenchida ainda.</small>'}${REG.has(c)&&faltaR(c).length?`<small class="jt">Falta: ${esc(faltaR(c).join(', '))}</small>`:''}</div><button class="btn line" data-x="regras">${REG.has(c)?'Alterar':'Preencher'}</button></div><h4>Contatos</h4>`:''}<div class="lista">${l.map(o=>`<div class="pl"><div><b>${esc(o.nome)}</b><small>${esc(o.tipo)}</small></div>${wa(o.fone)}<button class="ib s" data-ec="${esc(o.id)}" aria-label="Opções de ${esc(o.nome)}" title="Opções">${ic('more_vert')}</button></div>`).join('')||'<p>Nenhum contato cadastrado.</p>'}</div><div class="err${ok?' ok':''}" role="status">${esc(av)}</div><div class="ft" style="justify-content:space-between"><button class="btn line" data-x="novo">${ic('add')}Adicionar contato</button><button class="btn fill" data-r="">Fechar</button></div>`};
    d.addEventListener('click',async e=>{
      if(e.target.closest('[data-x=novo]')){if(await cadContato(c))diz('Contato salvo.');return}if(e.target.closest('[data-x=regras]'))return regras(c);
      const b=e.target.closest('[data-ec]'),o=b&&CONT.find(i=>i.id===b.dataset.ec);if(!o)return;
      menu(b,[{t:'Editar contato',ic:'edit',f:async()=>{if(await cadContato(c,o))diz('Contato salvo.')}},...(podeM(o)?[{t:'Excluir contato',ic:'delete',async f(){if(!await certeza(`Excluir ${esc(o.nome)}?`,'O contato some para todos.','Excluir'))return;const{data,error}=await sb.from('contatos').delete().eq('id',o.id).select('id');await loadForn().catch(()=>{});error||!data.length?diz(erro(error,'Não foi possível excluir este contato.'),false):diz('Contato excluído.')}}]:[])],{end:true,host:d});
    });
    TELAS.add(draw);d.addEventListener('close',()=>TELAS.delete(draw));draw();
  });
}
function verForn(c){closeAll();$$('dialog[open]').forEach(d=>d.close());Q=fmtC(c);$('#q').value=Q;$('#busca').hidden=false;$('#ttl').hidden=!OL();fresh=true;render()}
/* os três pontinhos do fornecedor */
function fornMenu(b,c,o={}){
  const f=FORN.get(c),diz=o.diz||snack;if(!f)return snack('Este fornecedor não está mais no cadastro.');
  menu(b,[{t:'Contatos e WhatsApp',ic:'chat',f:()=>ficha(c)},...(PEDE?[{t:'Regras do pedido',ic:'shopping_cart',f:()=>regras(c)}]:[]),...(o.form?[]:[{t:'Ver compromissos',ic:'event',f:()=>verForn(c)}]),{t:'Copiar '+rot(c),ic:'content_copy',f(){navigator.clipboard.writeText(c).then(()=>diz(rot(c)+' copiado'),()=>diz(`Não foi possível copiar. O ${rot(c)} é ${fmtC(c)}`))}},'-',
    {t:'Corrigir '+rotN(c),ic:'edit',async f(){const n=await nameDlg('Corrigir '+rotN(c),{name:f.razao},0,150);if(!n||n.name===f.razao)return;const razao=n.name.replace(/\s+/g,' '),{data,error}=await sb.from('fornecedores').update({razao}).eq('cnpj',c).select('cnpj');await loadForn().catch(()=>{});diz(error||!data.length?erro(error,'Não foi possível corrigir. Tente de novo.'):c.length===11?'Nome corrigido':'Razão social corrigida');o.depois?.()}},
    ...(master()&&!o.form?[{t:'Excluir fornecedor',ic:'delete',async f(){if(!await certeza(`Excluir ${esc(fnome(c))}?`,'O fornecedor e os contatos dele somem para todos.','Excluir'))return;const{data,error}=await sb.from('fornecedores').delete().eq('cnpj',c).select('cnpj');await loadForn().catch(()=>{});diz(error?error.code==='23503'?'Este fornecedor já tem conversa de pedido e não pode ser excluído.':erro(error,'Não foi possível excluir. Tente de novo.'):data.length?'Fornecedor excluído':'Este fornecedor está em algum compromisso e não pode ser excluído.')}}]:[])],{end:true,host:b.closest('dialog')||undefined});
}
/* consulta pelo formulário: clicar no nome escolhe */
async function fornecedores(){
  let fim=null;
  await dlg(`<h3>Escolher fornecedor</h3><input class="f" id="fs-q" type="search" autocomplete="off" placeholder="Nome, CNPJ ou CPF" aria-label="Procurar fornecedor por nome, CNPJ ou CPF"><div class="lista" id="fs-l"></div><div class="err ok" id="fs-av" role="status"></div><div class="ft" style="justify-content:space-between"><button class="btn line" data-x="novo">${ic('add')}Cadastrar fornecedor</button><button class="btn" data-r="">Fechar</button></div>`,d=>{
    d.className='largo';const q=$('#fs-q',d),diz=t=>{$('#fs-av',d).textContent=t};
    const draw=()=>{const l=achaForn(q.value);$('#fs-l',d).innerHTML=l.slice(0,60).map(f=>{const n=contatosDe(f.cnpj).length;return`<div class="pl"><button class="fo" data-f="${f.cnpj}"><b>${esc(f.razao)}</b><small>${fmtC(f.cnpj)}${n?` · ${n} ${n>1?'contatos':'contato'}`:''}</small></button><button class="ib" data-fm="${f.cnpj}" aria-label="Opções de ${esc(f.razao)}" title="Opções">${ic('more_vert')}</button></div>`}).join('')+(l.length>60?`<p>Mostrando 60 de ${l.length}. Digite o nome, o CNPJ ou o CPF para achar os outros.</p>`:'')||`<p style="padding:14px 2px">${FORN.size?'Nenhum fornecedor encontrado.':'Nenhum fornecedor cadastrado ainda.'}</p>`};
    const abre=c=>{fim=c;d.close()};
    q.addEventListener('input',()=>{diz('');draw()});
    q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();const l=achaForn(q.value);if(q.value.trim()&&l.length)abre(l[0].cnpj)}});
    d.addEventListener('click',async e=>{
      let b;if(b=e.target.closest('[data-f]'))return abre(b.dataset.f);
      if(b=e.target.closest('[data-fm]'))return fornMenu(b,b.dataset.fm,{diz,form:1});
      if(e.target.closest('[data-x=novo]')){const c=await cadForn(achaForn(q.value).length?'':q.value);if(c)abre(c)}
    });
    TELAS.add(draw);d.addEventListener('close',()=>TELAS.delete(draw));draw();
  });
  return fim;
}

/* ---------- aba Fornecedores: a carteira de cada um e a lista de todos ---------- */
let fQ='',fR='';
const fVe=()=>S.fv||([...FORN.keys()].some(meu)?'meus':'todos');
const vForn=()=>`<div class="fp"><div class="fpt"><div class="fpc" id="fp-c" role="group" aria-label="Quais fornecedores mostrar"></div><input class="f" id="fp-q" type="search" autocomplete="off" placeholder="Nome, CNPJ, CPF ou contato" aria-label="Procurar fornecedor" value="${esc(fQ)}"><select class="f" id="fp-d" aria-label="Filtrar pelo dono"></select><select class="f" id="fp-r" aria-label="Filtrar pelas regras do pedido" hidden></select><button class="btn fill" data-a="nforn">${ic('add')}Cadastrar fornecedor</button></div><div class="flin fh" aria-hidden="true"><span>Fornecedor</span><span>Contatos</span><span class="fg">Regras do pedido</span><span>Dono</span></div><div class="fpl" id="fp-l"></div></div>`;
function drawForn(){
  const v=fVe(),L=$('#fp-l'),y=L.scrollTop,ks=[...FORN.keys()],n=ks.filter(meu).length,q={};for(const c of ks){const k=dono(c);q[k]=(q[k]||0)+1}
  $('#fp-c').innerHTML=[['meus','Minha carteira',n],['todos','Todos',ks.length]].map(([k,t,m])=>`<button data-fv="${k}" aria-pressed="${v===k}">${t} <small>${m}</small></button>`).join('');
  const D=$('#fp-d');D.hidden=v==='meus';if(S.fd&&S.fd!=='-'&&!q[S.fd])S.fd='';
  D.innerHTML=opt('','Qualquer dono',!S.fd)+opt('-',`Sem dono (${q['']||0})`,S.fd==='-')+Object.keys(q).filter(Boolean).map(k=>[k,dnome(k)]).sort((a,b)=>a[1].localeCompare(b[1])).map(([k,t])=>opt(k,`${t} (${q[k]})`,S.fd===k)).join('');
  const l0=achaForn(fQ).filter(f=>v==='meus'?meu(f.cnpj):!S.fd||(S.fd==='-'?!dono(f.cnpj):dono(f.cnpj)===S.fd)),R=$('#fp-r'),ft=new Set(PEDE?l0.filter(f=>faltaR(f.cnpj).length).map(f=>f.cnpj):[]);
  $('.fp').classList.toggle('cped',!!PEDE);R.hidden=!PEDE;R.innerHTML=opt('','Regras: todos',!fR)+opt('f',`Falta preencher (${ft.size})`,fR==='f')+opt('p',`Preenchidas (${l0.length-ft.size})`,fR==='p');const l=!PEDE||!fR?l0:l0.filter(f=>ft.has(f.cnpj)===(fR==='f'));
  L.innerHTML=l.slice(0,500).map(f=>{const c=f.cnpj,k=dono(c),ct=contatosDe(c);return`<div class="flin"><button class="fo" data-ff="${c}"><b>${esc(f.razao)}</b><small>${rot(c)} ${fmtC(c)}</small></button><div class="fc">${ct.map(o=>`<div class="cw"><span>${esc(o.nome)} <small>${esc(o.tipo)}</small></span>${wa(o.fone)}</div>`).join('')||`<button class="lk" data-fc="${c}">Adicionar contato</button>`}</div>${PEDE?`<div class="fg"><button class="lk" data-fr="${c}">${!REG.has(c)?'Preencher regras':ft.has(c)?'Falta: '+esc(faltaR(c).join(', ')):`<span>${pl(REG.get(c).regras.length,'regra','regras')}</span>`}</button></div>`:''}<div class="fd${k?'':' nd'}">${k?esc(dnome(k)):'Sem dono'}</div><button class="ib" data-fm="${c}" aria-label="Opções de ${esc(f.razao)}" title="Opções">${ic('more_vert')}</button></div>`}).join('')+(l.length>500?`<p>Mostrando 500 de ${l.length}. Digite o nome para achar os outros.</p>`:'')||`<p class="fv">${fQ||fR?'Nenhum fornecedor encontrado.':v==='meus'?'Sua carteira ainda está vazia. O fornecedor entra aqui sozinho quando só você marca compromisso com ele ou quando você o cadastra. Se outra pessoa também usa, ele fica sem dono e continua em Todos.':'Nenhum fornecedor aqui.'}</p>`;
  L.scrollTop=y;
}
/* o master liga a conta da pessoa ao nome dela no Sysmo, para a carteira vir dos pedidos de compra */
async function comprador(id){
  const{data,error}=await sb.rpc('compradores_sysmo');if(error||!data)return snack(erro(error,'Não foi possível ler os compradores. Tente de novo.'));if(!data.length)return snack('Nenhum comprador do Sysmo foi carregado ainda.');
  const at=data.find(k=>k.pessoa===id)?.codigo??'',v=await dlg(`<h3>${esc(pes(id).nome)} no Sysmo</h3><p>Escolha o nome desta pessoa nos pedidos de compra. Os fornecedores que só ela compra entram na carteira dela.</p><div class="lista">${[{codigo:'',nome:'Não é comprador'},...data].map(k=>`<label class="rd"><input type="radio" name="cs" value="${k.codigo}"${k.codigo===at?' checked':''}><span>${esc(k.nome)}${k.pessoa&&k.pessoa!==id?` <small>(ligado a ${esc(pes(k.pessoa)?.nome||'outra conta')})</small>`:''}</span></label>`).join('')}</div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Salvar</button></div>`,d=>{d.get=r=>r?$('input:checked',d).value:null});
  if(v===null||v===undefined||v===String(at))return;
  const r=await sb.rpc('ligar_comprador',{quem:id,comprador:v===''?null:+v});await loadForn().catch(()=>{});snack(r.error?erro(r.error,'Não foi possível salvar. Tente de novo.'):'Carteira atualizada');
}

/* ---------- pedido de compra: regras do fornecedor, conversa e OK no compromisso. Só para o Comercial, compradores e masters (quem decide é o banco, privado.compras) ---------- */
let PEDE='',REG=new Map(),PLOG=[],pSeq=0,rT=0;
const LJ=['Matriz','Guarani','Vila Rosa','Mercado Roselândia','Frederico Linck','Jamaica','Produção'],WC=['dom','seg','ter','qua','qui','sex','sáb'];
const FQ=[['semanal','Toda semana'],['quinzenal','A cada 15 dias'],['mensal','Uma vez por mês'],['avulso','Quando precisar']],DT=[['loja','Em cada loja'],['cd','No CD'],['inv','No CD, dividido por loja (seleção inversa)']],min1=t=>t[0].toLowerCase()+t.slice(1),FM=[['avisar','Avisar e esperar a decisão'],['completar','Completar com o que mais vende'],['esperar','Deixar para o próximo pedido']];
const rs=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),nm=(l,k)=>l.find(o=>o[0]===k)?.[1]||'',pl=(n,a,b)=>`${n} ${n===1?a:b}`;
const fHo=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}),hora=t=>fHo.format(new Date(t)).replace(',',' às');
async function loadPed(){
  const n=++pSeq,u=await sb.rpc('usa_pedido');if(n!==pSeq)return;
  if(u.error&&u.error.code!=='PGRST202')return;if(!u.data){PEDE='';REG=new Map();PLOG=[];PRESAS=[];return refresh()}loadPresas();
  const[r,l]=await Promise.all([tudo('fornecedor_regras','fornecedor,cod_sysmo,obs,regras,alterado_por,alterado_em','fornecedor'),tudo('pedido_log','id,item,dia,dono,fornecedor,autor,tipo,texto,dados,criado_em','id',q=>q.gte('criado_em',add(today(),-120)))]);
  if(n!==pSeq)return;PEDE=u.data;REG=new Map(r.map(o=>[o.fornecedor,o]));PLOG=l;refresh();remind();
}
const pedMudou=()=>{clearTimeout(rT);rT=setTimeout(()=>loadPed().catch(()=>{}),300)};
/* lojas reservadas pelo computador que digita no Sysmo. Só o master vê e solta. Com mais de uma hora, conta como aviso */
let PRESAS=[];
async function loadPresas(){if(!master())return;try{const{data,error}=await sb.rpc('digitar_presas');if(!error){PRESAS=data||[];refresh()}}catch{}}
const minR=o=>Math.max(0,Math.floor((Date.now()-new Date(o.inicio))/6e4)),haT=o=>{const m=minR(o);return m<60?`${m} min`:m<1440?`${Math.floor(m/60)} h`:pl(Math.floor(m/1440),'dia','dias')},presoH=()=>PRESAS.filter(o=>minR(o)>=60);
async function soltaP(id){
  await loadPresas();const o=PRESAS.find(p=>p.id===id);if(!o)return snack('Esta reserva já terminou ou foi solta.');
  const v=await dlg(`<h3 tabindex="-1" autofocus>Soltar pedido preso</h3><p><b>${esc(o.razao)}</b><br>Loja ${esc(o.loja)} (empresa ${o.empresa} no Sysmo)${o.cod?` · código ${o.cod}`:''}<br>Reservado em ${hora(o.inicio)}, há ${haT(o)}.${o.gravadas.length?`<br>Já anotadas: ${esc(o.gravadas.map(g=>`${g.loja} nº ${g.nr}`).join(', '))}.`:''}</p>
  <div class="sit at"><b>Confira no Sysmo antes de soltar</b><span>A digitação pode ter parado depois de salvar. Procure nesta loja um pedido deste fornecedor feito a partir de ${hora(o.inicio)}. Se ele estiver lá, não solte: o pedido seria digitado de novo, em dobro. Peça para anotar o número no computador da digitação.</span></div>
  ${minR(o)<60?'<p class="tbv" style="margin-top:10px!important">Esta reserva é recente. O computador pode estar digitando agora: olhe a tela dele antes.</p>':''}<label class="chk" style="margin-top:10px"><input type="checkbox" id="sp-c"><span>Conferi no Sysmo: este pedido não está salvo nesta loja</span></label>
  <div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok" disabled>Soltar</button></div>`,d=>{const c=$('#sp-c',d);c.onchange=()=>{$('.fill',d).disabled=!c.checked}});
  if(v!=='ok')return;
  let r;try{r=await sb.rpc('digitar_liberar',{id})}catch(e){r={error:e}}
  await loadPresas();snack(r.error?erro(r.error,'Não foi possível soltar. Confira a conexão e tente de novo.'):r.data.fila?'Reserva solta. A loja voltou para a fila da digitação.':'Reserva solta. O pedido não voltou para a fila: confira a situação dele na agenda.');
}
function chegouPed(p){if(p.new?.tipo==='digitado')loadPresas();if(!PEDE||p.eventType!=='INSERT'||!p.new?.id)return pedMudou();if(!PLOG.some(l=>l.id===p.new.id)){PLOG=[...PLOG,p.new].sort((a,b)=>a.id-b.id);refresh();remind()}}
/* o que ainda falta para dar para calcular o pedido */
const faltaR=c=>{const r=REG.get(c),l=r?.regras||[],K=[['lojas','lojas'],['cob','Cobertura'],['ent','Lead Time']];return[...(r?.cod_sysmo?[]:['código do Sysmo']),...K.filter(([k])=>!l.length||l.some(o=>o[k]===undefined)).map(o=>o[1])]};
const diasT=d=>d.length===7?'todos os dias':[...d].sort((a,b)=>(a||7)-(b||7)).map(i=>WC[i]).join(', ');
const regT=r=>[r.lojas?r.lojas.length===LJ.length?'Todas as lojas':r.lojas.join(', '):'',r.dias?diasT(r.dias):'',r.freq?nm(FQ,r.freq).toLowerCase():'',r.cob!==undefined?`cobertura ${pl(r.cob,'dia','dias')}`:'',r.ent!==undefined?`Lead Time ${pl(r.ent,'dia','dias')}`:'',r.min!==undefined?`mínimo ${rs(r.min)}`:'',r.limite?`até ${r.limite}`:'',r.destino?`entrega ${min1(nm(DT,r.destino))}`:'',r.falta?`abaixo do mínimo: ${nm(FM,r.falta).toLowerCase()}`:'',r.obs||''].filter(Boolean).join(' · ');
const regB=c=>{const r=REG.get(c);return`${r?.cod_sysmo?`<small>Código no Sysmo: ${r.cod_sysmo}</small>`:''}${(r?.regras||[]).map(o=>`<div class="rgt">${esc(regT(o))}</div>`).join('')}${r?.obs?`<div class="rgt">${esc(r.obs)}</div>`:''}`};
/* formulário das regras: começa todo em branco, quem preenche é o Comercial */
function regras(c){
  const at=REG.get(c),l=at?.regras?.length?at.regras:[{}];let mexeu=false,n=0;
  const sel=(k,o,v)=>`<select class="f" data-g="${k}">${opt('','Escolher',!v)}${o.map(([a,b])=>opt(a,b,a===v)).join('')}</select>`,num=(k,v,ph)=>`<input class="f" data-g="${k}" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="${ph}" value="${v??''}">`;
  const bloco=(r={})=>{const g=++n;return`<fieldset class="rgp"><legend>Regra</legend><button class="ib s" data-x="tira" type="button" aria-label="Tirar esta regra" title="Tirar esta regra">${ic('delete')}</button>
    <div class="cp">Lojas<div class="esc" data-g="lojas" role="group" aria-label="Lojas">${LJ.map(j=>`<label><input type="checkbox" value="${j}"${r.lojas?.includes(j)?' checked':''}><span>${j}</span></label>`).join('')}</div></div>
    <div class="cp">Dia do pedido<div class="esc" data-g="dias" role="group" aria-label="Dia do pedido">${[1,2,3,4,5,6,0].map(i=>`<label title="${WD[i]}"><input type="checkbox" value="${i}"${r.dias?.includes(i)?' checked':''}><span>${WC[i]}</span></label>`).join('')}</div></div>
    <div class="dois"><label class="cp">Cobertura${num('cob',r.cob,'Quantos dias de venda')}</label><label class="cp">Lead Time${num('ent',r.ent,'Do pedido até a entrega')}</label>
    <label class="cp">Frequência${sel('freq',FQ,r.freq)}</label><label class="cp">Horário limite<input class="f" type="time" data-g="limite" value="${r.limite||''}"></label>
    <label class="cp">Pedido mínimo (R$)<input class="f" data-g="min" inputmode="decimal" maxlength="12" autocomplete="off" placeholder="0,00" value="${r.min!==undefined?Number(r.min).toLocaleString('pt-BR',{minimumFractionDigits:2}):''}"></label><label class="cp">Onde entrega${sel('destino',DT,r.destino)}</label></div>
    <label class="cp">Se não fechar o mínimo${sel('falta',FM,r.falta)}</label>
    <label class="cp">Observação desta regra<input class="f" data-g="obs" maxlength="500" autocomplete="off" placeholder="Ex.: só resfriados; não pedir a linha X" value="${esc(r.obs||'')}"></label></fieldset>`.replace('<legend>Regra</legend>',`<legend data-n="${g}">Regra</legend>`)};
  const le=d=>{
    const out=[];
    for(const[i,b]of $$('.rgp',d).entries()){
      const r={},g=k=>$(`[data-g=${k}]`,b),e=$$('.rgp',d).length>1?`Regra ${i+1}: `:'',int=(k,a,z,t)=>{const v=g(k).value.trim();if(!v)return'';if(!/^\d+$/.test(v)||+v<a||+v>z)return`${e}confira ${t} (de ${a} a ${z}).`;r[k]=+v;return''};
      const lj=$$('input:checked',g('lojas')).map(o=>o.value),di=$$('input:checked',g('dias')).map(o=>+o.value);if(lj.length)r.lojas=lj;if(di.length)r.dias=di.sort();
      const er=int('cob',1,180,'a Cobertura')||int('ent',0,90,'o Lead Time');if(er)return{er};
      const m=g('min').value.replace(/[R$\s]/g,'');if(m){const v=/^\d+\.\d{1,2}$/.test(m)?+m:+m.replace(/\./g,'').replace(',','.');if(!(v>0)||v>=1e7)return{er:`${e}confira o pedido mínimo.`};r.min=Math.round(v*100)/100}
      for(const k of['freq','limite','destino','falta'])if(g(k).value)r[k]=g(k).value;const o=g('obs').value.replace(/\s+/g,' ').trim();if(o)r.obs=o;
      if(Object.keys(r).length)out.push(r);
    }
    const cs=$('#rg-c',d).value.trim();if(cs&&!/^[1-9]\d{0,6}$/.test(cs))return{er:'Confira o código no Sysmo: só números.'};
    return{cod:cs?+cs:null,obs:$('#rg-o',d).value.trim()||null,l:out};
  };
  return dlg(`<h3 tabindex="-1" autofocus>Regras do pedido</h3><p><b>${esc(fnome(c))}</b><br>${rot(c)} ${fmtC(c)}</p><div class="lista rgl"><div class="dois"><label class="cp">Código no Sysmo<input class="f" id="rg-c" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="Código interno do fornecedor" value="${at?.cod_sysmo||''}"></label><p class="dica">É por ele que o pedido é gerado no fornecedor certo.</p></div><div id="rg-l">${l.map(bloco).join('')}</div><button class="btn line" data-x="mais" type="button">${ic('add')}Outra regra</button><p class="dica">Use outra regra quando lojas ou dias têm Cobertura, Lead Time ou mínimo diferentes.</p><label class="cp" style="margin-top:14px">Observação fixa do fornecedor<textarea class="f" id="rg-o" maxlength="1000" placeholder="Vale para todos os pedidos deste fornecedor">${esc(at?.obs||'')}</textarea></label></div>${at?`<p class="dica">Última alteração: ${esc(at.alterado_por===ME.id?'você':pnome(at.alterado_por)||'outra pessoa')}, ${hora(at.alterado_em)}</p>`:''}<div class="err" role="alert"></div><div class="ft"><button class="btn" data-x="fecha" type="button">Cancelar</button><button class="btn fill" data-x="salva" type="button">Salvar</button></div>`,d=>{
    d.className='largo pdg';const er=t=>{$('.err',d).textContent=t||''},conta=()=>{const b=$$('.rgp',d);b.forEach((f,i)=>{$('legend',f).textContent=b.length>1?`Regra ${i+1}`:'Regra'})};conta();
    const sair=async()=>{if(!mexeu||await certeza('Descartar o que foi digitado?','As regras não foram salvas.','Descartar'))d.close()};
    d.addEventListener('input',()=>{mexeu=true;er('')});d.addEventListener('cancel',e=>{if(e.target===d&&mexeu){e.preventDefault();sair()}});
    d.addEventListener('click',async e=>{
      const b=e.target.closest('[data-x]');if(!b)return;const x=b.dataset.x;
      if(x==='fecha')return sair();
      if(x==='mais'){if($$('.rgp',d).length>=12)return er('São no máximo 12 regras por fornecedor.');$('#rg-l',d).insertAdjacentHTML('beforeend',bloco());conta();$$('.rgp',d).at(-1).scrollIntoView({block:'start',behavior:'smooth'});return}
      if(x==='tira'){const f=b.closest('.rgp');mexeu=true;if($$('.rgp',d).length>1)f.remove();else f.outerHTML=bloco();return conta()}
      if(x!=='salva')return;const v=le(d);if(v.er)return er(v.er[0].toUpperCase()+v.er.slice(1));b.disabled=true;er('');
      const{error}=await sb.rpc('salvar_regras',{forn:c,cod:v.cod,obs:v.obs,regras:v.l,visto:at?.alterado_em||null});
      if(error){er(erro(error,'Não foi possível salvar. Confira a conexão e tente de novo.'));b.disabled=false;return}
      await loadPed().catch(()=>{});d.close();const f=faltaR(c);snack(f.length&&(v.cod||v.obs||v.l.length)?'Regras salvas. Ainda falta: '+f.join(', '):'Regras salvas');
    });
  });
}
/* a conversa é do compromisso naquela data. "ped" aponta para a conversa que a data já tinha antes de virar item separado */
const chP=(it,d)=>it.ped&&(!it.rec||d===it.d1)?it.ped:it.id+'|'+dk(it,d),temP=it=>PEDE==='tudo'&&!!it.forn&&!it.org,conP=x=>{const k=chP(x.it,x.d),o=x.it._d||ME.id;return PLOG.filter(l=>l.item+'|'+l.dia===k&&l.dono===o&&l.fornecedor===x.it.forn)};
/* a correção de alguém é uma versão nova do pedido, em nome da pessoa. Ela não responde às mensagens: quem ainda espera o Claude continua esperando */
function estP(l){let s='nada',u=null,pr=null,cl=0;for(const r of l){if(!r.autor)cl=r.id;if(r.tipo!=='msg'){s=r.tipo==='voltar'?'pronto':r.tipo;u=r;if(r.tipo==='pronto')pr=r}}const f=l.at(-1),ult=u?.tipo==='pronto'&&u.autor?Math.min(cl,u.id):u?.id||0;return{s,u,pr,dep:l.some(r=>r.tipo==='msg'&&r.autor&&r.id>ult),resp:!!f&&!f.autor&&f.tipo==='msg'}}
const quemP=r=>!r.autor?'Claude':r.autor===ME.id?'Você':pnome(r.autor)||'Outra pessoa',valP=r=>[r?.dados?.itens?pl(r.dados.itens,'item','itens'):'',r?.dados?.valor?rs(r.dados.valor):''].filter(Boolean).join(' · ');
/* título, explicação e tom da situação do pedido */
function sitP(e){if(e.resp&&(e.s==='pedir'||e.s==='pronto'&&e.dep))return['O Claude respondeu','Leia a mensagem abaixo.','at'];const q=e.u&&quemP(e.u),h=e.u&&hora(e.u.criado_em);return{
  nada:['Pedido ainda não solicitado','','' ],
  pedir:['Pedido solicitado',`${q} pediu em ${h}. O Claude monta e avisa aqui.`,'an'],
  pronto:e.dep?['Correção enviada','O Claude vai ler a mensagem e refazer o pedido.','an']:[e.pr?.autor?`Pedido corrigido por ${quemP(e.pr)==='Você'?'você':quemP(e.pr)}: falta o OK`:'Pedido pronto para conferir',valP(e.pr),'at'],
  ok:e.dep?['OK suspenso','Alguém escreveu depois do OK. O pedido só é digitado com um novo OK.','at']:['Pedido aprovado',`OK de ${q==='Você'?'você':q} em ${h}. ${okT(e.u)?okT(e.u)[0].toUpperCase()+okT(e.u).slice(1)+'. ':''}Falta digitar no Sysmo.`,'bom'],
  nao:['Não fazer este pedido',`${q} marcou em ${h}.`,''],
  digitado:['Pedido digitado no Sysmo',`Nº ${e.u?.dados?.nr||''} · ${h}`,'bom']}[e.s]}
const pedR=x=>{const l=conP(x),e=estP(l),[t,s]=sitP(e),m=l.at(-1);return`<div class="pdr"><div>${esc(t)}${m?.tipo==='msg'?`<small>${esc(quemP(m))}: ${esc(m.texto.slice(0,90))}</small>`:s?`<small>${esc(s)}</small>`:''}</div><button class="btn${e.s==='pronto'&&!e.dep?' fill':' line'}" data-x="ped">${e.s==='pronto'&&!e.dep?'Conferir':e.s==='nada'?'Fazer pedido':'Abrir'}</button></div>`};
const TAB=window.telaTabela?.({$,$$,esc,ic,dlg,rs,pl,snack,certeza,erro,sb:()=>sb});
/* pagamento e entrega que vão no OK, para quem digita no Sysmo */
const okT=r=>[r?.dados?.entrega?`entrega em ${r.dados.entrega.slice(8)}/${r.dados.entrega.slice(5,7)}`:'',r?.dados?.pgto?`pagamento: ${r.dados.pgto}`:''].filter(Boolean).join(' · ');
const okD=(p,a)=>dlg(`<h3>Dar OK neste pedido?</h3><p>${p}</p><label class="cp">Previsão de entrega<input class="f" type="date" id="ok-e" min="${today()}" max="${add(today(),180)}" value="${a?.entrega>=today()?a.entrega:''}"></label><label class="cp">Pagamento<input class="f" id="ok-p" maxlength="80" placeholder="Ex.: boleto 28 dias" value="${esc(a?.pgto||'')}"></label><p>Em branco, fica o padrão do Sysmo para este fornecedor.</p><div class="err" id="ok-x" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Dar OK</button></div>`,d=>{d.get=v=>{if(!v)return null;const e=$('#ok-e',d),p=$('#ok-p',d).value.trim();if(!e.checkValidity()){$('#ok-x',d).textContent='Confira a previsão de entrega: de hoje até 180 dias.';return}return{...(e.value?{entrega:e.value}:{}),...(p?{pgto:p}:{})}}});
/* o que a pessoa corrigiu: produto, loja, de quanto para quanto */
const corP=r=>{const m=r.dados?.mud||[];return`<details class="cor"${m.length<4?' open':''}><summary>${esc(quemP(r))} corrigiu ${pl(m.length,'quantidade','quantidades')} · ${hora(r.criado_em)}</summary>${m.map(([lj,,n,a,b])=>`<div>${esc(n)} <small>${esc(lj)}</small> <b>${a} → ${b}</b></div>`).join('')}<div>Ficou: ${esc(valP(r))}</div></details>`};
async function planilha(r){
  const{data,error}=await sb.storage.from('pedidos').download(r.dados.arquivo);if(error||!data)return snack('Não foi possível abrir a planilha. Tente de novo.');
  let arq=data;try{if(TAB)arq=await TAB.planilha(data,r)}catch{return snack('Não foi possível colocar as correções na planilha. Atualize a página e tente de novo.')}
  const a=document.createElement('a'),u=URL.createObjectURL(arq);a.href=u;a.download=(r.dados.nome||'pedido')+(r.dados.mq?'_corrigido':'')+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);
}
/* opções de regra para este pedido: as do dia, todas ou uma só */
function opR(c,d){const l=REG.get(c)?.regras||[],w=d?dow(d):-1,m=l.filter(r=>r.dias?.includes(w));if(l.length<2)return{o:[['',l]],i:0};const o=[...(m.length>1&&m.length<l.length?[[`As ${m.length} regras de ${WD[w]}`,m]]:[]),[l.length===2?'As 2 regras':`Todas as ${l.length} regras`,l],...l.map(r=>[regT(r),[r]])];return{o,i:m.length===1?o.findIndex(q=>q[1].length===1&&q[1][0]===m[0]):0}}
function pedido(k){
  let x=byKey(k);if(!x||!temP(x.it))return snack('Este pedido não está mais nesta data.');closeAll();
  return dlg(`<div class="pdh"><div><h3>Pedido de compra</h3><p><b>${esc(fnome(x.it.forn))}</b><br>${esc(x.title)} · ${x.d1?esc(when(x)):'Sem data'}</p></div><button class="ib" data-r="" type="button" aria-label="Fechar" title="Fechar">${ic('close')}</button></div><div id="pd-s"></div><div class="lista conv" id="pd-l" role="log" aria-label="Conversa do pedido"></div><div class="err" role="alert"></div><div id="pd-w"><div class="sgs">${['Considere 1 dia a mais','Considere 1 dia a menos','Tirar o item '].map(t=>`<button type="button" data-sg="${t}">${t.trim()}</button>`).join('')}</div><div class="esv"><textarea class="f" id="pd-t" rows="2" maxlength="2000" placeholder="Escreva uma mudança de cálculo ou recado" aria-label="Mensagem do pedido"></textarea><button class="ib" data-x="msg" type="button" aria-label="Enviar" title="Enviar">${ic('send')}</button></div><p class="dica" id="pd-d"></p></div>`,d=>{
    d.className='largo pdd';const T=$('#pd-t',d),L=$('#pd-l',d),er=t=>{$('.err',d).textContent=t||''};let ant=-1,ocupado=false,rq=null;
    const draw=()=>{
      x=byKey(k)||x;const c=x.it.forn,l=conP(x),e=estP(l),[t,s,tom]=sitP(e),f=faltaR(c),op=opR(c,x.d),B=(a,n,cl='line')=>`<button class="btn ${cl}" data-x="${a}" type="button">${n}</button>`,qs=rq??op.i;
      const bt=e.s==='nada'||e.s==='nao'?(f.length?B('regras','Preencher regras','fill'):B('pedir',e.s==='nao'?'Pedir de novo':'Solicitar pedido','fill'))+(e.s==='nada'?B('nao','Não fazer hoje'):''):e.s==='pedir'?B('nao','Cancelar o pedido'):e.s==='pronto'?B('ok',e.dep?'Dar OK assim mesmo':'Dar OK',e.dep?'line':'fill')+B('nao','Não fazer'):e.s==='ok'?(e.dep?B('ok','Dar OK de novo','fill'):'')+B('voltar','Tirar o OK'):'';
      const usa=e.s==='nada'||e.s==='nao'?null:l.filter(r=>r.tipo==='pedir').at(-1)?.dados?.regras;
      $('#pd-s',d).innerHTML=`<div class="sit ${tom}"><b>${esc(t)}</b>${s?`<span>${esc(s)}</span>`:''}${(e.s==='nada'||e.s==='nao')&&f.length?`<span>Para gerar, falta preencher: ${esc(f.join(', '))}.</span>`:''}${(e.s==='nada'||e.s==='nao')&&!f.length&&op.o.length>1?`<label class="cp">Usar qual regra?<select class="f" id="pd-q">${op.o.map((o,i)=>opt(i,o[0],i===qs)).join('')}</select></label>`:''}${bt||e.pr?`<div class="bts">${bt}${TAB?.base(e.pr)&&(e.s==='pronto'||e.s==='ok')?B('tab','Corrigir quantidades'):''}${e.pr?.dados?.arquivo?B('xls','Abrir planilha'):''}</div>`:''}</div>${f.length?'':`<details class="rgd"><summary>${usa?'Regra usada neste pedido':'Regras deste fornecedor'}</summary>${usa?usa.map(o=>`<div class="rgt">${esc(regT(o))}</div>`).join(''):regB(c)}<button class="lk" data-x="regras" type="button">Alterar as regras do fornecedor</button></details>`}`;
      if(l.length!==ant){
        const LN={pedir:'solicitou o pedido',ok:'deu o OK',voltar:'tirou o OK',nao:'marcou para não fazer'};
        L.innerHTML=l.map(r=>r.autor&&r.tipo==='pronto'?corP(r):r.autor&&r.tipo!=='msg'?`<div class="lnh">${esc(quemP(r))} ${LN[r.tipo]} · ${hora(r.criado_em)}${r.tipo==='ok'&&okT(r)?`<br>${esc(okT(r))}`:''}</div>`:`<div class="bl${r.autor===ME.id?' eu':r.autor?'':' cl'}"><small>${esc(quemP(r))} · ${hora(r.criado_em)}</small>${r.tipo==='pronto'?`<b>Pedido pronto${valP(r)?': '+esc(valP(r)):''}</b>`:r.tipo==='digitado'?`<b>Digitado no Sysmo: pedido nº ${esc(r.dados?.nr)}</b>`:''}${r.texto?`<div>${link(r.texto)}</div>`:''}</div>`).join('')||'<p class="nada">Nenhuma mensagem ainda. Escreva aqui o que mudar neste pedido.</p>';
        ant=l.length;L.scrollTop=L.scrollHeight;
        const u=l.at(-1);baixa('o:'+chP(x.it,x.d));if(u&&u.autor!==ME.id&&!seen.includes('o:'+u.id))marca(['o:'+u.id]);
      }
      $('.sgs',d).hidden=e.s==='digitado'||e.s==='nao';$('#pd-d',d).textContent=e.s==='digitado'?'O pedido já está no Sysmo: o que for escrito aqui não muda mais o pedido.':'Vale só para este pedido. O Claude lê de tempos em tempos, então a resposta não é na hora.';
    };
    const anota=async(tipo,o={})=>{
      if(ocupado)return false;ocupado=true;er('');$$('button',d).forEach(b=>b.disabled=true);
      const visto=PLOG.reduce((m,r)=>Math.max(m,r.id),0),{error}=await sb.rpc('pedido_anotar',{item:x.it.id,dia:x.d||'x',tipo,texto:null,dados:null,visto,...o});
      await loadPed().catch(()=>{});ocupado=false;$$('button',d).forEach(b=>b.disabled=false);draw();
      if(error)er(erro(error,'Não foi possível gravar. Confira a conexão e tente de novo.'));return!error;
    };
    const envia=async()=>{const t=T.value.trim();if(!t)return T.focus();if(await anota('msg',{texto:t})){T.value='';T.focus()}};
    T.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();envia()}});
    d.addEventListener('change',e=>{if(e.target.id==='pd-q')rq=+e.target.value});
    d.addEventListener('click',async e=>{
      const g=e.target.closest('[data-sg]');if(g){T.value=(T.value.trim()?T.value.trim()+'\n':'')+g.dataset.sg;T.focus();return}
      const b=e.target.closest('[data-x]');if(!b)return;const a=b.dataset.x,l=conP(x),s=estP(l),op=opR(x.it.forn,x.d);
      if(a==='msg')return envia();if(a==='regras')return regras(x.it.forn);if(a==='xls')return planilha(s.pr);
      if(a==='tab')return TAB.abre({x,pr:s.pr,nome:fnome(x.it.forn),quando:x.d1?when(x):'Sem data',visto:l.at(-1).id,ok:s.s==='ok',feito:()=>loadPed().catch(()=>{})});
      if(a==='pedir')return anota('pedir',{dados:{regras:op.o[rq??op.i][1]}});
      if(a==='ok'){const o=await okD(`${esc(fnome(x.it.forn))}${valP(s.pr)?': '+esc(valP(s.pr)):''}. Depois do OK, o pedido fica liberado para digitar no Sysmo.${s.dep?' <b>A última mensagem ainda não foi respondida: o pedido vai como está.</b>':''}`,l.filter(r=>r.tipo==='ok').at(-1)?.dados);return o?anota('ok',{dados:Object.keys(o).length?o:null}):undefined}
      if(a==='nao'&&s.s!=='nada'&&!await certeza('Não fazer este pedido?','Ele não será digitado no Sysmo. Dá para pedir de novo depois.','Não fazer'))return;
      anota(a);
    });
    TELAS.add(draw);d.addEventListener('close',()=>TELAS.delete(draw));draw();requestAnimationFrame(()=>{L.scrollTop=L.scrollHeight}); /* só rola depois que a janela aparece */
  });
}
/* da conversa para o compromisso na agenda */
function achaP(r){const k=r.item+'|'+r.dia;for(const C of['events','tasks'])for(const it of DB[C]){if(it.forn!==r.fornecedor||(it._d||ME.id)!==r.dono||it.org)continue;const d=it.ped===k?it.d1:it.id===r.item?r.dia==='x'?it.d1:r.dia:null;if(it.ped!==k&&it.id!==r.item)continue;const x=byKey((C==='tasks'?'t:':'e:')+it.id+'|'+(d||''));if(x&&chP(it,x.d)===k)return x}return null}
/* conversas que são comigo: da minha agenda, de quem está ligado a mim ou em que eu já entrei */
function minhasP(){if(PEDE!=='tudo')return[];const g=new Map();for(const r of PLOG){const k=[r.item,r.dia,r.dono,r.fornecedor].join('|');g.has(k)?g.get(k).push(r):g.set(k,[r])}return[...g.values()].filter(l=>l[0].dono===ME.id||liga(l[0].dono)||l.some(r=>r.autor===ME.id)).map(l=>({l,e:estP(l)}))}
const paraConferir=()=>minhasP().filter(o=>o.e.s==='pronto'&&!o.e.dep||o.e.s==='ok'&&o.e.dep).map(o=>({...o,x:achaP(o.l[0])})).filter(o=>o.x);
/* avisos de quem escreveu ou mudou o pedido nas últimas 48 horas */
const avisosP=()=>minhasP().map(o=>({...o,u:o.l.at(-1)})).filter(o=>o.u.autor!==ME.id&&['msg','pronto','ok','digitado'].includes(o.u.tipo)&&Date.now()-new Date(o.u.criado_em)<1728e5).map(o=>({...o,x:achaP(o.u)})).filter(o=>o.x).map(({u,x})=>['o:'+u.item+'|'+u.dia,'o:'+u.id,{msg:`${quemP(u)} escreveu no pedido`,pronto:u.autor?`${quemP(u)} corrigiu o pedido`:'Pedido pronto para conferir',ok:`${quemP(u)} deu o OK no pedido`,digitado:'Pedido digitado no Sysmo'}[u.tipo],`${fnome(x.it.forn)} · ${x.d1?when(x):'Sem data'}`,()=>pedido(x.k)]);

/* ---------- RH: a área fica em rh.js. Aqui só o resumo sem nomes (quantos atestados e prazos, hora e loja das entrevistas de hoje); vazio para quem não tem acesso ---------- */
let RHI=null,rhL=0;
const RHT=window.telaRH?.({$,$$,esc,ic,opt,dlg,menu,snack,erro,nrm,today,add,diff,fW,LOJAS,soFone:s=>soFone(s),foneOk:s=>foneOk(s),fmtF:s=>fmtF(s),mascara:(e,f)=>mascara(e,f),wa:f=>wa(f),certeza:(...a)=>certeza(...a),tudo:(...a)=>tudo(...a),sb:()=>sb,eu:()=>ME,info:()=>RHI,resumo:()=>loadRH(),naTela:()=>S.mode==='rh'&&!Q,sair(){$$('dialog[open]').forEach(d=>d.close());closeAll();A.mcal()}});
async function loadRH(auto){if(!RHT)return;rhL=Date.now();const{data,error}=await sb.rpc('rh_resumo');if(error)return;const a=RHI&&RHI.atestados;RHI=data||null;if(!RHI&&S.mode==='rh')S.mode='cal';if(RHI&&(auto&&S.mode==='rh'||a!==null&&RHI.atestados!==a))RHT.atualiza();refresh();remind()}

/* ---------- ações ---------- */
function go(d,v){S.date=d;miniM=d;if(v){S.view=v;S.mode='cal'}if(innerWidth<=900&&!S.noside)S.noside=true;fresh=v?true:fresh;save();render()}
function step(n){const v=S.view;go(v==='d'?add(S.date,n):v==='w'||v==='u'?add(S.date,7*n):v==='4'?add(S.date,4*n):v==='y'?addM(S.date,12*n):addM(v==='m'?S.date.slice(0,8)+'01':S.date,n))}
const setView=v=>{fresh=true;S.view=v;S.mode='cal';qx();save();render()};
function qx(){Q='';$('#q').value='';$('#busca').hidden=true;$('#ttl').hidden=false}
function newAt(kind){if(!canW())return;const o={kind};if(kind==='t'){o.t1=null;if(S.mode==='tasks')o.d1=null}openForm(blank(o))}
const mv=(id,o)=>commit([['cals',id,{...clean(cals().find(c=>c.id===id)),...o}]],'Agenda atualizada');
const A={
  side(){S.noside=!S.noside;save();render()},today(){fresh=true;go(today())},prev(){step(-1)},next(){step(1)},
  search(){$('#busca').hidden=false;$('#ttl').hidden=!OL();$('#q').focus()},qx(){qx();render()},
  mcal(){S.mode='cal';qx();fresh=true;save();render()},mtask(){S.mode='tasks';qx();save();render()},
  mforn(){S.mode='forn';if(innerWidth<=900)S.noside=true;qx();save();render();fornMudou()},
  mrh(v){if(!RHI||ED)return;S.mode='rh';if(innerWidth<=900)S.noside=true;qx();render();RHT.chega(typeof v==='string'?v:'')},
  async nforn(){const c=await cadForn(achaForn(fQ).length?'':fQ);if(!c)return;fQ=$('#fp-q').value='';S.fd='';if(!meu(c))S.fv='todos';save();render();snack(fnome(c)+' salvo')},
  toda(){const t=team(),v=t.some(p=>S.phide[p.id]);S.phide=v?{}:Object.fromEntries(t.map(p=>[p.id,1]));save();render()},
  conta(b){menu(b,[{html:`<div class="mi quem"><span class="av" style="${cv(hex(ME.cor,'#00a9e0'))}">${esc(ME.nome.charAt(0))}</span><span>${esc(ME.nome)}<small>${master()?'Master: vê todas as agendas':resp().length?'Assistente de '+esc(nomes(resp())):'Minha agenda'}</small>${assi().length?`<small>Assistentes: ${esc(nomes(assi()))}</small>`:''}</span></div>`},'-',...(master()?[{t:'Meus assistentes',ic:'group',f:()=>assistentes(ME.id)}]:[]),{t:'Trocar minha senha',ic:'lock',f:trocarSenha},{t:'Sair',ic:'logout',f:sair}],{end:true})},
  allopen(){allOpen=!allOpen;render()},
  novoev(){newAt('e')},vis(b){setView(b.dataset.v)},
  new(b){menu(b,[{t:'Evento',ic:'event',k:'C',f:()=>newAt('e')},{t:'Tarefa',ic:'task_alt',k:'T',f:()=>newAt('t')}])},
  views(b){const tg=(k,t)=>({t,ic:S[k]?'check':'',f(){S[k]=!S[k];save();render()}});menu(b,[...(OL()?['d','u','w','m','y','p','4']:['d','w','m','y','p','4']).map(v=>({t:VN[v][0],k:VN[v][1],f:()=>setView(v)})),'-',tg('weekend','Mostrar fins de semana'),tg('showDone','Mostrar tarefas concluídas')],{end:true})},
  cfg(b){menu(b,[...(master()?[{t:'Pessoas e acessos',ic:'group',f:pessoas}]:[]),{t:'Fornecedores',ic:'storefront',f:()=>A.mforn()},{t:'Avisos',ic:'notifications',f:()=>avisos()},'-',{t:'Semana começa na segunda-feira',ic:S.mon?'check':'',f(){S.mon=!S.mon;save();render()}},{t:'Atalhos do teclado',ic:'keyboard',f:keys}],{end:true})},
  pessoas(){pessoas()},notif(b){notif(b)},
  async newcal(){const o=await nameDlg('Criar agenda',{color:COLORS[DB.cals.length*3%COLORS.length][1]},1);if(o)commit([['cals',newId(),{...o,o:Date.now()}]],'Agenda criada')},
  async newlist(){const o=await nameDlg('Criar lista de tarefas',{});if(o)commit([['lists',newId(),{name:o.name,o:Date.now()}]],'Lista criada')},
};
function keys(){dlg(`<h3>Atalhos do teclado</h3><div class="keys">${[['C','Criar evento'],['T','Criar tarefa'],['H','Ir para hoje'],['J  K','Avançar ou voltar'],['D W M Y A X','Dia, semana, mês, ano, programação, 4 dias'],['Q','Alternar entre agenda e tarefas'],['F','Fornecedores'],...(RHI?[['R','RH']]:[]),['/','Pesquisar'],['E','Editar o item aberto'],['Delete','Excluir o item aberto'],['Botão direito','Mudar a cor ou excluir'],['Esc','Fechar']].map(([k,t])=>`<kbd>${k}</kbd><span>${t}</span>`).join('')}</div><div class="ft"><button class="btn fill" data-r="">Fechar</button></div>`)}
function calMenu(b,id){
  const tk=id==='_t',c=tk?{name:'Tarefas',color:hex(S.tcolor,'#3f51b5')}:cals().find(o=>o.id===id),its=[{t:'Mostrar somente esta',f(){S.hide={};for(const o of[...cals().map(o=>o.id),'_t','_h'])if(o!==id)S.hide[o]=1;S.phide=Object.fromEntries(team().map(p=>[p.id,1]));save();render()}},{t:'Mostrar todas',f(){S.hide={};S.phide={};save();render()}}];
  if(tk||canW())its.push('-',{html:cores(c.color)});
  if(!tk&&canW())its.push('-',{t:'Renomear',ic:'edit',async f(){const o=await nameDlg('Renomear agenda',c);if(o)mv(id,{name:o.name})}},{t:'Excluir agenda',ic:'delete',async f(){
    const n=DB.events.filter(e=>e.cal===id).length;if(n)return snack(`“${c.name}” ainda tem ${n} ${n>1?'eventos':'evento'}. Mude a agenda deles ou exclua-os antes.`);if(cals().length<2)return snack('É preciso manter pelo menos uma agenda.');commit([['cals',id,null]],'Agenda excluída')}});
  menu(b,its,{color:v=>{if(tk){S.tcolor=v;save();render()}else mv(id,{color:v})}});
}
/* pessoas e acessos: tela só do master; quem garante as regras é o banco (definir_acesso) e a função criar-pessoa */
const PAPEL={usuario:'Usuário',assistente:'Assistente',master:'Master'},papelDe=p=>p.papel==='master'?'master':resp(p.id).length?'assistente':'usuario';
/* visual de cada pessoa: só aparência, escolhido pelo master */
const VIS={padrao:'padrão',outlook:'estilo Outlook'};
async function mudaVisual(id,v){
  const{error}=await sb.rpc('definir_visual',{pessoa:id,novo_visual:v});
  if(error)return erro(error,'Não foi possível mudar o visual. Confira a conexão e tente de novo.');
  await loadPes(ME.id).catch(()=>{});refresh();return'';
}
/* setor de cada pessoa: separa a equipe na tela e decide se os assistentes dela veem a agenda dela (só no Comercial). A lista começa com estes dois e ganha os que o master criar */
const porSetor=l=>[...new Set(l.map(p=>p.setor||''))].sort((a,b)=>a.localeCompare(b)).map(s=>[s,l.filter(p=>(p.setor||'')===s)]);
const setores=()=>{const u=PES.map(p=>p.setor).filter(Boolean),tem=new Set(u.map(nrm));return[...new Set([...['Comercial','RH'].filter(s=>!tem.has(nrm(s))),...u])].sort((a,b)=>a.localeCompare(b))};
const campoSetor=(at='')=>`<label class="cp">Setor<select class="f" id="st-s"><option value="">Sem setor</option>${setores().map(s=>`<option${s===at?' selected':''}>${esc(s)}</option>`).join('')}<option value="+">Novo setor…</option></select></label><label class="cp" id="st-l" hidden>Nome do setor<input class="f" id="st-n" maxlength="30" autocomplete="off"></label>`;
const ligaSetor=d=>{$('#st-s',d).onchange=e=>{const n=e.target.value==='+';$('#st-l',d).hidden=!n;if(n)$('#st-n',d).focus()}},leSetor=d=>{const v=$('#st-s',d).value,n=$('#st-n',d).value.replace(/\s+/g,' ').trim();return v==='+'?setores().find(s=>nrm(s)===nrm(n))||n||null:v};
async function mudaSetor(id,s){
  const{error}=await sb.rpc('definir_setor',{pessoa:id,novo_setor:s});
  if(error)return erro(error,'Não foi possível mudar o setor. Confira a conexão e tente de novo.');
  await loadPes(ME.id).catch(()=>{});refresh();return'';
}
const escolheSetor=p=>dlg(`<h3>Setor de ${esc(p.nome)}</h3><p>Separa a equipe por setor na sua tela. No Comercial, os assistentes de ${esc(p.nome)} veem a agenda de ${esc(p.nome)}. Nos outros setores, não.</p>${campoSetor(p.setor||'')}<div class="err" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Salvar</button></div>`,d=>{ligaSetor(d);d.get=v=>{if(!v)return null;const s=leSetor(d);if(s!==null)return s;$('.err',d).textContent='Digite o nome do setor.'}});
const euPrimeiro=()=>[...PES].sort((a,b)=>(b.id===ME.id)-(a.id===ME.id)||a.nome.localeCompare(b.nome)),opAcesso=at=>Object.entries(PAPEL).map(([k,t])=>`<option value="${k}"${k===at?' selected':''}>${t}</option>`).join('');
const marcar=(ps,at=[])=>`<div class="lista">${ps.map(p=>`<label class="rd"><input type="checkbox" value="${esc(p.id)}"${at.includes(p.id)?' checked':''}><span>${esc(p.nome)}${p.id===ME.id?' (você)':''}${p.ativo?'':' <small>(acesso bloqueado)</small>'}</span></label>`).join('')}</div>`;
let telaPes=null;
async function mudaAcesso(id,papel,rs){
  const{error}=await sb.rpc('definir_acesso',{pessoa:id,novo_papel:papel==='master'?'master':'membro',responsaveis:rs});
  if(error)return erro(error,'Não foi possível mudar o acesso. Confira a conexão e tente de novo.');
  await loadPes(ME.id).catch(()=>{});refresh();return'';
}
const escolheResp=p=>dlg(`<h3>${esc(p.nome)} é assistente de quem?</h3><p>Quem for marcado vê a agenda de ${esc(p.nome)} e inclui atividades nela. ${esc(p.nome)} só vê a agenda de quem for do Comercial.</p>${marcar(euPrimeiro().filter(o=>o.id!==p.id),resp(p.id))}<div class="err" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Salvar</button></div>`,d=>{d.get=v=>{if(!v)return null;const l=$$('.lista input:checked',d).map(i=>i.value);if(l.length)return l;$('.err',d).textContent='Marque pelo menos uma pessoa.'}});
function pessoas(){
  return dlg(`<h3>Pessoas e acessos</h3><p><b>Usuário</b> vê só a própria agenda. O responsável vê a agenda do <b>assistente</b> e inclui atividades nela. O assistente só vê a do responsável no setor Comercial. <b>Master</b> vê todas e define os acessos.</p><div class="lista" id="pl"></div><div class="err" id="pl-av" role="status"></div><div class="ft" style="justify-content:space-between"><button class="btn line" data-x="nova">${ic('add')}Criar pessoa</button><button class="btn fill" data-r="">Fechar</button></div>`,d=>{
    d.className='largo';let sig='';
    const av=(t,ok)=>{const e=$('#pl-av',d);e.textContent=t||'';e.classList.toggle('ok',!!ok)};
    const draw=f=>{
      const k=JSON.stringify([PES,VIN]);if(f!==true&&k===sig)return;sig=k;const at=document.activeElement?.id;
      $('#pl',d).innerHTML=euPrimeiro().map(p=>{const eu=p.id===ME.id,r=papelDe(p),i=esc(p.id);return`<div class="pl"><span class="av" style="${cv(hex(p.cor,'#00a9e0'))}">${esc(p.nome.charAt(0))}</span><div><b>${esc(p.nome)}${eu?' (você)':''}</b>${r==='assistente'?`<small>de ${esc(nomes(resp(p.id)))} · <button class="lk" data-x="resp" data-p="${i}" aria-label="Trocar responsável de ${esc(p.nome)}">trocar</button></small>`:''}${p.ativo?'':'<small>Acesso bloqueado</small>'}<small>${p.setor?'Setor '+esc(p.setor):'Sem setor'} · <button class="lk" data-x="set" data-p="${i}" aria-label="${p.setor?'Trocar':'Escolher'} o setor de ${esc(p.nome)}">${p.setor?'trocar':'escolher'}</button></small><small>Visual ${VIS[p.visual]||VIS.padrao} · <button class="lk" data-x="vis" data-p="${i}" aria-label="Mudar o visual de ${esc(p.nome)} para ${VIS[p.visual==='outlook'?'padrao':'outlook']}">mudar para ${VIS[p.visual==='outlook'?'padrao':'outlook']}</button></small></div>${p.ativo?'':`<button class="lib" data-x="lib" data-p="${i}">Liberar</button>`}${eu?'<span class="fixo">Master</span>':`<select class="f" id="ac-${i}" data-p="${i}" aria-label="Acesso de ${esc(p.nome)}">${opAcesso(r)}</select>`}</div>`}).join('');
      if(/^ac-/.test(at||''))document.getElementById(at)?.focus();
    };
    const muda=async(p,v,rs)=>{av('');$$('select,button',$('#pl',d)).forEach(o=>o.disabled=true);const m=await mudaAcesso(p.id,v,rs);draw(true);av(m||(v==='assistente'?`${p.nome} agora é assistente de ${nomes(rs)}.`:`${p.nome} agora é ${PAPEL[v].toLowerCase()}.`),!m)};
    d.addEventListener('change',async e=>{
      const s=e.target.closest('select[data-p]'),p=s&&pes(s.dataset.p);if(!p)return;const v=s.value;let rs=[];
      if(v==='assistente')rs=await escolheResp(p);
      if(v==='master'&&!await dlg(`<h3>Tornar ${esc(p.nome)} master?</h3><p>Vai ver todas as agendas, criar pessoas e mudar o acesso de qualquer um, inclusive o seu.</p><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Tornar master</button></div>`))rs=null;
      rs?muda(p,v,rs):draw(true);
    });
    d.addEventListener('click',async e=>{
      const b=e.target.closest('[data-x]');if(!b)return;const p=pes(b.dataset.p);
      if(b.dataset.x==='nova'){av('');const r=await novaPessoa();draw(true);if(r)av(r.t,r.ok)}
      if(b.dataset.x==='resp'&&p){const rs=await escolheResp(p);if(rs)muda(p,'assistente',rs)}
      if(b.dataset.x==='vis'&&p){const v=p.visual==='outlook'?'padrao':'outlook';av('');b.disabled=true;const m=await mudaVisual(p.id,v);draw(true);av(m||`${p.nome} agora usa o visual ${VIS[v]}.`,!m)}
      if(b.dataset.x==='set'&&p){const s=await escolheSetor(p);if(s===null||s===(p.setor||''))return;av('');b.disabled=true;const m=await mudaSetor(p.id,s),n=pes(p.id)?.setor;draw(true);av(m||(n?`${p.nome} agora é do setor ${n}.`:`${p.nome} ficou sem setor.`),!m)}
      if(b.dataset.x==='lib'&&p){b.disabled=true;const m=await grava(p.id,{ativo:true});draw(true);av(m||`Acesso de ${p.nome} liberado.`,!m)}
    });
    telaPes=draw;d.addEventListener('close',()=>{telaPes=null});draw(true);
  });
}
async function novaPessoa(){
  let fim=null;
  await dlg(`<h3>Criar pessoa</h3><label class="cp">Nome<input class="f" id="np-n" maxlength="60" autocomplete="off"></label><label class="cp">Usuário<input class="f" id="np-u" maxlength="254" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(CFG.dominio?`ana ou ana@${CFG.dominio}`:'nome@empresa.com.br')}"></label><label class="cp">Senha (pelo menos 8 caracteres)<input class="f" id="np-s" type="password" autocomplete="new-password"></label><label class="cp">Repita a senha<input class="f" id="np-s2" type="password" autocomplete="new-password"></label><label class="cp">Acesso<select class="f" id="np-a">${opAcesso('usuario')}</select></label><div id="np-r" hidden><p>Assistente de quem?</p>${marcar(euPrimeiro())}</div>${campoSetor()}<label class="cp">Visual<select class="f" id="np-v"><option value="padrao">Padrão</option><option value="outlook">Estilo Outlook</option></select></label><div class="err" id="np-e" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-x="criar">Criar</button></div>`,d=>{
    const v=s=>$(s,d).value,er=t=>{$('#np-e',d).textContent=t};
    /* o Supabase recusa acento no e-mail: tira na hora, para o master ver como o usuário fica */
    $('#np-u',d).onchange=e=>{e.target.value=nrm(e.target.value).trim()};
    ligaSetor(d);$('#np-a',d).onchange=()=>{$('#np-r',d).hidden=v('#np-a')!=='assistente'};
    $('[data-x=criar]',d).onclick=async e=>{
      const b=e.currentTarget,n=v('#np-n').trim(),s=v('#np-s'),a=v('#np-a'),vi=v('#np-v'),rs=a==='assistente'?$$('#np-r input:checked',d).map(i=>i.value):[],st=leSetor(d);let u=nrm(v('#np-u')).trim();
      const m=!n?'Digite o nome.':!u?'Digite o usuário.':/[^a-z0-9._+@-]/.test(u)?'No usuário, use só letras, números, ponto ou traço, sem espaço.':!u.includes('@')&&!CFG.dominio?'Digite o e-mail completo.':s.length<8?'Use uma senha de pelo menos 8 caracteres.':s!==v('#np-s2')?'As duas senhas estão diferentes.':a==='assistente'&&!rs.length?'Marque de quem a pessoa é assistente.':st===null?'Digite o nome do setor.':'';
      er(m);if(m)return;if(!u.includes('@'))u+='@'+CFG.dominio;
      b.disabled=true;b.textContent='Criando…';
      const{data,error}=await sb.functions.invoke('criar-pessoa',{body:{email:u,senha:s}});
      if(error||!data?.id){let t='';try{t=(await error.context.json()).erro}catch{}er(t||'Não foi possível criar a conta. Confira a conexão e tente de novo.');b.disabled=false;b.textContent='Criar';return}
      const m1=await grava(data.id,{nome:n,ativo:true}),m2=a==='usuario'?'':await mudaAcesso(data.id,a,rs),m3=vi==='padrao'?'':await mudaVisual(data.id,vi),m4=st?await mudaSetor(data.id,st):'',fimU=CFG.dominio&&u.endsWith('@'+CFG.dominio)?u.slice(0,-CFG.dominio.length-1):u;
      fim=m1||m2||m3||m4?{t:`A conta de ${n} foi criada, mas faltou ajustar o acesso, o setor ou o visual. Confira na lista.`}:{t:`${n} já pode entrar com o usuário “${fimU}” e a senha que você digitou.`,ok:1};d.close();
    };
  });
  return fim;
}
/* equipe: só o master vê e só o master consegue gravar (regra no banco) */
async function grava(id,o){
  const{data,error}=await sb.from('perfis').update(o).eq('id',id).select('id');
  if(error||!data.length)return erro(error,'Não foi possível alterar esta pessoa.');
  await loadPes(ME.id).catch(()=>{});refresh();return'';
}
const perfil=async(id,o,msg)=>snack(await grava(id,o)||msg);
function pesMenu(b,id){
  const p=pes(id);if(!p)return;const its=[{t:'Ver somente esta pessoa',f(){S.phide=Object.fromEntries(team().filter(o=>o.id!==id).map(o=>[o.id,1]));for(const o of[...cals().map(o=>o.id),'_t'])S.hide[o]=1;for(const l of lists())S.lhide[l.id]=1;save();render()}},{t:'Ver todas',f(){S.phide={};S.hide={};S.lhide={};save();render()}}];
  if(p.ativo&&assi().includes(id))its.unshift({t:'Incluir evento na agenda',ic:'event',f:()=>openForm(blank({para:id}))},{t:'Incluir tarefa na agenda',ic:'task_alt',f:()=>openForm(blank({kind:'t',t1:null,para:id}))},'-');
  if(master())its.push('-',{t:'Assistentes'+(assi(id).length?` (${assi(id).length})`:''),ic:'group',f:()=>assistentes(id)},{t:'Comprador no Sysmo',ic:'storefront',f:()=>comprador(id)});
  if(master()&&p.papel!=='master')its.push('-',{html:palette(p.cor)},'-',{t:'Mudar nome',ic:'edit',async f(){const o=await nameDlg('Mudar nome',{name:p.nome});if(o)perfil(id,{nome:o.name},'Nome alterado')}},{t:'Definir nova senha',ic:'lock',f:()=>novaSenha(p)},p.ativo?{t:'Bloquear acesso',ic:'block',async f(){if(await dlg(`<h3>Bloquear ${esc(p.nome)}?</h3><p>A pessoa deixa de ver a agenda na hora. Os compromissos dela continuam guardados e visíveis para você.</p><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Bloquear</button></div>`))perfil(id,{ativo:false},'Acesso bloqueado')}}:{t:'Liberar acesso',ic:'check',f:()=>perfil(id,{ativo:true},'Acesso liberado')});
  menu(b,its,{color:c=>perfil(id,{cor:c},'Cor alterada')});
}
function setMenu(b,s){
  const l=team().filter(p=>p.setor===s),oc=l.every(p=>S.phide[p.id]);
  menu(b,[{t:'Ver somente este setor',f(){S.phide=Object.fromEntries(team().filter(p=>p.setor!==s).map(p=>[p.id,1]));for(const o of[...cals().map(o=>o.id),'_t'])S.hide[o]=1;for(const k of lists())S.lhide[k.id]=1;save();render()}},{t:oc?'Mostrar este setor':'Ocultar este setor',f(){for(const p of l)oc?delete S.phide[p.id]:S.phide[p.id]=1;save();render()}},{t:'Ver todas',f(){S.phide={};S.hide={};S.lhide={};save();render()}}]);
}
async function assistentes(id){
  const at=new Set(assi(id)),op=PES.filter(p=>p.id!==id&&(p.papel!=='master'||at.has(p.id)));if(!op.length)return snack('Crie primeiro a conta do assistente em Configurações > Pessoas e acessos.');
  const v=await dlg(`<h3>Assistentes de ${esc(pes(id).nome)}</h3><p>${esc(pes(id).nome)} vê a agenda de quem for marcado e inclui atividades nela. ${abre(id)?`Como o setor é o Comercial, quem for marcado também vê a agenda de ${esc(pes(id).nome)}.`:`Quem for marcado não vê a agenda de ${esc(pes(id).nome)}: isso só vale no setor Comercial.`}</p><div class="lista">${op.map(p=>`<label class="rd"><input type="checkbox" value="${esc(p.id)}"${at.has(p.id)?' checked':''}><span>${esc(p.nome)}${p.ativo?'':' <small>(acesso não liberado)</small>'}</span></label>`).join('')}</div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Salvar</button></div>`,d=>{d.get=r=>r?$$('input:checked',d).map(i=>i.value):null});
  if(!v)return;const nv=v.filter(a=>!at.has(a)),sai=[...at].filter(a=>!v.includes(a));if(!nv.length&&!sai.length)return;
  let e=null;if(nv.length)e=(await sb.from('vinculos').insert(nv.map(a=>({assistente:a,responsavel:id})))).error;
  for(const a of sai)if(!e)e=(await sb.from('vinculos').delete().eq('responsavel',id).eq('assistente',a)).error;
  await loadPes(ME.id).catch(()=>{});refresh();snack(e?erro(e,'Não foi possível salvar os assistentes. Tente de novo.'):'Assistentes atualizados');
}
const senhaDlg=(h,p)=>dlg(`<h3>${h}</h3><p>${p}</p><input class="f" type="password" id="n-s1" autocomplete="new-password" placeholder="Nova senha" aria-label="Nova senha"><input class="f" type="password" id="n-s2" style="margin-top:8px" autocomplete="new-password" placeholder="Repita a nova senha" aria-label="Repita a nova senha"><div class="err" id="n-err" role="alert" style="padding:8px 0 0"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-r="ok">Salvar</button></div>`,d=>{d.get=v=>{if(!v)return null;const a=$('#n-s1',d).value,b=$('#n-s2',d).value,m=a.length<8?'Use pelo menos 8 caracteres.':a!==b?'As duas senhas estão diferentes.':'';$('#n-err',d).textContent=m;return m?undefined:a}});
async function trocarSenha(){const s=await senhaDlg('Trocar minha senha','Use pelo menos 8 caracteres.');if(!s)return;const{error}=await sb.auth.updateUser({password:s});snack(error?erro(error,'Não foi possível trocar a senha. Tente de novo.'):'Senha alterada')}
async function novaSenha(p){const s=await senhaDlg('Nova senha de '+esc(p.nome),'A senha antiga deixa de valer agora. Aparelhos já conectados saem em até uma hora; para cortar na hora, use Bloquear acesso.');if(!s)return;const{error}=await sb.rpc('redefinir_senha',{pessoa:p.id,nova:s});snack(error?erro(error,'Não foi possível definir a senha. Tente de novo.'):'Senha definida')}
async function sair(){await sb.auth.signOut({scope:'local'}).catch(()=>{});location.reload()}
function listMenu(b,id){const l=lists().find(o=>o.id===id);menu(b,[{t:'Renomear lista',ic:'edit',async f(){const o=await nameDlg('Renomear lista',l);if(o)commit([['lists',id,{...clean(l),name:o.name}]],'Lista atualizada')}},{t:'Excluir lista',ic:'delete',f(){const n=DB.tasks.filter(t=>t.list===id).length;if(n)return snack(`“${l.name}” ainda tem ${n} ${n>1?'tarefas':'tarefa'}. Mude a lista delas ou exclua-as antes.`);if(lists().length<2)return snack('É preciso manter pelo menos uma lista.');commit([['lists',id,null]],'Lista excluída')}}],{end:true})}

/* clique fora fecha a janela aberta; o clique que fecha não faz mais nada */
document.addEventListener('pointerdown',e=>{
  noClick=false;const dg=e.target.closest('dialog'),ps=pops.filter(p=>dg?dg.contains(p.el):!p.host);if(!ps.length||e.target.closest('#snack,#rems'))return;
  if(!dg&&$('dialog[open]'))return;
  let i=-1;ps.forEach((p,n)=>{if(p.el.contains(e.target))i=n});const nx=ps[i+1];if(!nx)return;
  const g=nx.guard?.();if(i<0&&!dg&&!e.target.closest('#ed'))noClick=true;if(g){g();return}closePop(nx);
},true);
document.addEventListener('click',e=>{if(noClick){noClick=false;e.stopPropagation();e.preventDefault()}},true);
document.addEventListener('click',e=>{
  const T=e.target,q=(s)=>T.closest(s);let b;
  if((b=q('[data-a]'))&&A[b.dataset.a])return A[b.dataset.a](b);
  if(b=q('[data-ck]')){const x=byKey(b.dataset.ck);if(x&&canW())toggle(x);return}
  if((b=q('[data-k]'))&&!q('.dt'))return openDetail(b.dataset.k,rc(b));
  if(b=q('[data-late]'))return dayPop(null,rc(b),true);if(b=q('[data-more]'))return dayPop(b.dataset.more,rc(b));
  if(b=q('[data-go]'))return qx(),go(b.dataset.go,'d');
  if(b=q('[data-pm]'))return pesMenu(b,b.dataset.pm);if(b=q('[data-st]'))return setMenu(b,b.dataset.st);if(q('.fp')){if(b=q('[data-fv]')){S.fv=b.dataset.fv;save();$('#fp-l').scrollTop=0;return drawForn()}if(b=q('[data-ff]'))return ficha(b.dataset.ff);if(b=q('[data-fc]'))return cadContato(b.dataset.fc);if(b=q('[data-fr]'))return regras(b.dataset.fr);if(b=q('[data-fm]'))return fornMenu(b,b.dataset.fm);return}if(b=q('[data-lib]'))return perfil(b.dataset.lib,{ativo:true},'Acesso liberado');
  if(b=q('[data-cm]'))return calMenu(b,b.dataset.cm);if(b=q('[data-lm]'))return listMenu(b,b.dataset.lm);
  if(b=q('[data-addp]'))return openForm(blank({kind:'t',d1:null,t1:null,para:b.dataset.addp}),rc(b));
  if(b=q('[data-addt]'))return openForm(blank({kind:'t',d1:null,t1:null,list:b.dataset.addt}),rc(b));
  if(q('#side')){if(b=q('[data-mm]')){miniM=b.dataset.mm;render()}else if(b=q('[data-d]'))go(b.dataset.d,S.view==='y'?'d':undefined);return}
  if(q('.yr')&&(b=q('[data-d]')))return dayPop(b.dataset.d,rc(b));
  if(!q('#main')||!canW()||q('button'))return;
  if(b=q('.col')){const m=clamp(Math.floor((e.clientY-rc(b).top)/rc(b).height*48)*30,0,1410),[d2,t2]=unabs(abs(b.dataset.col)+m+60);openForm(blank({d1:b.dataset.col,t1:hhmm(m),d2,t2}),{left:e.clientX,right:e.clientX,top:e.clientY,bottom:e.clientY})}
  else if(b=q('[data-day]'))openForm(blank({d1:b.dataset.day,d2:b.dataset.day,allDay:true,remind:null}),rc(b));
});
document.addEventListener('contextmenu',e=>{
  const b=e.target.closest('[data-k],.tk1'),k=b&&(b.dataset.k||$('[data-k]',b).dataset.k),x=k&&canW()&&!ED&&!drag&&!$('dialog[open]')&&!b.closest('.dt')&&byKey(k);
  if(x&&itemMenu(x,{left:e.clientX,right:e.clientX,top:e.clientY,bottom:e.clientY}))e.preventDefault();
});
document.addEventListener('change',e=>{const t=e.target.dataset;if(e.target.id==='fp-r'){fR=e.target.value;$('#fp-l').scrollTop=0;drawForn()}if(e.target.id==='fp-d'){S.fd=e.target.value;save();$('#fp-l').scrollTop=0;drawForn()}if(t.cal){e.target.checked?delete S.hide[t.cal]:S.hide[t.cal]=1;save();render()}if(t.pes){e.target.checked?delete S.phide[t.pes]:S.phide[t.pes]=1;save();render()}if(t.list&&e.target.type==='checkbox'){e.target.checked?delete S.lhide[t.list]:S.lhide[t.list]=1;save();render()}});
document.addEventListener('toggle',e=>{const l=e.target.dataset?.dl;if(l)e.target.open?openD.add(l):openD.delete(l)},true);
document.addEventListener('pointerdown',e=>{if(ME.id&&innerWidth<=900&&!S.noside&&!e.target.closest('#side,.pop,dialog,#top')){S.noside=true;noClick=true;render()}});
$('#main').addEventListener('input',e=>{if(e.target.id==='fp-q'){fQ=e.target.value.trim();$('#fp-l').scrollTop=0;drawForn()}});
let qT=0;$('#q').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{Q=e.target.value.trim();render()},180)});

/* ---------- arrastar (mouse) ---------- */
const M=$('#main');
const under=e=>{for(const n of document.elementsFromPoint(e.clientX,e.clientY)){const d=n.dataset?.day||n.dataset?.col;if(d)return d}return null};
const ptr=e=>{const cs=$$('.col',M);let c=cs.find(c=>{const r=rc(c);return e.clientX>=r.left&&e.clientX<r.right})||(e.clientX<rc(cs[0]).left?cs[0]:cs.at(-1));const r=rc(c);return abs(c.dataset.col)+clamp((e.clientY-r.top)/r.height*1440,0,1440)};
M.addEventListener('pointerdown',e=>{
  if(noClick||e.button||e.pointerType==='touch'||!canW()||S.mode!=='cal'||Q||pops.length||S.view==='p'||S.view==='y')return;
  const el=e.target.closest('[data-k]'),x=el&&INST.get(el.dataset.k),col=e.target.closest('.col'),o={x0:e.clientX,y0:e.clientY};
  if(x&&(x.kind==='e'||x.kind==='t')){if(edita(x.it))drag={...o,x,m:e.target.closest('.rz')?'rz':col&&!x.bar?'mv':'day',from:under(e)||x.d1,off:col?ptr(e)-x.a0:0}}
  else if(!e.target.closest('button')){if(col)drag={...o,m:'new',p0:ptr(e)};else{const d=e.target.closest('[data-day]')?.dataset.day;if(d)drag={...o,m:'sel',from:d}}}
});
addEventListener('pointermove',e=>{
  if(!drag||drag.end)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<5)return;drag.moved=true;e.preventDefault();
  const{x,m}=drag,r15=n=>Math.round(n/15)*15;let pv=null;
  if(m==='mv'||m==='rz'||m==='new'){const t=$('.tg',M),r=rc(t);if(e.clientY>r.bottom-24)t.scrollTop+=12;else if(e.clientY<r.top+110)t.scrollTop-=8}
  if(m==='mv'){const a=r15(ptr(e)-drag.off),[d1,t1]=unabs(a),[d2,t2]=unabs(a+x.a1-x.a0);pv=x.kind==='t'?{d1,t1,d2:d1}:{d1,t1,d2,t2}}
  if(m==='rz'){const[d2,t2]=unabs(Math.max(x.a0+15,r15(ptr(e))));pv={d1:x.d1,t1:x.t1,d2,t2}}
  if(m==='new'){const p=ptr(e),a=Math.floor(Math.min(p,drag.p0)/15)*15,b=Math.max(a+15,Math.ceil(Math.max(p,drag.p0)/15)*15),dA=Math.floor(drag.p0/1440)*1440,[d1,t1]=unabs(clamp(a,dA,dA+1425)),[d2,t2]=unabs(clamp(b,dA+15,dA+1440));pv={d1,t1,d2,t2,allDay:false}}
  if(m==='day'){const d=under(e);if(!d)return;const n=diff(drag.from,d);pv={d1:add(x.d1,n),d2:add(x.d2,n),t1:x.t1,t2:x.t2}}
  if(m==='sel'){const d=under(e);if(!d)return;pv={d1:d<drag.from?d:drag.from,d2:d<drag.from?drag.from:d,allDay:true}}
  const k=JSON.stringify(pv);if(k!==drag.k){drag.k=k;drag.pv=pv;render()}
});
addEventListener('pointerup',async()=>{
  const g=drag;if(!g||g.end)return;if(!g.moved||!g.pv){drag=null;return}g.end=true;
  noClick=true;setTimeout(()=>{noClick=false},60);
  if(g.x){const p=g.pv,x=g.x;if(p.d1!==x.d1||p.t1!==x.t1||p.d2!==x.d2||(x.kind==='e'&&p.t2!==x.t2)){const n={kind:x.kind,allDay:x.allDay,...p,t1:x.allDay?null:p.t1,guests:x.it.guests,para:own(x.it)?null:x.it._d},id=raiz(x.it);await buscaO(n,id,1);const ch=choqueH(n,id);if(!ch||await ocupado(ch,'Mover mesmo assim'))await moveTo(x,p)}if(drag===g)drag=null;render();return}
  drag=null;openForm(blank({...g.pv,...(g.pv.allDay?{remind:null}:{})}));
});
addEventListener('pointercancel',()=>{if(drag){drag=null;render()}});

/* ---------- teclado ---------- */
document.addEventListener('keydown',e=>{
  if(!ME.id||$('dialog[open]'))return;
  if(e.key==='Escape'){const p=pops.at(-1);if(drag){drag=null;render()}else if(p){const g=p.guard?.();g?g():closePop(p)}else if(ED)ED.quit();else if(!$('#busca').hidden){qx();render()}return}
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&ED){ED.save();return}
  if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.target.type!=='checkbox')return;
  const det=pops.find(p=>p.det),k=e.key.toLowerCase();
  if(det){if(canW()&&(k==='delete'||k==='backspace')){e.preventDefault();det.act('del')}if(canW()&&k==='e'){e.preventDefault();det.act('edit')}return}
  if(ED||pops.length)return;
  const f={c:()=>newAt('e'),t:()=>newAt('t'),h:A.today,j:A.next,n:A.next,k:A.prev,p:A.prev,d:()=>setView('d'),w:()=>setView('w'),m:()=>setView('m'),y:()=>setView('y'),a:()=>setView('p'),x:()=>setView('4'),q:()=>S.mode==='cal'?A.mtask():A.mcal(),f:A.mforn,r:()=>A.mrh(),'/':A.search,'?':keys}[k];
  if(f){e.preventDefault();f()}
});

/* ---------- avisos: cartão na agenda e notificação do computador. Só com a página aberta, mesmo minimizada ---------- */
const NT=new Map(),temPC='Notification'in window&&!/Android|Mobi/i.test(navigator.userAgent),pcOn=()=>temPC&&Notification.permission==='granted'&&S.nt!==false;
let icone='';
function iconePC(){
  if(icone)return icone;const c=document.createElement('canvas'),g=c.getContext('2d');c.width=c.height=96;g.fillStyle='#003865';g.fillRect(0,0,96,96);g.fillStyle='#FFB81C';g.fillRect(0,0,96,26);
  g.strokeStyle='#fff';g.lineWidth=10;g.beginPath();g.moveTo(27,60);g.lineTo(42,75);g.lineTo(72,45);g.stroke();return icone=c.toDataURL();
}
function avisaPC(t,body,tag,ver){try{const n=new Notification(t,{body,tag,icon:iconePC(),lang:'pt-BR',requireInteraction:!!ver});n.onclick=()=>{window.focus();n.close();ver?.()};return n}catch{return null}}
/* tira o cartão e a notificação de um item */
function baixa(k){$$('#rems [data-rk]').forEach(r=>{if(r.dataset.rk===k)r.remove()});NT.get(k)?.close();NT.delete(k)}
/* o navegador só pergunta depois de um clique da pessoa; devolve o motivo quando não ligou */
async function ligaPC(){
  let p=Notification.permission;if(p==='default')p=await Notification.requestPermission();
  if(p==='granted'){S.nt=true;save();return''}
  return p==='denied'?'O navegador está bloqueando os avisos. Clique no ícone ao lado do endereço da página, libere as notificações e tente de novo.':'Falta autorizar: ligue de novo e clique em Permitir quando o navegador perguntar.';
}
function avisos(msg='',bom=false){
  return dlg('',d=>{
    const draw=(t='',ok)=>{const f=document.activeElement?.id;d.innerHTML=`<h3>Avisos</h3>${temPC?`<label class="chk"><input type="checkbox" id="av-on"${pcOn()?' checked':''}>Avisar neste computador</label><p>A agenda precisa ficar aberta no navegador, mas pode estar minimizada ou em outra aba. Para não fechar sem querer, clique com o botão direito na aba e escolha <b>Fixar</b>.</p>`:'<p>No celular, o aviso aparece só com a agenda aberta na tela.</p>'}<label class="cp">Avisar quanto tempo antes?<select class="f" id="av-m">${REM.filter(r=>r[0]!==null).map(([v,n])=>opt(v,v?n:'Na hora',v===avs())).join('')}</select></label><p>Vale para o que você criar daqui para frente. Em cada evento ou tarefa com horário dá para escolher outro tempo ou deixar sem aviso.</p><div class="err${ok?' ok':''}" id="av-t" role="status">${esc(t)}</div><div class="ft"${pcOn()?' style="justify-content:space-between"':''}>${pcOn()?'<button class="btn line" data-x="teste">Testar aviso</button>':''}<button class="btn fill" data-r="">Fechar</button></div>`;if(f&&d.contains($('#'+CSS.escape(f))))$('#'+CSS.escape(f)).focus()};
    d.addEventListener('change',async e=>{
      if(e.target.id==='av-m'){S.na=+e.target.value;save();draw('Tempo salvo.',true)}
      if(e.target.id==='av-on'){if(!e.target.checked){S.nt=false;save();for(const k of[...NT.keys()]){NT.get(k)?.close();NT.delete(k)}return draw('Avisos desligados neste computador.',true)}const m=await ligaPC();draw(m||'Avisos ligados neste computador.',!m)}
    });
    d.addEventListener('click',e=>{if(e.target.closest('[data-x=teste]')){const n=avisaPC('Agenda Rede Osana','É assim que a agenda vai avisar você.','teste-'+Date.now());draw(n?'Aviso enviado. Se não apareceu no canto da tela, confira se o “Não incomodar” do Windows está ligado.':'O navegador não conseguiu mostrar o aviso.',!!n)}});
    draw(msg,bom);
  });
}
/* convite, uma vez por pessoa em cada computador */
function convida(){
  if(!temPC||Notification.permission!=='default'||S.nt!==undefined||$('#convite'))return;
  const el=document.createElement('div');el.className='rem';el.id='convite';
  el.innerHTML='<b>Receber avisos no computador?</b><span>A agenda avisa antes dos seus compromissos e tarefas com horário, mesmo minimizada. Você escolhe quanto tempo antes.</span><div class="ft"><button class="btn">Agora não</button><button class="btn" data-v>Ligar avisos</button></div>';
  el.onclick=async e=>{const b=e.target.closest('button');if(!b)return;el.remove();if(!('v'in b.dataset)){S.nt=false;save();return snack('Quando quiser, ligue em Configurações > Avisos.')}const m=await ligaPC();avisos(m||'Avisos ligados neste computador.',!m)};
  $('#rems').append(el);
}
/* mostra uma vez só: cartão na agenda e, se a pessoa ligou, notificação do computador. Com a agenda aberta em duas abas, só a primeira manda a notificação */
const jaVi=()=>{try{return JSON.parse(localStorage.getItem(SEEN)||'[]')}catch{return[]}},marca=ks=>{seen=[...seen.slice(-250),...ks];try{localStorage.setItem(SEEN,JSON.stringify([...jaVi().slice(-250),...ks]))}catch{}};
function cartao(k,key,t,tx,ver){
  if(seen.includes(key))return;const outra=jaVi().includes(key),el=document.createElement('div');marca([key]);
  const abre=()=>{if(ED?.dr.dirty||$('dialog[open]'))return snack('Termine o que está aberto e clique em Ver no aviso.');const r=el.isConnected?rc(el):{left:innerWidth-20,right:innerWidth-20,top:92,bottom:92};baixa(k);noClick=false;closeAll();if(ED)ED.close();ver(r)};
  baixa(k);el.className='rem';el.dataset.rk=k;el.innerHTML=`<b>${esc(t)}</b><span>${esc(tx)}</span><div class="ft"><button class="btn">Dispensar</button><button class="btn" data-v>Ver</button></div>`;
  el.onclick=e=>{const b=e.target.closest('button');if(b)'v'in b.dataset?abre():baixa(k)};$('#rems').append(el);
  if(!outra&&pcOn()){const p=avisaPC(t,tx,key,abre);if(p)NT.set(k,p)}
}
const ck=c=>`c:${c.item}:${c.pessoa}`,abreN=()=>notif($('#top [data-a=notif]'));
/* o cartão some quando o assunto já foi resolvido, aqui ou em outro aparelho */
const vivo=k=>{if(k==='r')return RHI?.atestados>0;if(k==='q')return RHI?.prazos>0;if(k[0]==='i')return!!RHI?.entrevistas.some(o=>'i:'+o.id===k);if(k[0]==='p')return lateTasks().length+deHoje().length>0;if(k[0]==='o')return avisosP().some(o=>o[0]===k);if(k[0]==='n')return pedidos().length+novas().length+novasPor().length>0;if(k[0]==='c')return[...pedidos(),...novas()].some(o=>ck(o.c)===k)||novasPor().some(o=>'c:'+o.o.id===k);const y=byKey(k);return!!y&&!y.done};
function remind(){
  const n=nowA();
  for(const r of $$('#rems [data-rk]'))if(!vivo(r.dataset.rk))baixa(r.dataset.rk);
  const cs=[...pedidos().map(({c,x})=>[c,x,'p',`${gname({id:c.de})} convidou você`]),...novas().map(({c,x})=>{const eu=c.pessoa===ME.id,v=eu?c.novo_convidado:c.novo_dono;return[c,x,v,`${gname({id:eu?c.de:c.pessoa})} ${NOV[v]}`]})].map(([c,x,v,t])=>[ck(c),`${ck(c)}@${v}${c.mudou_em}`,t,`${x.title} · ${x.d1?when(x):'Sem data'}`]).concat(novasPor().map(({o,n,q,x})=>['c:'+o.id,`c:${o.id}@${n}${o._v}`,`${q} ${NOV[n]}`,`${x.title} · ${x.d1?when(x):'Sem data'}`])).concat(avisosP()).filter(o=>!seen.includes(o[1]));
  /* chegou muita coisa de uma vez: um cartão só */
  if(cs.length>3){marca(cs.slice(1).map(o=>o[1]));cartao('n',cs[0][1],`${cs.length} notificações novas`,'Convites, pedidos, respostas e atividades incluídas',abreN)}else for(const o of cs)cartao(...o.slice(0,4),o[4]||abreN);
  /* uma vez por dia, a partir das 7h */
  const a=lateTasks().length,h=deHoje().length;if(a+h&&lido&&nowM()>=420)cartao('p','p@'+today(),a+h>1?'Tarefas pendentes':'Tarefa pendente',[a?`${a} ${a>1?'atrasadas':'atrasada'}`:'',h?`${h} para hoje`:''].filter(Boolean).join(' e '),abreN);
  /* RH: sem nome no aviso, porque ele aparece na tela do computador */
  if(RHI?.nivel){
    if(RHI.atestados)cartao('r',`r@${today()}#${RHI.atestados}`,RHI.atestados>1?'Atestados para conferir':'Atestado para conferir',`RH · ${RHI.atestados} ${RHI.atestados>1?'chegaram':'chegou'} pelo celular`,()=>A.mrh('atestado'));
    if(RHI.prazos&&nowM()>=420)cartao('q','q@'+today(),'Prazos do RH',`RH · ${RHI.prazos} ${RHI.prazos>1?'chegando ou vencidos':'chegando ou vencido'}`,()=>A.mrh('prazos'));
    for(const o of RHI.entrevistas){const a=mins(o.hora),at=a-avs(),k=nowM();if(k>=at&&k<Math.max(a,at+60))cartao('i:'+o.id,`i:${o.id}@${today()}${o.hora}`,`Entrevista às ${o.hora}`,`RH · ${o.loja}`,()=>A.mrh('entrevista'))}
  }
  for(const x of inst(today(),add(today(),8),true)){
    if(x.kind==='h'||!own(x.it)||x.done||x.kind==='t'&&!x.t1)continue;
    const r=lemb(x.kind,x.it);if(r==null)continue;const at=x.a0-r,key=x.k+'@'+at;if(n<at||n>=Math.max(x.a0,at+60))continue;
    const m=x.a0-n,q=m<60?m+' min':durT(Math.round(m/30)*30),t=x.kind==='t',tx=x.allDay?when(x):m>0?`${t?'Tarefa':'Começa'} em ${q}, às ${x.t1}`:m?`${t?'Tarefa das':'Começou às'} ${x.t1}`:`${t?'Tarefa para agora':'Começa agora'}, às ${x.t1}`;
    cartao(x.k,key,ttl(x),tx+(x.it.loc?' · '+x.it.loc:''),r=>openDetail(x.k,r));
  }
}
let day=today();
setInterval(()=>{const T=today();if(T!==day){if(S.date===day)S.date=miniM=T;day=T;refresh()}const n=$('.now');if(n)n.style.top=nowM()/14.4+'%';if(ME.id)remind();if(RHI&&!document.hidden&&Date.now()-rhL>60000||RHI?.nivel&&Date.now()-rhL>300000)loadRH(true).catch(()=>{})},20000);

/* ---------- entrada ---------- */
const CFG=window.AGENDA_CONFIG||{};
/* "continuar conectado" desligado guarda a sessão só até fechar o navegador */
let manter=true;try{manter=!Object.keys(sessionStorage).some(k=>k.startsWith('sb-'))}catch{}
const guarda={getItem:k=>sessionStorage.getItem(k)??localStorage.getItem(k),setItem(k,v){const[a,b]=manter?[localStorage,sessionStorage]:[sessionStorage,localStorage];a.setItem(k,v);b.removeItem(k)},removeItem(k){sessionStorage.removeItem(k);localStorage.removeItem(k)}};
function tela(n,h,p,bt){document.body.dataset.tela=n;$('#logop').textContent=new Date().getDate();$('#entrar').hidden=n!=='login';$('#aviso').hidden=n!=='aviso';if(n==='aviso'){$('#aviso h2').textContent=h;$('#aviso p').textContent=p;$('#sair').hidden=!bt}if(n==='login')$('#usuario').focus()}
async function abrir(uid){
  tela('espera');let eu;
  try{eu=await loadPes(uid)}catch(e){return tela('aviso','Não foi possível abrir a agenda',erro(e,'Confira a internet e tente de novo.'),1)}
  if(!eu)return tela('aviso','Conta sem agenda','O script banco.sql ainda não foi executado no Supabase, ou esta conta foi removida.',1);
  if(!eu.ativo)return tela('aviso','Acesso ainda não liberado','Sua conta existe, mas o responsável pela agenda precisa liberar o acesso. Depois disso, toque em Tentar de novo.',1);
  prefs();miniM=S.date;$('#conta').textContent=eu.nome.charAt(0);$('#conta').style.cssText=cv(hex(eu.cor,'#00a9e0'));tela('app');render();
  const le=()=>loadAll().catch(e=>bar(erro(e,'Sem conexão com a agenda. O que está na tela pode estar desatualizado.'))),leF=()=>{loadForn().catch(()=>{});loadPed().catch(()=>{});loadConv().catch(()=>{});loadRH(true).catch(()=>{})};
  leF();await le();setTimeout(()=>{convida();remind()},1500);
  /* ao vivo; a cada reconexão lê tudo de novo para não perder nada que mudou no intervalo */
  sb.channel('agenda').on('postgres_changes',{event:'*',schema:'public',table:'itens'},p=>p.eventType==='DELETE'?tira(p.old.id):aplica(p.new)).on('postgres_changes',{event:'*',schema:'public',table:'perfis'},()=>{const v=()=>PES.filter(p=>liga(p.id)).map(p=>p.id).join(),a=v();loadPes(ME.id).then(()=>v()===a?refresh():le(),()=>{})}).on('postgres_changes',{event:'*',schema:'public',table:'vinculos'},()=>loadPes(ME.id).then(le,()=>{})).on('postgres_changes',{event:'*',schema:'public',table:'fornecedores'},fornMudou).on('postgres_changes',{event:'*',schema:'public',table:'contatos'},fornMudou).on('postgres_changes',{event:'*',schema:'public',table:'convites'},convMudou).on('postgres_changes',{event:'*',schema:'public',table:'fornecedor_regras'},pedMudou).on('postgres_changes',{event:'*',schema:'public',table:'pedido_log'},chegouPed).subscribe(s=>{if(s==='SUBSCRIBED'){le();leF()}});
  addEventListener('online',()=>{le();leF()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lido>60000){le();leF()}});
}
$('#entrar').addEventListener('submit',async e=>{
  e.preventDefault();const b=$('#ok'),er=$('#login-err');let u=nrm($('#usuario').value).trim();er.textContent='';
  if(!u||!$('#senha').value){er.textContent='Preencha o usuário e a senha.';return}
  if(!u.includes('@')){if(!CFG.dominio){er.textContent='Digite o e-mail completo.';return}u+='@'+CFG.dominio}
  b.disabled=true;manter=$('#manter').checked;
  try{const{data,error}=await sb.auth.signInWithPassword({email:u,password:$('#senha').value});if(error)er.textContent=erro(error,'Não foi possível entrar. Confira a internet e tente de novo.');else{$('#senha').value='';await abrir(data.user.id)}}
  catch(x){er.textContent=erro(x,'Não foi possível entrar. Confira a internet e tente de novo.')}
  b.disabled=false;
});
$('#denovo').onclick=()=>location.reload();$('#sair').onclick=sair;
(async()=>{
  if(!/^https:\/\//.test(CFG.url||'')||!CFG.chave||/COLE/.test(CFG.url+CFG.chave))return tela('aviso','Falta configurar','Preencha o endereço e a chave pública do Supabase no arquivo config.js.');
  if(/^sb_secret_/.test(CFG.chave))return tela('aviso','Chave errada','O config.js está com a chave secreta. Troque pela chave pública (sb_publishable_) e gere uma nova chave secreta no Supabase.');
  if(!window.supabase)return tela('aviso','Não foi possível carregar','A biblioteca do Supabase não carregou. Confira a internet ou o bloqueio de sites da rede.');
  sb=supabase.createClient(CFG.url,CFG.chave,{auth:{storage:guarda,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  /* duas contas abertas no mesmo navegador: o login de uma aba é avisado às outras. Cada aba retoma a própria credencial; se ela foi trocada, recarrega já na conta certa */
  sb.auth.onAuthStateChange((ev,s)=>{
    if(!ME.id)return;if(ev==='SIGNED_OUT')return location.reload();if(!s||s.user.id===ME.id)return;
    setTimeout(async()=>{const m=(await sb.auth.getSession().catch(()=>null))?.data?.session;m?.user.id===ME.id?sb.realtime.setAuth(m.access_token):location.reload()},0);
  });
  const{data}=await sb.auth.getSession().catch(()=>({data:{}}));data?.session?abrir(data.session.user.id):tela('login');
})();
}
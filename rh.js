/* Agenda Rede Osana — área do RH: entrevistas, férias, rescisões, experiência e atestados.
   Quem garante o acesso, o histórico e o prazo de guarda é o banco (banco-rh.sql), não esta tela.
   Os dados só ficam na memória enquanto a área está aberta: ao sair, ou depois de 10 minutos parada, são apagados daqui. */
{
'use strict';
/* ---------- QR code (modo byte, correção média, até a versão 14) ---------- */
const ECC=[0,10,16,26,18,24,16,18,22,22,26,30,22,22,24],BLO=[0,1,1,1,2,2,4,4,4,5,5,5,8,9,9];
function qrMatriz(txt){
  const by=[...new TextEncoder().encode(txt)],raw=v=>{let r=(16*v+128)*v+64;if(v>1){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>6)r-=36}return r},cap=v=>(raw(v)>>3)-ECC[v]*BLO[v],cb=v=>v<10?8:16;
  let v=1;while(v<15&&4+cb(v)+by.length*8>cap(v)*8)v++;if(v>14)throw new Error('texto grande demais');
  const bits=[],put=(n,k)=>{for(let i=k-1;i>=0;i--)bits.push(n>>>i&1)};put(4,4);put(by.length,cb(v));for(const b of by)put(b,8);
  const C=cap(v)*8;put(0,Math.min(4,C-bits.length));while(bits.length%8)bits.push(0);for(let p=0xEC;bits.length<C;p^=0xEC^0x11)put(p,8);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
  /* correção de erros: Reed-Solomon em GF(256) */
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=z<<1^(z>>>7)*0x11D;z^=(y>>>i&1)*x}return z},el=ECC[v],nb=BLO[v],tot=raw(v)>>3,curtos=nb-tot%nb,len=Math.floor(tot/nb);
  const g=Array(el).fill(0);g[el-1]=1;for(let i=0,r=1;i<el;i++,r=mul(r,2))for(let j=0;j<el;j++){g[j]=mul(g[j],r);if(j+1<el)g[j]^=g[j+1]}
  const bl=[];for(let i=0,k=0;i<nb;i++){const d=data.slice(k,k+=len-el+(i<curtos?0:1)),e=Array(el).fill(0);for(const b of d){const f=b^e.shift();e.push(0);g.forEach((c,j)=>{e[j]^=mul(c,f)})}bl.push([d,e])}
  const cw=[];for(let i=0;i<=len-el;i++)for(const[d]of bl)if(i<d.length)cw.push(d[i]);for(let i=0;i<el;i++)for(const[,e]of bl)cw.push(e[i]);
  const N=17+4*v,m=Array.from({length:N},()=>Array(N).fill(0)),fx=Array.from({length:N},()=>Array(N).fill(0)),set=(x,y,b)=>{m[y][x]=b?1:0;fx[y][x]=1};
  for(let i=0;i<N;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  for(const[cx,cy]of[[3,3],[N-4,3],[3,N-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<N&&y>=0&&y<N)set(x,y,d!==2&&d!==4)}
  if(v>1){const n=Math.floor(v/7)+2,st=Math.ceil((v*4+4)/(n*2-2))*2,ps=[6];for(let p=N-7;ps.length<n;p-=st)ps.splice(1,0,p);
    ps.forEach((a,i)=>ps.forEach((b,j)=>{if(i===0&&j===0||i===0&&j===n-1||i===n-1&&j===0)return;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(a+dx,b+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}))}
  const fmt=k=>{let r=k;for(let i=0;i<10;i++)r=r<<1^(r>>>9)*0x537;const b=(k<<10|r)^0x5412,B=i=>b>>>i&1;for(let i=0;i<=5;i++)set(8,i,B(i));set(8,7,B(6));set(8,8,B(7));set(7,8,B(8));for(let i=9;i<15;i++)set(14-i,8,B(i));for(let i=0;i<8;i++)set(N-1-i,8,B(i));for(let i=8;i<15;i++)set(8,N-15+i,B(i));set(8,N-8,1)};fmt(0);
  if(v>6){let r=v;for(let i=0;i<12;i++)r=r<<1^(r>>>11)*0x1F25;const b=v<<12|r;for(let i=0;i<18;i++){const a=N-11+i%3,c=Math.floor(i/3);set(a,c,b>>>i&1);set(c,a,b>>>i&1)}}
  let i=0;for(let r=N-1;r>=1;r-=2){if(r===6)r=5;for(let k=0;k<N;k++)for(let j=0;j<2;j++){const x=r-j,y=(r+1&2)===0?N-1-k:k;if(!fx[y][x]&&i<cw.length*8){m[y][x]=cw[i>>3]>>>7-(i&7)&1;i++}}}
  const MK=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
  const ap=k=>{for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!fx[y][x]&&MK[k](x,y)===0)m[y][x]^=1};
  const pena=()=>{let p=0,esc=0;const L=f=>{for(let a=0;a<N;a++){let c=-1,n=0,s='';for(let b=0;b<N;b++){const t=f(a,b);s+=t;if(t===c){if(++n===5)p+=3;else if(n>5)p++}else{c=t;n=1}}for(const q of['10111010000','00001011101'])for(let z=s.indexOf(q);z>=0;z=s.indexOf(q,z+1))p+=40}};L((a,b)=>m[a][b]);L((a,b)=>m[b][a]);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){esc+=m[y][x];if(x<N-1&&y<N-1&&m[y][x]===m[y][x+1]&&m[y][x]===m[y+1][x]&&m[y][x]===m[y+1][x+1])p+=3}return p+Math.floor(Math.abs(esc*20-N*N*10)/(N*N))*10};
  let mk=0,mp=1e9;for(let k=0;k<8;k++){ap(k);fmt(k);const p=pena();if(p<mp){mp=p;mk=k}ap(k)}ap(mk);fmt(mk);return m;
}
const qr=(txt,nome)=>{const m=qrMatriz(txt),N=m.length+8;let d='';m.forEach((l,y)=>l.forEach((b,x)=>{if(b)d+=`M${x+4} ${y+4}h1v1h-1z`}));return`<svg class="qr" viewBox="0 0 ${N} ${N}" role="img" aria-label="${nome}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${N}v${N}H0z"/><path fill="#000" d="${d}"/></svg>`};

window.telaRH=h=>{
const{$,$$,esc,ic,opt,dlg,menu,snack,erro,certeza,nrm,today,add,diff,fW,soFone,foneOk,fmtF,mascara,wa,LOJAS}=h,sb=()=>h.sb();
const TP={entrevista:['Entrevista','Entrevistas','person_search'],ferias:['Férias','Férias','beach_access'],rescisao:['Rescisão','Rescisões','logout'],experiencia:['Experiência','Experiência','hourglass_top'],atestado:['Atestado','Atestados','medical_information']};
const RES={aberto:'Marcada',compareceu:'Compareceu',faltou:'Faltou',aprovado:'Aprovado',reprovado:'Reprovado'},EXP={aberto:'Em andamento',efetivado:'Efetivado',encerrado:'Encerrado'};
const QP={aviso:'Aviso',pagamento:'Pagamento',exame:'Exame',parte1:'1ª parte',parte2:'Término'};
const COLS='id,tipo,nome,loja,inicio,hora,dias,dias2,vaga,fone,quem,exame,estado,feitos,pelo_link,foto,criado_em';
let L=[],SG=false,AF=null,CF=null,TIPOS=[],gere=false,aberto=false,passo='',fator=null,novo=null,msg='',vista='prazos',busca='',loja='',ult=Date.now(),vez=0;
const br=s=>`${s.slice(8)}/${s.slice(5,7)}${s.slice(0,4)===today().slice(0,4)?'':'/'+s.slice(0,4)}`,brA=s=>`${s.slice(8)}/${s.slice(5,7)}/${s.slice(0,4)}`,pl=(n,a,b)=>`${n} ${n===1?a:b}`,dd=n=>pl(n,'dia','dias'),reg=id=>L.find(r=>r.id===id);
const volta=r=>add(r.inicio,r.dias);

/* ---------- prazos: a mesma conta do banco (privado.rh_resumo) ---------- */
function prazos(r,c=CF){
  const o=[],p=(q,dia,t,antes)=>o.push({r,q,dia,t,antes,ok:(r.feitos||[]).includes(q)});
  if(r.tipo==='ferias'){p('aviso',add(r.inicio,-c.ferias_aviso),'Entregar o aviso de férias',c.lembrar);p('pagamento',add(r.inicio,-c.ferias_pag),'Pagar as férias',c.lembrar)}
  if(r.tipo==='rescisao'){p('exame',r.exame||add(r.inicio,c.exame_dias),r.exame?'Exame demissional marcado':'Fazer o exame demissional',c.lembrar);p('pagamento',add(r.inicio,c.rescisao_pag),'Pagar a rescisão',c.lembrar)}
  if(r.tipo==='experiencia'&&r.estado==='aberto'){p('parte1',add(r.inicio,r.dias-1),r.dias2?'Vence a 1ª parte da experiência':'Termina a experiência',c.exp_aviso);if(r.dias2)p('parte2',add(r.inicio,r.dias+r.dias2-1),'Termina a experiência',c.exp_aviso)}
  return o;
}
const pend=r=>prazos(r).filter(p=>!p.ok);
/* mesma loja, no mesmo período */
const junto=r=>L.filter(o=>o.tipo==='ferias'&&o.id!==r.id&&o.loja===r.loja&&o.inicio<volta(r)&&volta(o)>r.inicio);
const ativo=r=>r.tipo==='entrevista'?r.estado==='aberto'||r.inicio>=today():r.tipo==='rescisao'?pend(r).length>0||r.inicio>=today():r.tipo==='experiencia'?r.estado==='aberto':r.estado==='enviado'||volta(r)>today()||pend(r).length>0;

/* ---------- entrada: código do celular ---------- */
const errC=e=>/mfa_verification_failed|invalid.*code/i.test((e?.code||'')+' '+(e?.message||''))?'Código errado ou vencido. Digite o que aparece agora no celular.':/mfa_challenge_expired/.test(e?.code||'')?'O tempo acabou. Digite o código que aparece agora.':erro(e,'Não foi possível conferir o código. Confira a internet e tente de novo.');
async function chega(){
  const n=++vez;passo='espera';msg='';draw();
  if(h.info()?.codigo)return carrega();
  const{data,error}=await sb().auth.mfa.listFactors().catch(e=>({error:e}));if(n!==vez)return;
  if(error){passo='falha';msg=erro(error,'Não foi possível abrir a área do RH. Confira a internet e tente de novo.');return draw()}
  fator=data.totp[0]?.id||null;passo=fator?'codigo':'novo';draw();
}
async function prepara(){
  const n=++vez;passo='espera';draw();
  const{data:l}=await sb().auth.mfa.listFactors().catch(()=>({}));for(const f of l?.all||[])if(f.status!=='verified')await sb().auth.mfa.unenroll({factorId:f.id}).catch(()=>{});
  const{data,error}=await sb().auth.mfa.enroll({factorType:'totp',friendlyName:'Agenda '+new Date().toISOString().slice(0,19),issuer:'Agenda Rede Osana'}).catch(e=>({error:e}));if(n!==vez)return;
  if(error){passo='novo';msg=erro(error,'Não foi possível preparar o código. Tente de novo.');return draw()}
  fator=data.id;novo={uri:data.totp.uri,seg:data.totp.secret};passo='qr';draw();
}
async function confere(){
  const i=$('#rh-c'),c=(i?.value||'').replace(/\D/g,''),b=$('#main [data-rh=confere]');if(b?.disabled)return;if(c.length!==6){msg='O código tem 6 números.';return diz()}
  b.disabled=true;const n=vez,{error}=await sb().auth.mfa.challengeAndVerify({factorId:fator,code:c}).catch(e=>({error:e}));if(n!==vez)return;
  if(error){b.disabled=false;msg=errC(error);i.value='';i.focus();return diz()}
  novo=null;await h.resumo();if(n===vez)carrega();
}
const diz=()=>{const e=$('#rh-e');if(e)e.textContent=msg};
async function carrega(){
  const n=vez;passo='espera';if(!aberto)draw();
  const{data,error}=await sb().rpc('rh_abrir').then(r=>r,e=>({error:e}));if(n!==vez)return;
  if(error||!data){if(/c[oó]digo do celular/.test(error?.message||'')&&h.info()){h.info().codigo=false;return chega()}passo='falha';msg=erro(error,'Não foi possível abrir a área do RH. Confira a internet e tente de novo.');return draw()}
  try{await le(n)}catch(e){if(n!==vez)return;passo='falha';msg=erro(e,'Não foi possível ler os registros. Confira a internet e tente de novo.');return draw()}
  if(n!==vez)return;CF=data.config;TIPOS=data.tipos;AF=data.afastados;SG=!!data.sem_gestor;gere=data.gere;aberto=true;passo='';ult=Date.now();if(vista!=='prazos'&&!TIPOS.includes(vista)&&vista!=='atestado')vista='prazos';draw();
  if(data.soltas?.length)sb().storage.from('atestados').remove(data.soltas).catch(()=>{});
}
async function le(n=vez){const l=await h.tudo('rh_registros',COLS,'id');if(n===vez)L=l}
/* depois de gravar: lê de novo o que mudou e atualiza o número do sino */
async function relê(){await Promise.all([le(),h.resumo()]).catch(()=>{});draw()}
function fecha(){if(!aberto&&!passo)return;vez++;L=[];AF=CF=null;TIPOS=[];aberto=false;passo='';novo=null;msg='';busca='';loja=''}
for(const e of['pointerdown','keydown','wheel'])addEventListener(e,()=>{ult=Date.now()},{passive:true,capture:true});
setInterval(()=>{if(aberto&&Date.now()-ult>6e5){h.sair();snack('A área do RH fechou sozinha depois de 10 minutos parada.')}},15000);

const porta=()=>`<div class="rhp">${ic('badge')}<h2>Área do RH</h2>${passo==='espera'?'<p role="status">Abrindo…</p>'
  :passo==='falha'?`<p role="alert">${esc(msg)}</p><button class="btn fill" data-rh="denovo">Tentar de novo</button>`
  :passo==='novo'?`<p>Estes dados são protegidos. Além da senha, a entrada pede um código que aparece só no seu celular.</p><ol><li>Instale no celular o <b>Google Authenticator</b> ou o <b>Microsoft Authenticator</b>.</li><li>Clique em <b>Começar</b> e aponte o aplicativo para o QR code.</li></ol><div class="err" id="rh-e" role="alert">${esc(msg)}</div><button class="btn fill" data-rh="prepara">Começar</button>`
  :`${passo==='qr'?`<p>No aplicativo do celular, toque em <b>+</b> e leia este QR code.</p>${qr(novo.uri,'QR code para o aplicativo autenticador')}<p class="chv">Não dá para ler? Digite esta chave no aplicativo:<b>${esc(novo.seg.replace(/(.{4})/g,'$1 ').trim())}</b></p>`:'<p>Digite o código de 6 números que aparece agora no aplicativo autenticador do seu celular.</p>'}<input class="f" id="rh-c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000000" aria-label="Código de 6 números"><div class="err" id="rh-e" role="alert">${esc(msg)}</div><button class="btn fill" data-rh="confere">Entrar</button><p class="dica">O código vale por 12 horas neste computador. Se a agenda estiver aberta em outro aparelho, ela pode pedir a senha de novo lá.${passo==='codigo'?' Trocou de celular? Peça para um master zerar o seu código.':''}</p>`}</div>`;

/* ---------- desenho ---------- */
const dia=(d,x='')=>`<time datetime="${d}">${br(d)}<small>${x||fW(d).replace('-feira','')}</small></time>`,mais=r=>`<button class="ib" data-rh="menu" data-id="${r.id}" aria-label="Opções de ${esc(r.nome)}" title="Opções">${ic('more_vert')}</button>`;
const nomeB=(r,b,s)=>`<button class="rt" data-rh="edita" data-id="${r.id}"><b>${b}</b><small>${s}</small></button>`;
const marca=p=>`<button class="rk${p.ok?' ok':p.dia<today()?' late':''}" data-rh="feito" data-id="${p.r.id}" data-q="${p.q}" aria-pressed="${p.ok}" title="${p.ok?'Marcar como não feito':'Marcar como feito'}">${ic(p.ok?'check_circle':'radio_button_unchecked')}${p.q==='parte1'&&!p.r.dias2?'Término':QP[p.q]} ${p.q==='parte1'||p.q==='parte2'?'em':'até'} ${br(p.dia)}</button>`;
const situa=(r,o)=>`<select class="f" data-rs="${r.id}" aria-label="Situação de ${esc(r.nome)}">${Object.entries(o).map(([k,t])=>opt(k,t,k===r.estado)).join('')}</select>`;
const bFoto=r=>r.foto?`<button class="btn line" data-rh="foto" data-id="${r.id}">Ver foto</button>`:'';
function linha(r){
  const t=r.tipo,lj=esc(r.loja);
  if(t==='entrevista')return`<div class="rl">${dia(r.inicio)}${nomeB(r,esc(r.nome),[`Às ${r.hora}`,r.vaga&&'vaga de '+esc(r.vaga),lj,r.quem&&'com '+esc(r.quem)].filter(Boolean).join(' · '))}<div class="rc">${r.fone?wa(r.fone):''}${situa(r,RES)}</div>${mais(r)}</div>`;
  if(t==='experiencia')return`<div class="rl">${dia(r.inicio,'início')}${nomeB(r,esc(r.nome),`${lj} · ${r.dias}${r.dias2?' + '+r.dias2:''} dias`)}<div class="rc">${prazos(r).map(marca).join('')}${situa(r,EXP)}</div>${mais(r)}</div>`;
  if(t==='rescisao')return`<div class="rl">${dia(r.inicio,'último dia')}${nomeB(r,esc(r.nome),lj)}<div class="rc">${prazos(r).map(marca).join('')}</div>${mais(r)}</div>`;
  if(t==='ferias'){const j=junto(r);return`<div class="rl">${dia(r.inicio,'início')}${nomeB(r,esc(r.nome),`${lj} · ${dd(r.dias)}, volta em ${br(volta(r))}${j.length?`<span class="jt">Mesma loja no período: ${j.map(o=>`${esc(o.nome)} (${br(o.inicio)} a ${br(add(volta(o),-1))})`).join(', ')}</span>`:''}`)}<div class="rc">${prazos(r).map(marca).join('')}</div>${mais(r)}</div>`}
  return`<div class="rl${r.estado==='enviado'?' nv1':''}">${dia(r.inicio,'início')}${nomeB(r,esc(r.nome),`${lj} · ${dd(r.dias)}, volta em ${br(volta(r))}${r.pelo_link?' · enviado pelo celular':''}`)}<div class="rc">${bFoto(r)}${r.estado==='enviado'?`<button class="btn fill" data-rh="ok" data-id="${r.id}">Conferido</button>`:''}</div>${mais(r)}</div>`;
}
const casa=r=>(!loja||r.loja===loja)&&nrm([r.nome,r.loja,r.vaga,r.quem].join(' ')).includes(nrm(busca.trim()));
const sec=(t,l,c='')=>l.length?`<h3 class="rs${c}">${t} <small>${l.length}</small></h3>${l.join('')}`:'';
function vPrazos(){
  const T=today(),fim=add(T,60),o=[],poe=(d,r,t,s,ac='',k='')=>{if(d<=fim)o.push({d,k:d+(r.hora||''),h:`<div class="rl${d<T?' at':''}">${dia(d)}<i class="ms" aria-hidden="true">${TP[r.tipo][2]}</i>${nomeB(r,t,s)}<div class="rc">${ac}</div>${mais(r)}</div>`,c:k})};
  for(const r of L.filter(casa)){
    const q=`${esc(r.nome)} · ${esc(r.loja)}`;
    if(r.tipo==='atestado'&&r.estado==='enviado')poe(r.inicio,r,'Conferir o atestado',`${q} · ${dd(r.dias)}`,`${bFoto(r)}<button class="btn fill" data-rh="ok" data-id="${r.id}">Conferido</button>`,'c');
    else if((r.tipo==='atestado'||r.tipo==='ferias')&&r.inicio<=T&&volta(r)>=T)poe(volta(r),r,r.tipo==='ferias'?'Volta das férias':'Volta do atestado',q);
    if(r.tipo==='entrevista'&&r.estado==='aberto')poe(r.inicio,r,r.inicio<T?'Informar o resultado da entrevista':`Entrevista às ${r.hora}`,q+(r.vaga?' · '+esc(r.vaga):''),r.inicio<=T?situa(r,RES):r.fone?wa(r.fone):'');
    for(const p of pend(r))poe(p.dia,r,p.t,q,`<button class="btn line" data-rh="feito" data-id="${r.id}" data-q="${p.q}">Feito</button>`);
  }
  o.sort((a,b)=>a.k.localeCompare(b.k));const g=f=>o.filter(f).map(x=>x.h),n=x=>!x.c;
  return sec('Para conferir',g(x=>x.c))+sec('Atrasados',g(x=>n(x)&&x.d<T),' at')+sec('Hoje',g(x=>n(x)&&x.d===T))+sec('Próximos 7 dias',g(x=>n(x)&&x.d>T&&x.d<=add(T,7)))+sec('Até 60 dias',g(x=>n(x)&&x.d>add(T,7)))||'';
}
/* o master sem acesso aos atestados vê só loja e dias */
const vAfast=()=>{const l=AF.filter(r=>!loja||r.loja===loja),T=today(),f=r=>`<div class="rl s">${dia(r.inicio,'início')}<div class="rt"><b>${esc(r.loja)}</b><small>${dd(r.dias)}, volta em ${br(volta(r))}</small></div></div>`;const doRH=/^rh$/i.test((h.eu().setor||'').trim()),n=l.filter(r=>!r.conferir);
  return`<p class="rn">Atestado é dado de saúde. O nome e a foto aparecem só para o RH liberado; aqui ficam a loja e os dias.</p>${doRH?'<p class="rn"><b>O seu acesso aos atestados ainda não foi liberado.</b> Peça a outro master para abrir a engrenagem desta aba, <b>Quem entra no RH</b>, e escolher <b>Gestor</b> no seu nome.</p>':SG?'<p class="rn"><b>O RH ainda não tem gestor.</b> Abra a engrenagem desta aba, <b>Quem entra no RH</b>, e escolha <b>Gestor</b> para quem confere os atestados.</p>':''}`+sec('Esperando o RH conferir',l.filter(r=>r.conferir).map(f))+sec('Afastados agora',n.filter(r=>volta(r)>T).map(f))+sec('Últimos 6 meses',n.filter(r=>volta(r)<=T).map(f))};
function lista(){
  if(vista==='prazos')return vPrazos()||`<p class="fv">${busca||loja?'Nada encontrado com este filtro.':L.length?'Nenhum prazo nos próximos 60 dias.':'Nenhum registro ainda. Clique em Novo registro para começar.'}</p>`;
  if(vista==='atestado'&&!TIPOS.includes('atestado'))return AF?vAfast():'';
  const l=L.filter(r=>r.tipo===vista&&casa(r)),a=l.filter(ativo).sort((x,y)=>(x.inicio+(x.hora||'')).localeCompare(y.inicio+(y.hora||''))),b=l.filter(r=>!ativo(r)).sort((x,y)=>y.inicio.localeCompare(x.inicio)),n=a.filter(r=>r.estado==='enviado'),s=a.filter(r=>r.estado!=='enviado');
  return(sec('Para conferir',n.map(linha))+(s.length?(n.length?sec('Conferidos',s.map(linha)):s.map(linha).join('')):'')+(b.length?`<details${$('.rhl details')?.open?' open':''}><summary>Anteriores (${b.length})</summary>${b.slice(0,300).map(linha).join('')}</details>`:''))||`<p class="fv">${busca||loja?'Nada encontrado com este filtro.':'Nenhum registro aqui ainda.'}</p>`;
}
function draw(){
  /* passaram as 12 horas do código: fecha e pede de novo */
  if(aberto&&h.info()&&!h.info().codigo){const v=vista;fecha();vista=v;msg='';if(h.naTela())return void chega()}
  if(!h.naTela())return;const R=$('#main .rh');if(!R)return;
  if(!aberto){const k=passo+msg;if(R.dataset.k!==k){R.dataset.k=k;R.innerHTML=porta();$('#rh-c')?.focus()}return}
  if(!$('.rht',R)){R.dataset.k='';R.innerHTML=`<div class="rht"><div class="fpc" id="rh-v" role="group" aria-label="O que mostrar"></div><input class="f" id="rh-q" type="search" autocomplete="off" placeholder="Procurar pelo nome" aria-label="Procurar pelo nome"><select class="f" id="rh-l" aria-label="Filtrar pela loja">${opt('','Todas as lojas',!loja)}${LOJAS.map(l=>opt(l,l,l===loja)).join('')}</select><button class="btn fill" data-rh="novo" aria-haspopup="menu">${ic('add')}Novo registro</button>${gere||TIPOS.includes('atestado')?`<button class="ib" data-rh="ajustes" aria-label="Opções do RH" title="Opções do RH" aria-haspopup="menu">${ic('settings')}</button>`:''}</div><div class="rhl"></div>`}
  const n=t=>L.filter(r=>r.tipo===t&&ativo(r)).length,vs=Object.keys(TP).filter(t=>TIPOS.includes(t)||t==='atestado'&&AF);
  $('#rh-v').innerHTML=[['prazos','Prazos',L.reduce((s,r)=>s+pend(r).filter(p=>add(p.dia,-p.antes)<=today()).length,0)],...vs.map(t=>[t,TP[t][1],TIPOS.includes(t)?n(t):AF.filter(r=>r.conferir||volta(r)>today()).length])].map(([k,t,m])=>`<button data-rh="ver" data-v="${k}" aria-pressed="${vista===k}">${t} <small>${m}</small></button>`).join('');
  const V=$('.rhl',R),y=V.scrollTop;V.innerHTML=lista();V.scrollTop=y;
}

/* ---------- gravação ---------- */
const semGravar=e=>e?.code==='42501'&&!/^RH: /.test(e.message)?(h.resumo(),'O código do celular venceu ou o seu acesso mudou. Feche e entre de novo na área do RH.'):erro(e,'Não foi possível salvar. Confira a conexão e tente de novo.');
async function muda(r,o,ok,volt){
  const{data,error}=await sb().from('rh_registros').update(o).eq('id',r.id).select('id');await relê();
  if(error||!data?.length)return snack(!aberto?'O código do celular venceu. Digite de novo para continuar.':error?semGravar(error):'Este registro não existe mais.');
  snack(ok,volt?'Desfazer':'',()=>muda(r,volt,'Ação desfeita'));
}
function feito(r,q){const on=r.feitos.includes(q),f=on?r.feitos.filter(x=>x!==q):[...r.feitos,q];return muda(r,{feitos:f},on?'Prazo reaberto':'Prazo marcado como feito',{feitos:r.feitos})}
async function apaga(r){
  if(!await certeza(`Excluir ${esc(r.nome)}?`,`O registro${r.foto?' e a foto somem':' some'} de vez, para todos. No histórico fica só que foi excluído, sem o nome.`,'Excluir'))return false;
  const{data,error}=await sb().from('rh_registros').delete().eq('id',r.id).select('id');
  if(!error&&r.foto)await sb().storage.from('atestados').remove([r.id+'.jpg']).catch(()=>{});
  await relê();snack(error||!data.length?erro(error,'Não foi possível excluir. Tente de novo.'):'Registro excluído');return true;
}
/* diminui a foto e tira dela a localização e os dados do aparelho */
async function reduz(f){
  const b=await createImageBitmap(f,{imageOrientation:'from-image'});let lado=1800,q=.82;
  for(;;){const k=Math.min(1,lado/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);const o=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(o.size<1.4e6||lado<900)return o;lado*=.8;q-=.05}
}
async function mandaFoto(id,f){
  const b=await reduz(f),a=await sb().rpc('rh_foto_nova',{registro:id});if(a.error)throw a.error;
  const u=await sb().storage.from('atestados').upload(id+'.jpg',b,{contentType:'image/jpeg'});if(u.error)throw u.error;
  const c=await sb().rpc('atestado_fechar',{registro:id});if(c.error||c.data!==true)throw c.error||new Error('foto');
}
async function verFoto(r){
  const a=await sb().rpc('rh_abrir_foto',{registro:r.id});if(a.error)return snack(erro(a.error,'Não foi possível abrir a foto. Tente de novo.'));
  const{data,error}=await sb().storage.from('atestados').download(r.id+'.jpg');if(error||!data)return snack('Não foi possível abrir a foto. Tente de novo.');
  const u=await new Promise(ok=>{const l=new FileReader;l.onload=()=>ok(l.result);l.readAsDataURL(data)});
  return dlg(`<h3>Atestado de ${esc(r.nome)}</h3><p>${esc(r.loja)} · ${dd(r.dias)}, de ${brA(r.inicio)} a ${brA(add(volta(r),-1))}</p><div class="ftg"><img src="${u}" alt="Foto do atestado"></div><p class="dica">Ficou anotado no histórico que você abriu esta foto.</p><div class="ft"><button class="btn${r.estado==='enviado'?'':' fill'}" data-r="">Fechar</button>${r.estado==='enviado'?'<button class="btn" data-r="corrige">Corrigir</button><button class="btn fill" data-r="ok">Conferido</button>':''}</div>`,d=>{d.className='largo';$('img',d).onclick=e=>e.target.parentElement.classList.toggle('zm')}).then(v=>v==='ok'?conferido(r):v==='corrige'?forma(r.tipo,r):0);
}
const conferido=r=>muda(r,{estado:'aberto'},'Atestado conferido');

/* ---------- formulário ---------- */
const campo=(t,c)=>`<label class="cp">${t}${c}</label>`,txt=(k,v,x='')=>`<input class="f" data-k="${k}" autocomplete="off" value="${esc(v??'')}" ${x}>`;
function calc(o){
  if(!o.inicio||o.tipo==='entrevista')return'';const l=[];
  if(o.tipo==='atestado'){if(o.dias)l.push(['Volta ao trabalho',volta(o)])}
  else{if((o.tipo==='ferias'||o.tipo==='experiencia')&&!o.dias)return'';for(const p of prazos({...o,feitos:[],estado:'aberto'}))l.push([p.t.replace(' marcado',''),p.dia]);if(o.tipo==='ferias')l.push(['Volta ao trabalho',volta(o)])}
  const fds=l.some(([,d])=>[0,6].includes(new Date(d+'T12:00').getDay())),j=o.tipo==='ferias'&&o.loja?junto(o):[];
  return l.length?`<b>A agenda calcula</b><ul>${l.map(([t,d])=>`<li><span>${t}</span><span>${fW(d).slice(0,3)}, ${brA(d)}</span></li>`).join('')}</ul>${fds?'<small>Há data em fim de semana: veja se é preciso antecipar.</small>':''}${j.length?`<small class="jt">Mesma loja no período: ${j.map(r=>`${esc(r.nome)} (${br(r.inicio)} a ${br(add(volta(r),-1))})`).join(', ')}</small>`:''}`:'';
}
async function forma(t,r){
  const v=r||{tipo:t,loja,inicio:'',hora:'09:00',dias:t==='ferias'?30:t==='experiencia'?CF.exp1:'',dias2:t==='experiencia'?CF.exp2||'':''},e=t==='entrevista',nomes=e?[]:[...new Set(L.filter(o=>o.tipo!=='entrevista').map(o=>o.nome))].sort();
  const c=[campo(e?'Candidato':'Funcionário',txt('nome',v.nome,'maxlength="80" list="rh-n"')+`<datalist id="rh-n">${nomes.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`),campo('Loja',`<select class="f" data-k="loja">${opt('','Escolha a loja',!v.loja)}${LOJAS.map(l=>opt(l,l,l===v.loja)).join('')}</select>`)];
  const dt=(k,n,o='')=>campo(n,txt(k,v[k],`type="date" min="2000-01-01" max="2099-12-31" ${o}`)),nu=(k,n,a,b)=>campo(n,txt(k,v[k],`type="number" inputmode="numeric" min="${a}" max="${b}"`));
  if(e)c.splice(1,0,campo('Vaga (opcional)',txt('vaga',v.vaga,'maxlength="60"'))),c.push(`<div class="dois">${dt('inicio','Data')}${campo('Hora',txt('hora',v.hora,'type="time"'))}</div><div class="dois">${campo('WhatsApp (opcional)',txt('fone',v.fone?fmtF(v.fone):'','maxlength="22" inputmode="tel" placeholder="Com DDD"'))}${campo('Quem entrevista (opcional)',txt('quem',v.quem,'maxlength="60"'))}</div>`);
  if(t==='ferias')c.push(`<div class="dois">${dt('inicio','Primeiro dia')}${nu('dias','Quantos dias',1,60)}</div>`);
  if(t==='rescisao')c.push(`<div class="dois">${dt('inicio','Último dia')}${dt('exame','Exame demissional (opcional)')}</div>`);
  if(t==='experiencia')c.push(dt('inicio','Início'),`<div class="dois">${nu('dias','1ª parte (dias)',1,90)}${nu('dias2','2ª parte (dias)',0,89)}</div>`);
  if(t==='atestado')c.push(`<div class="dois">${dt('inicio','Primeiro dia')}${nu('dias','Quantos dias',1,180)}</div>`,r?.foto?'':campo('Foto do atestado (opcional)','<input class="f" type="file" data-k="foto" accept="image/*">'));
  await dlg(`<h3>${r?'Editar':'Registrar'} ${TP[t][0].toLowerCase()}</h3>${c.join('')}<div class="calc" role="status"></div><p class="dica">${e?'Guarde só o necessário. O registro sai sozinho '+pl(CF.candidato_meses,'mês','meses')+' depois da entrevista.':t==='rescisao'?'Não há campo para motivo nem valores, de propósito.':t==='atestado'?'Não escreva a doença nem o CID.':''}</p><div class="err" role="alert"></div><div class="ft">${r?'<button class="btn" data-x="apaga" style="margin-right:auto">Excluir</button>':''}<button class="btn" data-r="">Cancelar</button><button class="btn fill" data-x="salva">Salvar</button></div>`,d=>{
    d.classList.add('rhf');const K=k=>$(`[data-k=${k}]`,d),g=k=>K(k)?.value.replace(/\s+/g,' ').trim()||null,num=k=>{const n=parseInt(g(k),10);return n>0?n:null};
    const pega=()=>({tipo:t,id:r?.id,nome:g('nome'),loja:g('loja'),inicio:g('inicio'),...(e?{hora:g('hora'),vaga:g('vaga'),quem:g('quem'),fone:g('fone')&&soFone(g('fone'))}:{}),...(t==='rescisao'?{exame:g('exame')}:{}),...(['ferias','experiencia','atestado'].includes(t)?{dias:num('dias')}:{}),...(t==='experiencia'?{dias2:num('dias2')}:{})});
    const conta=()=>{const o=pega();$('.calc',d).innerHTML=/^[12]\d{3}-\d\d-\d\d$/.test(o.inicio||'')?calc(o):''};if(e)mascara(K('fone'),fmtF);d.addEventListener('input',conta);conta();
    d.addEventListener('click',async ev=>{
      const b=ev.target.closest('[data-x]');if(!b)return;if(b.dataset.x==='apaga'){if(await apaga(r))d.close();return}
      const o=pega(),er=m=>{$('.err',d).textContent=m;return!!m},f=K('foto')?.files[0],lim=t==='ferias'?60:t==='atestado'?180:90;
      if(er(!o.nome||o.nome.length<3?'Digite o nome.':!o.loja?'Escolha a loja.':!o.inicio||o.inicio<'2000'||o.inicio>'2100'?'Escolha a data.':e&&!o.hora?'Escolha a hora.':e&&o.fone&&!foneOk(o.fone)?'Confira o WhatsApp: DDD e número.':'dias'in o&&!o.dias?'Digite quantos dias.':(o.dias||0)+(o.dias2||0)>lim?`O máximo é ${lim} dias${t==='experiencia'?', somando as duas partes':''}.`:''))return;
      b.disabled=true;const{tipo,id,...m}=o,q=r?await sb().from('rh_registros').update({...m,feitos:mantem(r,m)}).eq('id',id).select('id'):await sb().from('rh_registros').insert({tipo,...m}).select('id');
      if(q.error||!q.data?.length){b.disabled=false;return er(q.error?semGravar(q.error):'Este registro não existe mais.')}
      let av='';if(f)try{await mandaFoto(q.data[0].id,f)}catch{av='O atestado foi salvo, mas a foto não. Abra o registro e tente de novo.'}
      d.close();if(!r){vista=t;busca='';if($('#rh-q'))$('#rh-q').value='';if(loja&&loja!==o.loja){loja='';if($('#rh-l'))$('#rh-l').value=''}}await relê();snack(av||(r?'Registro atualizado':'Registro salvo'));
    });
  });
}
/* prazo que mudou de data perde a marca de "feito" */
const mantem=(r,m)=>{const a=prazos(r),b=prazos({...r,...m}),d=(l,q)=>l.find(p=>p.q===q)?.dia;return r.feitos.filter(q=>d(a,q)===d(b,q))};

/* ---------- opções do RH ---------- */
async function acessos(){
  const le=async()=>{const{data,error}=await sb().rpc('rh_pessoas');if(error)throw error;return data};let P;try{P=await le()}catch(e){return snack(erro(e,'Não foi possível ler os acessos. Tente de novo.'))}
  const eu=h.eu(),mst=eu.papel==='master';
  return dlg('',d=>{
    d.className='largo';const draw=(m='',ok)=>{d.innerHTML=`<h3>Quem entra no RH</h3><p>Só aparece aqui quem é do setor RH e os masters. <b>Gestor</b> vê tudo, define as regras e libera a equipe. <b>Equipe</b> vê ${CF.rescisao_restrita?'tudo, menos as rescisões':'todos os registros'}.</p><div class="lista">${P.map(p=>{const pode=p.rh&&p.id!==eu.id&&(mst||p.nivel!=='gestor'),zera=p.codigo&&p.id!==eu.id&&(mst||p.nivel==='equipe'&&!p.master);return`<div class="pl"><div><b>${esc(p.nome)}${p.id===eu.id?' (você)':''}</b><small>${p.master?p.nivel?'Master, com acesso aos atestados':'Master: vê tudo, menos nome e foto dos atestados':p.nivel?'':'Ainda sem acesso'}</small><small>${p.codigo?'Código do celular ligado':'Ainda não ligou o código do celular'}${zera?` · <button class="lk" data-z="${p.id}">zerar código</button>`:''}</small></div>${pode?`<select class="f" data-p="${p.id}" aria-label="Acesso de ${esc(p.nome)} ao RH">${opt('',p.master?'Só master':'Sem acesso',!p.nivel)}${opt('equipe','Equipe',p.nivel==='equipe')}${mst?opt('gestor','Gestor',p.nivel==='gestor'):''}</select>`:`<span class="fixo">${p.nivel==='gestor'?'Gestor':p.nivel==='equipe'?'Equipe':p.master?'Master':''}</span>`}</div>`}).join('')}</div><div class="err${ok?' ok':''}" role="status">${esc(m)}</div><div class="ft"><button class="btn fill" data-r="">Fechar</button></div>`};draw();
    const faz=async(f,m)=>{$$('select,button',d).forEach(o=>o.disabled=true);const{error}=await f;P=await le().catch(()=>P);draw(error?erro(error,'Não foi possível mudar o acesso. Tente de novo.'):m,!error)};
    d.addEventListener('change',e=>{const s=e.target.closest('[data-p]'),p=s&&P.find(o=>o.id===s.dataset.p);if(p)faz(sb().rpc('rh_liberar',{pessoa:p.id,nivel:s.value||null}),s.value?`${p.nome} agora entra no RH.`:`${p.nome} não entra mais no RH.`)});
    d.addEventListener('click',async e=>{const b=e.target.closest('[data-z]'),p=b&&P.find(o=>o.id===b.dataset.z);if(p&&await certeza(`Zerar o código de ${esc(p.nome)}?`,'Use quando a pessoa trocar ou perder o celular. Ela sai da agenda em todos os aparelhos e cadastra um código novo ao entrar no RH.','Zerar'))faz(sb().rpc('rh_zerar_codigo',{pessoa:p.id}),`Código de ${p.nome} zerado.`)});
  });
}
/* quantos registros sairiam agora com outra regra de guarda */
function vencem(c){const lim=(m,d)=>{if(!m)return false;const x=new Date(today()+'T12:00'),dd=x.getDate();x.setDate(1);x.setMonth(x.getMonth()-m);x.setDate(Math.min(dd,new Date(x.getFullYear(),x.getMonth()+1,0).getDate()));return d<x.toLocaleDateString('sv')};return L.filter(r=>r.tipo==='entrevista'?lim(c.candidato_meses,r.inicio):lim(r.tipo==='atestado'?c.atestado_meses:c.guarda_meses,add(r.inicio,(r.dias||0)+(r.dias2||0)))).length}
async function regras(){
  const N=(k,t,a,b,s='dias')=>`<label class="rg"><span>${t}</span><input class="f" type="number" inputmode="numeric" data-k="${k}" min="${a}" max="${b}" value="${CF[k]??''}" placeholder="—"><em>${s}</em></label>`;
  await dlg(`<h3>Regras do RH</h3><div class="lista"><h4>Prazos</h4>${N('ferias_aviso','Aviso de férias, antes do início',0,90)}${N('ferias_pag','Pagamento das férias, antes do início',0,30)}${N('rescisao_pag','Pagamento da rescisão, depois do último dia',0,30)}${N('exame_dias','Exame demissional, depois do último dia',0,30)}${N('exp1','Experiência, 1ª parte',1,90)}${N('exp2','Experiência, 2ª parte',0,89)}${N('exp_aviso','Lembrar do fim da experiência antes',0,30)}${N('lembrar','Lembrar dos outros prazos antes',0,30)}
    <h4>Quem vê as rescisões</h4><select class="f" data-k="rescisao_restrita">${opt('1','Só o gestor do RH e os masters',CF.rescisao_restrita)}${opt('','Toda a equipe liberada do RH',!CF.rescisao_restrita)}</select>
    <h4>Quando apagar</h4><p>Depois deste prazo o registro some de vez. Sem número, a agenda não apaga sozinha.</p>${N('candidato_meses','Entrevistas',1,24,'meses')}${N('guarda_meses','Férias, rescisões e experiência',6,600,'meses')}${N('atestado_meses','Atestados',6,600,'meses')}
    <h4>Atestado pelo celular</h4>${N('atestado_prazo','Prazo para enviar',0,30)}<label class="chk"><input type="checkbox" data-k="atestado_papel"${CF.atestado_papel?' checked':''}>Pedir também o papel original</label><label class="cp">Encarregado pelos dados (nome e contato)<input class="f" data-k="encarregado" maxlength="120" autocomplete="off" value="${esc(CF.encarregado||'')}"></label></div><div class="err" role="alert"></div><div class="ft"><button class="btn" data-r="">Cancelar</button><button class="btn fill" data-x="salva">Salvar</button></div>`,d=>{
    d.className='largo rgs';d.addEventListener('click',async e=>{
      const b=e.target.closest('[data-x]');if(!b)return;const o={},er=t=>{$('.err',d).textContent=t};
      for(const i of $$('[data-k]',d)){const k=i.dataset.k;if(i.type==='number'){const n=i.value.trim()===''?null:+i.value;if(n===null?!/meses$|^atestado_prazo$/.test(k)||k==='candidato_meses':!Number.isInteger(n)||n<+i.min||n>+i.max){er(`Confira “${i.previousElementSibling.textContent}”: de ${i.min} a ${i.max}.`);return i.focus()}o[k]=n}else o[k]=k==='rescisao_restrita'?!!i.value:i.type==='checkbox'?i.checked:i.value.trim()||null}
      if(o.exp1+o.exp2>90)return er('A experiência não pode passar de 90 dias, somando as duas partes.');if(o.encarregado&&o.encarregado.length<3)return er('Confira o nome do encarregado.');
      const n=vencem(o);if(n&&!await certeza(`Apagar ${pl(n,'registro','registros')}?`,`Com estes prazos de guarda, ${n===1?'ele já venceu e some':'eles já venceram e somem'} de vez agora. Não dá para desfazer.`,'Apagar'))return;
      b.disabled=true;const{error}=await sb().rpc('rh_ajustar',{novo:o});if(error){b.disabled=false;return er(semGravar(error))}d.close();await h.resumo();await carrega();snack('Regras salvas');
    });
  });
}
const ACAO={entrou:'entrou na área','criou':'criou','mudou':'mudou','apagou':'excluiu','apagou no prazo':'apagado no fim do prazo','abriu a foto':'abriu a foto','conferiu':'conferiu','enviou pelo link':'enviado pelo celular','liberou o acesso':'liberou o acesso','tirou o acesso':'tirou o acesso','zerou o código':'zerou o código','ajustou as regras':'mudou as regras','trocou o link do atestado':'trocou o link do atestado','baixou uma cópia':'baixou uma cópia','restaurou uma cópia':'restaurou uma cópia'};
const CAMPO={nome:'nome',loja:'loja',inicio:'data',hora:'hora',dias:'dias',dias2:'2ª parte',vaga:'vaga',fone:'WhatsApp',quem:'quem entrevista',exame:'exame',estado:'situação',feitos:'prazo feito',foto:'foto',ferias_aviso:'aviso de férias',ferias_pag:'pagamento das férias',rescisao_pag:'pagamento da rescisão',exame_dias:'exame demissional',exp1:'experiência, 1ª parte',exp2:'experiência, 2ª parte',exp_aviso:'lembrete da experiência',lembrar:'lembrete dos prazos',rescisao_restrita:'quem vê as rescisões',candidato_meses:'guarda das entrevistas',guarda_meses:'guarda de férias, rescisões e experiência',atestado_meses:'guarda dos atestados',atestado_prazo:'prazo do atestado',atestado_papel:'papel do atestado',encarregado:'encarregado',link_ativo:'link do atestado',equipe:'equipe',gestor:'gestor'};
async function historico(){
  let H=[],fim=false;const pega=async()=>{const{data,error}=await sb().rpc('rh_historico',{antes:H.at(-1)?.id??null});if(error)throw error;H=[...H,...data];fim=data.length<100};try{await pega()}catch(e){return snack(erro(e,'Não foi possível ler o histórico. Tente de novo.'))}
  const quando=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
  return dlg('',d=>{d.className='largo';const draw=()=>{const y=$('.lista',d)?.scrollTop||0;d.innerHTML=`<h3>Histórico do RH</h3><p>Mostra quem fez o quê e quando. Não guarda nomes nem valores do que foi excluído.</p><div class="lista">${H.map(x=>`<div class="pl hs"><div><b>${esc(x.quem||(x.acao==='enviou pelo link'?'Funcionário':'Agenda'))}</b> ${ACAO[x.acao]||esc(x.acao)}${x.tipo?' '+TP[x.tipo][0].toLowerCase():''}${x.nome?' · '+esc(x.nome):''}${x.campos?.length?` <small>${x.campos.map(c=>CAMPO[c]||c).map(esc).join(', ')}</small>`:''}${x.loja?`<small>${esc(x.loja)}</small>`:''}</div><time>${quando.format(new Date(x.em)).replace(',','')}</time></div>`).join('')||'<p>Nada ainda.</p>'}${fim?'':'<button class="btn" data-x="mais">Ver mais antigos</button>'}</div><div class="ft"><button class="btn fill" data-r="">Fechar</button></div>`;$('.lista',d).scrollTop=y};draw();
    d.addEventListener('click',async e=>{const b=e.target.closest('[data-x]');if(!b)return;b.disabled=true;await pega().catch(()=>{});draw()})});
}
/* ---------- link do atestado ---------- */
const enderecoA=()=>new URL('atestado.html',document.baseURI).href+'#'+CF.chave;
function linkA(){
  return dlg('',d=>{
    d.className='largo';const draw=(m='',ok)=>{const on=CF.link_ativo;d.innerHTML=`<h3>Atestado pelo celular</h3><p>O funcionário lê o QR code, informa nome, loja, dias e manda a foto. Ele não precisa de conta e não vê nada da agenda.</p>${gere?`<label class="chk"><input type="checkbox" data-x="liga"${on?' checked':''}>Receber atestados pelo link</label>`:on?'':'<p><b>O link está desligado.</b> Quem liga é o gestor do RH ou um master.</p>'}${on?`<div class="lkq">${qr(enderecoA(),'QR code da página de envio de atestado')}<div><button class="btn line" data-x="cartaz">Imprimir cartaz</button><button class="btn line" data-x="copia">Copiar o link</button>${gere?'<button class="btn" data-x="troca">Trocar o link</button>':''}</div></div>`:''}${CF.encarregado&&CF.atestado_meses?'':'<p class="dica">Nas Regras do RH, falta informar o encarregado pelos dados ou por quanto tempo guardar os atestados. A página de envio mostra isso ao funcionário.</p>'}<div class="err${ok?' ok':''}" role="status">${esc(m)}</div><div class="ft"><button class="btn fill" data-r="">Fechar</button></div>`};draw();
    d.addEventListener('change',async e=>{if(e.target.dataset.x!=='liga')return;const on=e.target.checked;e.target.disabled=true;const{error}=await sb().rpc('rh_ajustar',{novo:{link_ativo:on}});if(!error)CF.link_ativo=on;draw(error?semGravar(error):on?'Link ligado.':'Link desligado. Quem ler o QR code verá que ele não vale mais.',!error)});
    d.addEventListener('click',async e=>{const x=e.target.closest('button[data-x]')?.dataset.x;
      if(x==='copia')navigator.clipboard.writeText(enderecoA()).then(()=>draw('Link copiado.',true),()=>draw('Não foi possível copiar.'));
      if(x==='cartaz')cartaz();
      if(x==='troca'&&await certeza('Trocar o link?','Os cartazes já impressos param de funcionar e precisam ser trocados.','Trocar')){const{data,error}=await sb().rpc('rh_nova_chave');if(!error)CF.chave=data;draw(error?semGravar(error):'Link trocado. Imprima os cartazes de novo.',!error)}});
  });
}
function cartaz(){
  $('#cartaz')?.remove();const c=document.createElement('div');c.id='cartaz';
  c.innerHTML=`<header><b>Supermercados Osana</b><span>RH</span></header><h1>Envie seu atestado pelo celular</h1>${qr(enderecoA(),'QR code')}<ol><li>Aponte a câmera do celular para o código.</li><li>Informe nome, loja e quantos dias.</li><li>Tire a foto do atestado e envie.</li></ol><p>${CF.atestado_prazo?`Envie em até ${dd(CF.atestado_prazo)}. `:''}${CF.atestado_papel?'Entregue também o papel original ao RH.':''}</p><footer>O atestado vai direto para o RH. Não mande por grupo de WhatsApp.</footer>`;
  document.body.append(c);document.body.classList.add('imprime');const fim=()=>{document.body.classList.remove('imprime');c.remove()};addEventListener('afterprint',fim,{once:true});window.print();
}
/* ---------- cópia de segurança: arquivo trancado com uma senha que só a pessoa sabe ---------- */
const b64=b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},de64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function tranca(senha,salt,uso){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(senha),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},k,{name:'AES-GCM',length:256},false,[uso])}
async function fazCopia(senha,l){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await tranca(senha,salt,'encrypt');return JSON.stringify({agenda:'rh',v:1,em:today(),salt:b64(salt),iv:b64(iv),dados:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(l))))})}
async function abreCopia(senha,t){const o=JSON.parse(t);if(o.agenda!=='rh'||o.v!==1)throw new Error('formato');const k=await tranca(senha,de64(o.salt),'decrypt');return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:de64(o.iv)},k,de64(o.dados))))}
function copia(){
  return dlg(`<h3>Cópia de segurança</h3><p>O arquivo sai trancado com a senha que você criar aqui. Sem ela, ninguém abre, nem a agenda. As fotos dos atestados não entram na cópia.</p><div class="dois"><label class="cp">Senha da cópia<input class="f" type="password" id="cp-a" autocomplete="new-password"></label><label class="cp">Repita a senha<input class="f" type="password" id="cp-b" autocomplete="new-password"></label></div><button class="btn line" data-x="baixa">Baixar a cópia</button><h4>Devolver registros de uma cópia</h4><p>Volta o que falta. O que já existe na agenda não muda.</p><label class="cp">Arquivo<input class="f" type="file" id="cp-f" accept=".json"></label><label class="cp">Senha da cópia<input class="f" type="password" id="cp-s" autocomplete="off"></label><button class="btn line" data-x="volta">Devolver registros</button><div class="err" role="status"></div><div class="ft"><button class="btn fill" data-r="">Fechar</button></div>`,d=>{
    d.className='largo';d.addEventListener('click',async e=>{
      const b=e.target.closest('[data-x]');if(!b)return;const v=s=>$(s,d).value,diz=(t,ok)=>{const x=$('.err',d);x.textContent=t;x.classList.toggle('ok',!!ok)};diz('');
      if(b.dataset.x==='baixa'){
        const a=v('#cp-a');if(a.length<10)return diz('Use pelo menos 10 caracteres.');if(a!==v('#cp-b'))return diz('As duas senhas estão diferentes.');
        b.disabled=true;try{const{error}=await sb().rpc('rh_anotar_copia');if(error)throw error;await le();const t=await fazCopia(a,L.map(({foto,...r})=>r)),u=URL.createObjectURL(new Blob([t],{type:'application/json'})),l=document.createElement('a');l.href=u;l.download=`copia-rh_${today()}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);$('#cp-a',d).value=$('#cp-b',d).value='';diz(`Cópia com ${pl(L.length,'registro','registros')} baixada. Guarde o arquivo e a senha em lugares diferentes.`,1)}catch(x){diz(erro(x,'Não foi possível fazer a cópia. Tente de novo.'))}b.disabled=false}
      else{const f=$('#cp-f',d).files[0];if(!f)return diz('Escolha o arquivo.');b.disabled=true;let l;try{l=await abreCopia(v('#cp-s'),await f.text())}catch{b.disabled=false;return diz('Não foi possível abrir: confira o arquivo e a senha.')}
        const{data,error}=await sb().rpc('rh_restaurar',{lista:l});b.disabled=false;if(error)return diz(erro(error,'Não foi possível devolver os registros. Tente de novo.'));await carrega();diz(data?`${pl(data,'registro voltou','registros voltaram')}.`:'Nada faltava: todos os registros já estão na agenda.',1)}
    });
  });
}

/* ---------- cliques ---------- */
const AC={
  denovo:chega,prepara,confere,
  ver(b){vista=b.dataset.v;$('.rhl').scrollTop=0;draw()},
  novo(b){const t=TIPOS;if(vista!=='prazos'&&t.includes(vista))return forma(vista);menu(b,Object.keys(TP).filter(k=>t.includes(k)).map(k=>({t:TP[k][0],ic:TP[k][2],f:()=>forma(k)})),{end:true})},
  edita(b){const r=reg(b.dataset.id);if(r)forma(r.tipo,r)},
  feito(b){const r=reg(b.dataset.id);if(r){b.disabled=true;feito(r,b.dataset.q)}},
  ok(b){const r=reg(b.dataset.id);if(r){b.disabled=true;conferido(r)}},
  foto(b){const r=reg(b.dataset.id);if(r)verFoto(r)},
  menu(b){const r=reg(b.dataset.id);if(r)menu(b,[{t:'Editar',ic:'edit',f:()=>forma(r.tipo,r)},...(r.foto?[{t:'Ver a foto',ic:'medical_information',f:()=>verFoto(r)}]:[]),{t:'Excluir',ic:'delete',f:()=>apaga(r)}],{end:true})},
  ajustes(b){menu(b,[...(gere?[{t:'Quem entra no RH',ic:'group',f:acessos},{t:'Regras do RH',ic:'settings',f:regras}]:[]),{t:'Atestado pelo celular',ic:'medical_information',f:linkA},...(gere?[{t:'Histórico',ic:'schedule',f:historico},{t:'Cópia de segurança',ic:'lock',f:copia}]:[])],{end:true})},
};
$('#main').addEventListener('click',e=>{const b=e.target.closest('[data-rh]');if(b&&AC[b.dataset.rh])AC[b.dataset.rh](b)});
$('#main').addEventListener('input',e=>{if(e.target.id==='rh-q'){busca=e.target.value;draw()}if(e.target.id==='rh-c'&&e.target.value.replace(/\D/g,'').length===6&&passo==='codigo')confere()});
$('#main').addEventListener('keydown',e=>{if(e.target.id==='rh-c'&&e.key==='Enter')confere()});
$('#main').addEventListener('change',e=>{if(e.target.id==='rh-l'){loja=e.target.value;draw()}const r=e.target.dataset.rs&&reg(e.target.dataset.rs);if(r){const a=r.estado;muda(r,{estado:e.target.value},'Situação alterada',{estado:a})}});
return{draw,fecha,chega(v){if(v)vista=v;if(aberto)return draw();if(!passo)chega()},atualiza(){if(!aberto)return;const a=JSON.stringify(L);le().then(()=>{if(JSON.stringify(L)!==a)draw()},()=>{})}};
};
}

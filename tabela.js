/* Correção do pedido numa tabela e a planilha com as quantidades corrigidas. Só mostra e envia: quem confere e soma de verdade é o banco (pedido_corrigir) */
window.telaTabela=({$,$$,esc,ic,dlg,rs,pl,snack,certeza,erro,sb})=>{
const nf=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}),nq=v=>nf.format(v||0),sem=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* de que linha do Claude saem os itens deste pedido (0 = pedido antigo, sem tabela) */
const base=pr=>pr?.dados?.base||(pr?.dados?.tab?pr.id:0);
async function carrega(pr){
  const{data,error}=await sb().from('pedido_itens').select('dados').eq('log',base(pr)).maybeSingle();if(error)throw error;if(!data)return null;
  const mq=pr.dados.mq||{};return data.dados.map(f=>({...f,itens:f.itens.map(i=>{const de=Number(mq[f.loja+'|'+i.p]??i.q);return{...i,de,q0:i.q,qt:de}})}));
}
const soma=f=>Math.round(f.itens.reduce((t,i)=>t+i.qt*i.v,0)*100+1e-6)/100,conta=F=>[F.reduce((n,f)=>n+f.itens.filter(i=>i.qt>0).length,0),Math.round(F.reduce((t,f)=>t+soma(f),0)*100)/100];
const casa=n=>n==='CD'?'CD':n;

/* a janela da tabela. x: compromisso; pr: última versão do pedido; visto: última linha da conversa que estava na tela; ok: já tinha OK; feito: recarrega a conversa */
async function abre({x,pr,nome,quando,visto,ok,feito}){
  let F;try{F=await carrega(pr)}catch(e){return snack(erro(e,'Não foi possível abrir os itens. Confira a conexão e tente de novo.'))}
  if(!F)return snack('Os itens deste pedido não estão mais guardados. Escreva a correção na conversa.');
  const[n0,v0]=conta(F);let at=Math.max(0,F.findIndex(f=>f.itens.some(i=>i.q0>0))),todos=false,busca='';
  return dlg(`<div class="pdh"><div><h3 tabindex="-1">Corrigir quantidades</h3><p><b>${esc(nome)}</b> · ${esc(quando)}</p></div><button class="ib" data-x="fecha" type="button" aria-label="Fechar" title="Fechar">${ic('close')}</button></div>
${ok?'<p class="tbv">Este pedido já tem OK. Ao salvar uma correção, ele precisa de um OK novo.</p>':''}${F.some(f=>f.inv)?'<p class="tbv">Seleção inversa: sai um pedido só, no CD, com a quantidade de cada loja marcada aqui.</p>':''}
${F.length>1?`<div class="tbl" role="group" aria-label="Entrega">${F.map((f,i)=>`<button type="button" data-lj="${i}"><b>${esc(casa(f.loja))}</b><small></small></button>`).join('')}</div>`:''}
<div class="tbf"><input class="f" id="tb-q" type="search" placeholder="Procurar produto ou código" aria-label="Procurar produto ou código"><label class="chk"><input type="checkbox" id="tb-t"> <span id="tb-n"></span></label></div>
<div class="tbc"><table class="tbt"><thead><tr></tr></thead><tbody></tbody></table><p class="nada" hidden></p></div>
<div class="err" role="alert"></div>
<div class="tbr"><div id="tb-s" role="status"></div><div class="ft"><button class="btn" data-x="fecha" type="button">Cancelar</button><button class="btn fill" data-x="salva" type="button" disabled>Salvar correção</button></div></div>`,d=>{
    d.className='pdt';const er=t=>{$('.err',d).textContent=t||''},mud=()=>F.flatMap(f=>f.itens.filter(i=>i.qt!==i.de).map(i=>({pro:i.p,loja:f.loja,qt:i.qt})));let ocupado=false;
    const aviso=i=>[i.qt!==i.de?`era ${nq(i.de)}`:'',i.qt>0&&i.e>1&&i.qt%i.e?`fora da caixa de ${nq(i.e)}`:'',i.qt>=5*Math.max(i.s,i.q0,i.e,1)?'muito acima: confira':''].filter(Boolean).join(' · ');
    const linha=(f,i,k)=>`<tr data-k="${k}"><td class="n"><b>${esc(i.n)}</b><small>${i.p}${i.e>1?` · caixa com ${nq(i.e)}`:''}</small>${i.a?`<small class="jt">${esc(i.a)}</small>`:''}</td><td data-t="${f.loja==='CD'?'Nas lojas':'Estoque'}"${i.est<0?' class="neg"':''}>${nq(i.est)}</td><td data-t="No CD">${nq(i.cd)}</td><td data-t="A receber">${nq(i.rec)}</td><td data-t="Vende/dia">${nq(i.vd)}</td><td data-t="Sugerido">${nq(i.s)}</td><td class="q"><div class="qt"><button type="button" class="ib s" data-p="-1" tabindex="-1" aria-label="Menos uma caixa de ${esc(i.n)}">−</button><input class="f" inputmode="numeric" maxlength="5" value="${i.qt}" aria-label="Pedir de ${esc(i.n)}"><button type="button" class="ib s" data-p="1" tabindex="-1" aria-label="Mais uma caixa de ${esc(i.n)}">+</button></div><small></small></td><td data-t="Preço">${rs(i.v)}</td><td data-t="Total" class="t"></td></tr>`;
    /* a lista só muda ao trocar de loja, procurar ou mostrar todos: zerar um item não faz a linha sumir */
    const lista=()=>{
      const f=F[at],b=sem(busca.trim()),l=f.itens.map((i,k)=>[i,k]).filter(([i])=>b?sem(i.n).includes(b)||String(i.p).startsWith(b):todos||i.qt>0||i.de>0||i.q0>0||i.s>0);
      $('thead tr',d).innerHTML=['Produto',f.loja==='CD'?'Estoque nas lojas':'Estoque','No CD','A receber','Vende por dia','Sugerido','Pedir','Preço','Total'].map((t,i)=>`<th scope="col"${i===6?' class="q"':''}>${t}</th>`).join('');
      $('tbody',d).innerHTML=l.map(([i,k])=>linha(f,i,k)).join('');$('.nada',d).hidden=!!l.length;$('.nada',d).textContent=b?'Nenhum produto com esse nome nesta entrega.':'Nenhum item a pedir nesta entrega. Marque "Mostrar todos" para incluir.';
      $('#tb-n',d).textContent=`Mostrar todos os ${f.itens.length} produtos`;$('.tbc',d).scrollTop=0;pinta();
    };
    const pinta=()=>{
      const f=F[at],v=soma(f),[n,t]=conta(F),m=mud().length;
      $$('tbody tr',d).forEach(r=>{const i=f.itens[r.dataset.k];r.className=(i.qt!==i.de?'mud':'')+(i.qt>0?'':' zero');const a=$('.q small',r);a.textContent=a.title=aviso(i);$('.t',r).textContent=i.qt>0?rs(i.qt*i.v):'–'});
      $$('[data-lj]',d).forEach((b,k)=>{const g=F[k],w=soma(g);b.setAttribute('aria-pressed',k===at);$('small',b).textContent=w>0?rs(w):'sem pedido';b.classList.toggle('min',w>0&&g.min>0&&w<g.min)});
      $('#tb-s',d).innerHTML=`${F.length>1||f.min>0?`<span>${esc(casa(f.loja))}: ${rs(v)}${f.min>0?v>0&&v<f.min?` · <em>faltam ${rs(f.min-v)} para o mínimo de ${rs(f.min)}</em>`:` · mínimo ${rs(f.min)}`:''}</span>`:''}<b>Pedido inteiro: ${pl(n,'item','itens')} · ${rs(t)}</b>${minT()}${m?`<span>${pl(m,'quantidade mudou','quantidades mudaram')}${Math.abs(t-v0)>=.005?` · antes ${rs(v0)}`:''}</span>`:''}`;
      const b=$('[data-x=salva]',d);b.disabled=ocupado||!m||!n;b.title=!n&&m?'Ficou tudo em zero. Se não for pedir, use Não fazer.':'';
    };
    /* na seleção inversa o mínimo vale para o pedido do CD, somando as lojas */
    const minT=()=>{const l=F.filter(f=>f.inv),m=l[0]?.minT||0,v=Math.round(l.reduce((t,f)=>t+soma(f),0)*100)/100;return m>0?`<span>${v>0&&v<m?`<em>faltam ${rs(m-v)} para o mínimo de ${rs(m)} do pedido do CD</em>`:`mínimo do pedido do CD: ${rs(m)}`}</span>`:''};
    const poe=(r,v,campo)=>{const i=F[at].itens[r.dataset.k];i.qt=Math.max(0,Math.min(99999,v));if(campo)$('input',r).value=i.qt;er('');pinta()};
    const sair=async()=>{if(ocupado)return;const m=mud().length;if(!m||await certeza('Descartar a correção?',`${pl(m,'quantidade mudada não foi salva','quantidades mudadas não foram salvas')}.`,'Descartar'))d.close()};
    d.addEventListener('cancel',e=>{if(e.target===d){e.preventDefault();sair()}});
    d.addEventListener('input',e=>{const t=e.target;if(t.id==='tb-q'){busca=t.value;return lista()}const r=t.closest('tr');if(!r)return;const s=t.value.replace(/\D/g,'').slice(0,5);if(s!==t.value)t.value=s;poe(r,+s||0)});
    d.addEventListener('change',e=>{if(e.target.id==='tb-t'){todos=e.target.checked;lista()}});
    d.addEventListener('focusin',e=>{if(e.target.matches('.qt input'))e.target.select()});
    d.addEventListener('focusout',e=>{const r=e.target.matches('.qt input')&&e.target.closest('tr');if(r)e.target.value=F[at].itens[r.dataset.k].qt});
    /* Enter e setas andam entre as quantidades, como na planilha. Enter não pode salvar sem querer */
    $('.tbc',d).addEventListener('keydown',e=>{if(!e.target.matches('.qt input'))return;const p={Enter:1,ArrowDown:1,ArrowUp:-1}[e.key];if(!p)return;e.preventDefault();e.stopPropagation();const l=$$('.qt input',d);l[l.indexOf(e.target)+p]?.focus()});
    $('#tb-q',d).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$('.qt input',d)?.focus()}});
    d.addEventListener('click',async e=>{
      const p=e.target.closest('[data-p]');if(p){const r=p.closest('tr'),i=F[at].itens[r.dataset.k],c=Math.max(1,Math.round(i.e));return poe(r,+p.dataset.p>0?(Math.floor(i.qt/c)+1)*c:(Math.ceil(i.qt/c)-1)*c,true)}
      const j=e.target.closest('[data-lj]');if(j){at=+j.dataset.lj;busca=$('#tb-q',d).value='';return lista()}
      const b=e.target.closest('[data-x]');if(!b)return;if(b.dataset.x==='fecha')return sair();
      ocupado=true;er('');pinta();$$('input,.qt button',d).forEach(o=>o.disabled=true);
      const{error}=await sb().rpc('pedido_corrigir',{item:x.it.id,dia:x.d||'x',mudar:mud(),visto});ocupado=false;$$('input,.qt button',d).forEach(o=>o.disabled=false);
      if(error){pinta();return er(erro(error,'Não foi possível salvar. Confira a conexão e tente de novo.'))}
      d.close();await feito();snack('Correção salva. Falta o OK.');
    });
    lista();
  });
}

/* ---------- planilha: a mesma que o computador montou, com as quantidades corrigidas ---------- */
const TX=new TextDecoder,TE=new TextEncoder,TAB=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n>>>0}),crc=b=>{let c=-1;for(const x of b)c=TAB[(c^x)&255]^c>>>8;return(c^-1)>>>0};
async function abreZip(buf){
  const v=new DataView(buf),b=new Uint8Array(buf);let p=b.length-22;while(p>=0&&v.getUint32(p,true)!==0x06054b50)p--;if(p<0)throw Error('planilha');
  const m=new Map();let q=v.getUint32(p+16,true);
  for(let n=v.getUint16(p+10,true);n--;){const met=v.getUint16(q+10,true),t=v.getUint32(q+20,true),a=v.getUint16(q+28,true),o=v.getUint32(q+42,true),nome=TX.decode(b.subarray(q+46,q+46+a)),i=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true),dd=b.subarray(i,i+t);
    m.set(nome,met?new Uint8Array(await new Response(new Blob([dd]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()):dd);q+=46+a+v.getUint16(q+30,true)+v.getUint16(q+32,true)}
  return m;
}
function fechaZip(m){
  const L=[],C=[];let o=0,c=0;const cab=(sig,n,f)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);v.setUint32(0,sig,true);f(v);return a};
  for(const[nome,d]of m){const n=TE.encode(nome),k=crc(d),com=(v,p)=>{v.setUint16(p,20,true);v.setUint16(p+2,0x800,true);v.setUint16(p+8,0x21,true);v.setUint32(p+10,k,true);v.setUint32(p+14,d.length,true);v.setUint32(p+18,d.length,true);v.setUint16(p+22,n.length,true)};
    L.push(cab(0x04034b50,30,v=>com(v,4)),n,d);C.push(cab(0x02014b50,46,v=>{v.setUint16(4,20,true);com(v,6);v.setUint32(42,o,true)}),n);o+=30+n.length+d.length;c+=46+n.length}
  return new Blob([...L,...C,cab(0x06054b50,22,v=>{v.setUint16(8,m.size,true);v.setUint16(10,m.size,true);v.setUint32(12,c,true);v.setUint32(16,o,true)})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
/* cada aba de entrega: código na coluna A, pedido na M, total na O e avisos na P. As contas são refeitas aqui e pelo Excel ao abrir */
function corrige(m,F){
  const num=(s,ref,v)=>s.replace(new RegExp(`(<c r="${ref}"[^>]*>(?:<f>[^<]*</f>)?<v>)[^<]*`),(_,a)=>a+v),txt=(s,ref,f)=>s.replace(new RegExp(`(<c r="${ref}"[^>]*>(?:<is>)<t[^>]*>)([^<]*)`),(_,a,t)=>a+f(t)),le=n=>TX.decode(m.get(n)),sit=[];
  F.forEach((f,k)=>{
    const nome=`xl/worksheets/sheet${k+2}.xml`,por=new Map(f.itens.map(i=>[i.p,i])),v=soma(f),n=f.itens.filter(i=>i.qt>0).length,s=v<=0?'Sem pedido':f.min>0&&v<f.min?'Abaixo do mínimo':'Pode pedir';let fim=0,achou=0;sit.push([n,v,s]);
    let t=le(nome).replace(/<row r="(\d+)"[^>]*>.*?<\/row>/gs,(l,r)=>{
      const c=+l.match(/<c r="A\d+"[^>]*><v>(\d+)<\/v>/)?.[1],i=por.get(c);if(!i){if(+r>8)fim=+r;return l}achou++;
      l=num(num(l,'M'+r,i.qt),'O'+r,Math.round(i.qt*i.v*1e4)/1e4);return i.qt!==i.q0?txt(l,'P'+r,a=>`Corrigido na agenda: era ${nq(i.q0)}${a?'; '+a:''}`):l});
    if(achou!==f.itens.length||!fim)throw Error('planilha');
    t=num(num(t,'M'+fim,n),'O'+fim,v);m.set(nome,TE.encode(txt(t,'A6',()=>`Total: ${rs(v)} — ${s}`)));
  });
  let t=le('xl/worksheets/sheet1.xml');const[n,v]=conta(F);sit.forEach(([a,b,s],k)=>{t=txt(num(num(t,'C'+(8+k),a),'D'+(8+k),b),'F'+(8+k),()=>s)});
  m.set('xl/worksheets/sheet1.xml',TE.encode(num(num(t,'C'+(8+F.length),n),'D'+(8+F.length),v)));return m;
}
const planilha=async(blob,pr)=>{if(!pr.dados.mq||!Object.keys(pr.dados.mq).length)return blob;const F=await carrega(pr);if(!F)throw Error('itens');return fechaZip(corrige(await abreZip(await blob.arrayBuffer()),F))};
return{abre,planilha,base};
};

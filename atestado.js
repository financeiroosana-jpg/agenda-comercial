/* Envio de atestado pelo celular do funcionário, sem conta. Só envia: não lê nada da agenda e não guarda nada no aparelho.
   A chave vem depois do # do endereço (QR code) e quem confere tudo é o banco (banco-rh.sql). */
{
'use strict';
const $=s=>document.querySelector(s),CFG=window.AGENDA_CONFIG||{},chave=location.hash.slice(1);
const hoje=()=>new Date().toLocaleDateString('sv'),mais=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('sv')},br=s=>s.split('-').reverse().join('/');
let sb,info,foto=null,preparo=null,envio=null,assina='';
const fim=(h,a='',b='')=>{$('#espera').hidden=$('#form').hidden=true;const f=$('#fim');f.hidden=false;f.querySelector('h1').textContent=h;$('#f1').textContent=a;$('#f2').textContent=b;f.focus();scrollTo(0,0)};
const diz=e=>/^Atestado: /.test(e?.message||'')?e.message.slice(10):'Não foi possível enviar. Confira a internet e toque em Enviar de novo.';

/* diminui a foto e tira dela a localização e os dados do aparelho */
async function reduz(f){
  const b=await createImageBitmap(f,{imageOrientation:'from-image'});let lado=1800,q=.82;
  for(;;){const k=Math.min(1,lado/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);const o=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(o.size<1.4e6||lado<900)return o;lado*=.8;q-=.05}
}
$('#foto').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;foto=null;$('#erro').textContent='';$('#bfoto').textContent='Preparando a foto…';
  preparo=reduz(f).then(async b=>{const u=await new Promise(r=>{const l=new FileReader;l.onload=()=>r(l.result);l.readAsDataURL(b)});foto=b;$('#ver').src=u;$('#ver').hidden=false;$('#bfoto').textContent='Trocar a foto'},()=>{$('#ver').hidden=true;$('#bfoto').textContent='Tirar ou escolher a foto';$('#erro').textContent='Não foi possível abrir esta foto. Tire outra.'});
});
$('#form').addEventListener('submit',async e=>{
  e.preventDefault();const b=$('#ok'),er=t=>{$('#erro').textContent=t;return!!t};if(b.disabled)return;await preparo;
  const nome=$('#nome').value.replace(/\s+/g,' ').trim(),loja=$('#loja').value,inicio=$('#inicio').value,dias=parseInt($('#dias').value,10),h=hoje();
  if(er(nome.length<5||!nome.includes(' ')?'Digite o nome e o sobrenome.':!loja?'Escolha a loja.':!inicio||inicio<mais(h,-60)||inicio>mais(h,3)?'Confira o primeiro dia do afastamento.':!(dias>=1&&dias<=180)?'Digite quantos dias o atestado dá.':!foto?'Falta a foto do atestado.':''))return;
  b.disabled=true;b.textContent='Enviando…';
  try{
    /* se a internet cair no meio, tentar de novo continua o mesmo envio em vez de criar outro */
    const s=JSON.stringify([nome,loja,inicio,dias]);if(!envio||assina!==s){const a=await sb.rpc('atestado_abrir',{chave,nome,loja,inicio,dias});if(a.error)throw a.error;envio=a.data;assina=s}
    const u=await sb.storage.from('atestados').upload(envio+'.jpg',foto,{contentType:'image/jpeg'});
    const c=await sb.rpc('atestado_fechar',{registro:envio});if(c.error)throw c.error;if(c.data!==true){envio=null;throw u.error||new Error('foto')}
    fim('Atestado enviado',`Afastamento de ${dias} ${dias===1?'dia':'dias'}, a partir de ${br(inicio)}. O RH vai conferir.`,(info.papel?'Entregue também o papel original ao RH. ':'')+'Você já pode fechar esta página.');
  }catch(x){er(diz(x));b.disabled=false;b.textContent='Enviar para o RH'}
});
(async()=>{
  const velho=['Este link não vale mais','Procure o RH da sua loja para receber o endereço novo.'];
  if(!window.supabase||!CFG.url)return fim('Não foi possível abrir','Confira a internet e tente de novo.');if(!/^[0-9a-f]{16}$/.test(chave))return fim(...velho);
  sb=supabase.createClient(CFG.url,CFG.chave,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'envio-atestado'}});
  const{data,error}=await sb.rpc('atestado_info',{chave}).then(r=>r,e=>({error:e}));if(error)return fim('Não foi possível abrir','Confira a internet e tente de novo.');if(!data)return fim(...velho);
  info=data;const o=(v,t)=>{const x=document.createElement('option');x.value=v;x.textContent=t;return x};$('#loja').append(o('','Escolha a loja'),...info.lojas.map(l=>o(l,l)));
  $('#inicio').value=hoje();$('#inicio').min=mais(hoje(),-60);$('#inicio').max=mais(hoje(),3);
  $('#guarda').textContent=info.meses?`Ficam guardados por ${info.meses} meses depois do fim do afastamento e então são apagados.`:'Ficam guardados pelo prazo que a lei exigir.';
  $('#quem').textContent=`Para ver, corrigir ou tirar dúvidas sobre os seus dados, fale com ${info.encarregado||'o RH'}.`;
  if(info.prazo!=null){const p=document.createElement('p');p.textContent=info.prazo?`Envie em até ${info.prazo} ${info.prazo===1?'dia':'dias'} depois do início do afastamento.`:'Envie no mesmo dia em que receber o atestado.';$('#form').before(p)}
  $('#espera').hidden=true;$('#form').hidden=false;
})();
}

(function(root){
'use strict';
// Generate emoji from code points so they cannot be corrupted when publishing source.
const OK=String.fromCodePoint(0x2705), STAR=String.fromCodePoint(0x2728), PIN=String.fromCodePoint(0x2139,0xFE0F);
const ZONE='America/Sao_Paulo';
function inline(value){return String(value??'').replace(/[\r\n\t]+/g,' ').trim()}
function money(value){if(value==null||value==='')return null;const n=Number(value);return Number.isFinite(n)&&n>=0?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):null}
function mapIsValid(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return false;
 const h=u.hostname;return (h==='maps.app.goo.gl'&&u.pathname.length>1)||(h==='goo.gl'&&u.pathname.startsWith('/maps/'))||(['maps.google.com','maps.google.com.br'].includes(h))||(['www.google.com','google.com','www.google.com.br','google.com.br'].includes(h)&&(/^\/maps(?:\/|$)/.test(u.pathname)));
 }catch{return false}
}
function mapLink(settings){
 const configured=inline(settings?.mapa_url);if(mapIsValid(configured))return configured;
 const address=inline(settings?.endereco);return address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address):'';
}
function phone(value){
 const digits=String(value??'').replace(/\D/g,''),to=digits.length===10||digits.length===11?'55'+digits:digits;
 return /^55[1-9][0-9]{9,10}$/.test(to)?to:'';
}
function duration(a){
 let minutes=Number(a.duracao_min);
 if(!Number.isFinite(minutes)||minutes<=0)minutes=(Date.parse(a.fim)-Date.parse(a.inicio))/60000;
 if(!Number.isFinite(minutes)||minutes<=0)return '';
 minutes=Math.round(minutes);const hours=Math.floor(minutes/60),rest=minutes%60;
 return (hours?hours+'h':'')+(rest?(hours?' ':'')+rest+' min':'');
}
function compose(a,settings={},referencePrice=null){
 const date=new Date(a.inicio),day=date.toLocaleDateString('pt-BR',{timeZone:ZONE,weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'});
 const time=date.toLocaleTimeString('pt-BR',{timeZone:ZONE,hour:'2-digit',minute:'2-digit'});
 const actual=money(a.valor_previsto),reference=money(referencePrice),dur=duration(a),address=inline(settings.endereco),maps=mapLink(settings);
 const lines=[
  OK+' *AGENDAMENTO CONFIRMADO*','',
  'Olá, '+inline(a.nome)+'! '+STAR,
  'Seu horário no *Espaço Vanessa & Fabiana* está reservado.','',
  '*Serviço:* '+inline(a.servico),
  '*Profissional:* '+inline(a.profissional),
  '*Data:* '+day,
  '*Horário:* '+time,
  ...(dur?['*Duração estimada:* '+dur]:[]),
  actual?'*Valor previsto:* '+actual:reference?'*Valor de referência:* '+reference+' (a confirmar)':'*Valor:* a confirmar com a profissional.',
  '',
  PIN+' *Local do atendimento*',
  address||'Espaço Vanessa & Fabiana — solicite o endereço por esta conversa.',
  ...(maps?['*Como chegar:* '+maps]:[]),
  '',
  'Se precisar cancelar ou reagendar, avise por esta conversa com antecedência.',
  '',
  'Esperamos você! '+STAR
 ];
 return lines.join('\n');
}
function link(a,settings={},referencePrice=null){
 const to=phone(a.telefone);return to?'https://wa.me/'+to+'?text='+encodeURIComponent(compose(a,settings,referencePrice)):'';
}
root.VFWhatsApp={compose,link,mapIsValid,mapLink,phone};
})(globalThis);

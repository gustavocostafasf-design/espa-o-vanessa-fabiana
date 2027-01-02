(function(){
'use strict';
const el=id=>document.getElementById(id),key='vf-reserva-codigos-v24',codeRx=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let memory=[],details=new Map(),renderId=0,waitService=null,waitDate='';
let lastService=null;
try{memory=JSON.parse(localStorage.getItem(key)||'[]').filter(c=>codeRx.test(c)).slice(0,30)}catch{}
function save(){try{if(window.VFPreferences?.rememberContact())localStorage.setItem(key,JSON.stringify(memory));else localStorage.removeItem(key)}catch{}}
function record(code){if(codeRx.test(code||'')){memory=[code,...memory.filter(x=>x!==code)].slice(0,30);save()}}
function showRepeat(){
 const last=[...details.values()].filter(a=>a.status==='concluido'&&a.service_id).sort((a,b)=>Date.parse(b.start)-Date.parse(a.start))[0];
 lastService=last?.service_id||null;const button=el('repeat-last');button.hidden=!lastService;if(last)button.textContent='Repetir último serviço · '+last.service;
}
el('repeat-last').onclick=()=>{const s=catalog.find(x=>x.id===lastService);if(s)start(s)};
function msg(t){el('reservation-msg').textContent=t}
function getLabel(s){return ({pendente:'Aguardando confirmação',confirmado:'Confirmado',cancelado:'Cancelado',concluido:'Concluído',faltou:'Não compareceu',em_atendimento:'Em atendimento'})[s]||s}
function full(t){return new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})}
async function copy(code,button){try{await navigator.clipboard.writeText(code);button.textContent='Código copiado'}catch{prompt('Copie o código privado:',code)}}
function success(container,code){
 const box=document.createElement('div');box.className='vf24-card vf24-code';box.innerHTML='<b>Seu código privado</b><p>Guarde para consultar, cancelar ou reagendar sem login.</p><code>'+esc(code)+'</code><div class="vf24-actions"><button class="secondary" type="button" data-copy-reserva>Copiar código</button><button class="primary" type="button" data-screen-link="reservations">Meus horários</button></div>';
 box.querySelector('[data-copy-reserva]').onclick=e=>copy(code,e.target);box.querySelector('[data-screen-link]').onclick=()=>modal.close();container.append(box)
}
function card(code,a){
 return '<article class="vf24-card reservation-card"><header><div><span class="vf24-badge">'+esc(getLabel(a.status))+'</span><h3>'+esc(a.service)+'</h3><p>'+esc(a.professional)+'</p></div><b>'+esc(money(a.price))+'</b></header><p class="vf24-book-date">'+esc(full(a.start))+' · '+a.duration+' min</p><div class="vf24-actions">'+(a.can_change?'<button class="secondary" data-act="reschedule" data-code="'+code+'">Reagendar</button><button class="secondary" data-act="cancel" data-code="'+code+'">Cancelar</button>':'')+(a.service_id?'<button class="primary" data-act="repeat" data-code="'+code+'">Agendar novamente</button>':'')+'<button class="secondary" data-act="copy" data-code="'+code+'">Copiar código</button><button class="text-action" data-act="forget" data-code="'+code+'">Remover deste aparelho</button></div><div data-edit="'+code+'"></div></article>'
}
async function render(){
 const run=++renderId, list=el('reservation-list');if(!memory.length){details.clear();showRepeat();list.innerHTML='<div class="vf24-card"><p class="muted">Nenhum agendamento guardado neste aparelho.</p></div>';return}
 list.innerHTML='<p class="loading">Consultando seus agendamentos…</p>';
 const results=await Promise.all(memory.map(async c=>{try{return [c,(await api('manage',{code:c})).booking]}catch(e){return [c,null,e.message]}}));if(run!==renderId)return;
 details=new Map(results.filter(x=>x[1]).map(x=>[x[0],x[1]]));showRepeat();list.innerHTML=results.map(([code,a,error])=>a?card(code,a):'<article class="vf24-card"><p>'+esc(error)+'</p><button class="secondary" data-act="forget" data-code="'+code+'">Remover código deste aparelho</button></article>').join('')
}
el('find-reservation').onsubmit=async e=>{e.preventDefault();const form=e.target,code=form.elements.code.value.trim().toLowerCase(),b=form.querySelector('button');if(!codeRx.test(code)){msg('Cole o código completo da sua reserva.');return}b.disabled=true;msg('Consultando…');try{await api('manage',{code});record(code);form.reset();msg('Reserva localizada.');await render()}catch(e){msg(e.message)}finally{b.disabled=false}};
el('reservation-list').onclick=async e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const code=b.dataset.code,a=details.get(code),act=b.dataset.act;
 if(act==='forget'){memory=memory.filter(x=>x!==code);save();render();return}
 if(!a)return;if(act==='copy'){copy(code,b);return}if(act==='repeat'){const s=catalog.find(x=>x.id===a.service_id);if(s)start(s);else msg('Serviço indisponível no momento.');return}
 if(act==='cancel'){if(!confirm('Cancelar este agendamento? O horário será liberado.'))return;b.disabled=true;try{await api('cancel',{code});msg('Agendamento cancelado.');await render()}catch(e){msg(e.message);b.disabled=false}return}
 if(act==='reschedule'){
  const edit=e.target.closest('article').querySelector('[data-edit]');edit.innerHTML='<form class="vf24-inline-form"><label class="field">Nova data<input type="date" name="date" min="'+today()+'" max="'+addDays(today(),365)+'" required></label><label class="field">Horário<select name="time" required disabled><option value="">Escolha a data</option></select></label><p role="status"></p><button class="primary" type="submit" disabled>Solicitar reagendamento</button></form>';
  const f=edit.querySelector('form'),status=f.querySelector('p'),submit=f.querySelector('button');f.elements.date.onchange=async()=>{const date=f.elements.date.value;if(!date)return;submit.disabled=true;f.elements.time.disabled=true;status.textContent='Consultando…';try{const result=await api('manage_availability',{code,date});if(f.elements.date.value!==date)return;f.elements.time.innerHTML='<option value="">Selecione</option>'+result.schedule.map(x=>'<option value="'+esc(x.time)+'" '+(x.status==='available'?'':'disabled')+'>'+esc(x.time)+' · '+esc(labels[x.status]||x.status)+'</option>').join('');f.elements.time.disabled=false;status.textContent=result.slots.length?'':'Não há horários disponíveis.'}catch(e){status.textContent=e.message}};
  f.elements.time.onchange=()=>submit.disabled=!f.elements.time.value;
  f.onsubmit=async ev=>{ev.preventDefault();if(!confirm('Solicitar o novo horário? A profissional deverá confirmar novamente.'))return;submit.disabled=true;try{await api('reschedule',{code,date:f.elements.date.value,time:f.elements.time.value});msg('Reagendamento solicitado. Aguarde a confirmação.');await render()}catch(e){status.textContent=e.message;submit.disabled=false}};
 }
};
function wait(s,d){
 waitService=s;waitDate=d;const f=el('wait-form');f.reset();const remembered=window.VFPreferences?.contact();if(remembered){f.elements.name.value=remembered.name;f.elements.phone.value=remembered.phone}
 el('wait-info').textContent=s.nome+' · '+s.profissional+' · '+showDate(d);el('wait-msg').textContent='';el('wait-dialog').showModal()
}
el('close-wait').onclick=()=>el('wait-dialog').close();
el('wait-form').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('[type=submit]');b.disabled=true;try{await api('waitlist',{service_id:waitService.id,date:waitDate,name:f.elements.name.value,phone:f.elements.phone.value,preference:f.elements.preference.value,whatsapp_opt_in:f.elements.consent.checked});el('wait-dialog').close();slotMessage='Você está na lista de espera. A equipe entrará em contato se houver uma vaga.';renderSlots()}catch(e){el('wait-msg').textContent=e.message}finally{b.disabled=false}};
function program(){const config=window.VFLoyalty,box=el('client-loyalty');box.hidden=!config?.ativo;if(config?.ativo)box.innerHTML='<h2>Clube de fidelidade</h2><p>'+esc(config.beneficio)+'</p><p class="muted">A cada '+config.meta+' atendimentos concluídos com a mesma profissional. Consulte seu saldo com ela.</p>'}
window.addEventListener('vf-catalog-loaded',program);program();
document.addEventListener('click',e=>{if(e.target.closest('[data-screen-link="reservations"]'))render()});
window.addEventListener('vf-clear-private',()=>{memory=[];details.clear();try{localStorage.removeItem(key)}catch{};render()});
window.VFReservations={record,success,wait};if(memory.length)render();
})();

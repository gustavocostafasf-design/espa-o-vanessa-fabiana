(function(){
'use strict';
const el=id=>document.getElementById(id),API='/functions/v1/espaco-agenda-v10',apiStaff=(action,fields={})=>request(API,{method:'POST',body:JSON.stringify({action,...fields})});
const staffOnly=()=>role==='superadmin',scope=()=>professional||null;
const todayEnd=()=>addDate(today(),365);
function addDate(d,n){const x=calendarDate(d);x.setUTCDate(x.getUTCDate()+n);return isoDay(x)}
function say(id,text){el(id).textContent=text}
function dt(d,t){return d+'T'+t+':00-03:00'}
function dateTime(t){return fmtDay(dayLocal(t))+' · '+format(t)}
function setOptions(f,rows){f.innerHTML='<option value="">Selecione</option>'+rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.nome)+' · '+x.duracao_min+' min</option>').join('')}
function phoneLink(phone,text){let n=String(phone).replace(/\D/g,'');if(n.length===10||n.length===11)n='55'+n;if(!/^55[1-9][0-9]{9,10}$/.test(n))throw Error('Confira o WhatsApp da cliente.');return 'https://api.whatsapp.com/send?phone='+n+'&text='+encodeURIComponent(text)}
function makeLink(id,url,label){const p=el(id);const a=document.createElement('a');a.className='secondary';a.href=url;a.textContent=label;p.append(document.createTextNode(' '),a);return a}
async function withCode(url,id){try{const result=await apiStaff('staff_code',{id});const target=new URL(url);target.searchParams.set('text',target.searchParams.get('text')+'\n\n*Código privado da reserva:* '+result.code+'\nUse em Meus agendamentos no aplicativo.');return target.href}catch{return url}}
function setup(){
 el('loyalty-settings').hidden=!staffOnly();el('manual-pro-wrap').hidden=!!professional;el('interval-pro-wrap').hidden=!!professional;el('expense-pro-wrap').hidden=!!professional;
 for(const [id,names] of [['manual-form',['pro']],['interval-form',['pro']],['expense-form',['pro']]]){const f=el(id);if(professional)for(const name of names)f.elements[name].value=professional}
}
let manualRows=[],manualId=null,manualCode=null,slotRun=0;
const mf=el('manual-form'),md=el('manual-dialog'),mSubmit=mf.querySelector('[type=submit]');
function fillManualServices(){++slotRun;setOptions(mf.elements.service,manualRows.filter(s=>s.profissional===(professional||mf.elements.pro.value)));mf.elements.time.innerHTML='<option value="">Selecione o serviço e a data</option>';mf.elements.time.disabled=true;mSubmit.disabled=true}
async function openManual(a=null){
 manualId=a?.id||null;manualCode=null;mf.reset();const editing=!!a;el('manual-title').textContent=editing?'Reagendar atendimento':'Novo agendamento';el('manual-client-fields').hidden=editing;el('manual-reschedule-info').hidden=!editing;
 [...el('manual-client-fields').querySelectorAll('input,select')].forEach(x=>x.disabled=editing);
 mf.elements.date.min=today();mf.elements.date.max=todayEnd();mf.elements.date.value=a&&dayLocal(a.inicio)>=today()?dayLocal(a.inicio):el('day').value>=today()?el('day').value:today();
 mf.elements.pro.value=professional||el('professional').value||PROS[0];mf.elements.time.innerHTML='<option value="">Consultando…</option>';mf.elements.time.disabled=true;mSubmit.disabled=true;
 say('manual-msg','');md.showModal();
 try{if(a){el('manual-reschedule-info').textContent=a.nome+' · '+a.servico+' · '+a.profissional;manualCode=(await apiStaff('staff_code',{id:a.id})).code;if(!md.open||manualId!==a.id)return;await loadManualSlots();if(md.open)window.VFControls.open(mf.elements.date)}else{manualRows=await allRows('espaco_servicos',{select:'id,nome,profissional,duracao_min,preco',ativo:'eq.true',order:'ordem.asc'});fillManualServices()}}catch(e){say('manual-msg',e.message)}
}
el('new-manual').onclick=()=>openManual();
el('manual-close').onclick=()=>md.close();md.addEventListener('close',()=>{++slotRun;manualId=null;manualCode=null});
mf.elements.pro.onchange=fillManualServices;mf.elements.service.onchange=()=>{loadManualSlots();if(mf.elements.service.value)window.VFControls.open(mf.elements.date)};mf.elements.date.onchange=()=>loadManualSlots(true);
mf.elements.time.onchange=()=>{mSubmit.disabled=!mf.elements.time.value};
async function loadManualSlots(autoOpen=false){
 const run=++slotRun,date=mf.elements.date.value,service=mf.elements.service.value;mf.elements.time.disabled=true;mf.elements.time.value='';mSubmit.disabled=true;
 if(!date||(!manualId&&!service)||(manualId&&!manualCode))return;say('manual-msg','Consultando horários…');
 try{const r=manualId?await apiStaff('manage_availability',{code:manualCode,date}):await apiStaff('staff_availability',{service_id:service,date});if(run!==slotRun||!md.open)return;
 mf.elements.time.innerHTML='<option value="">Selecione</option>'+r.schedule.map(x=>'<option value="'+x.time+'" '+(x.status==='available'?'':'disabled')+'>'+x.time+' · '+({available:'Disponível',occupied:'Ocupado',past:'Encerrado',unavailable:'Bloqueado'})[x.status]+'</option>').join('');mf.elements.time.disabled=false;say('manual-msg',r.slots.length?'':'Nenhum horário disponível.');window.VFControls.sync();if(autoOpen&&md.open)window.VFControls.open(mf.elements.time)}
 catch(e){if(run===slotRun)say('manual-msg',e.message)}
}
mf.onsubmit=async e=>{e.preventDefault();mSubmit.disabled=true;const d=mf.elements.date.value;try{
 if(manualId){await apiStaff('staff_reschedule',{id:manualId,date:d,time:mf.elements.time.value});md.close();message('admin-msg','Reagendamento salvo, aguardando confirmação.')}
 else{const result=await apiStaff('staff_manual',{service_id:mf.elements.service.value,date:d,time:mf.elements.time.value,name:mf.elements.name.value,phone:mf.elements.phone.value,whatsapp_opt_in:mf.elements.consent.checked});md.close();message('admin-msg','Agendamento confirmado. Código privado: '+result.code)}
 financeLoaded=null;calendarMonth=d.slice(0,7);el('day').value=d;await loadAppointments()
 }catch(e){say('manual-msg',e.message);mSubmit.disabled=false}
};
async function action(b){
 const a=appointmentRows.find(r=>r.id===b.dataset.id);if(!a)return;const act=b.dataset.vfAct;
 if(act==='reschedule'){openManual(a);return}
 b.disabled=true;
 try{
 if(act==='code'){const result=await apiStaff('staff_code',{id:a.id});message('admin-msg','Código privado da reserva: '+result.code);const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copiar código';copy.onclick=async()=>{try{await navigator.clipboard.writeText(result.code);copy.textContent='Copiado!'}catch{window.VFControls.showText('Código privado da reserva',result.code)}};el('admin-msg').append(copy);return}
 if(act==='remind'){const result=await apiStaff('staff_reminder',{id:a.id});const url=phoneLink(a.telefone,'Olá, '+a.nome.split(' ')[0]+'! ✅\nLembrete do seu horário no *Espaço Vanessa & Fabiana*.\n\n*Serviço:* '+a.servico+'\n*Profissional:* '+a.profissional+'\n*Data e horário:* '+dateTime(a.inicio)+'\n📍 Rua Claudomiro Costa Pinto, 545 — Senhora Aparecida, Luz-MG.\n*Código privado:* '+result.code+'\nSe precisar alterar, use Meus agendamentos. Esperamos você! 💅');message('admin-msg','Mensagem pronta. Envie pelo WhatsApp.');makeLink('admin-msg',url,'Abrir conversa');location.assign(url);return}
 if(act==='start'||act==='noshow'){if(!await window.VFControls.confirm(act==='start'?'Iniciar o atendimento desta cliente?':'Registrar que a cliente não compareceu? O horário será encerrado, sem recebimento.'))return;await apiStaff(act==='start'?'staff_start':'staff_no_show',{id:a.id});financeLoaded=null;message('admin-msg',act==='start'?'Atendimento iniciado.':'Não comparecimento registrado.');await loadAppointments()}
 }catch(e){message('admin-msg',e.message)}finally{b.disabled=false}
}
let intervalRun=0;
const intervalForm=el('interval-form');
async function settings(){
 intervalForm.elements.date.min=today();intervalForm.elements.date.max=todayEnd();if(!intervalForm.elements.date.value)intervalForm.elements.date.value=today();
 const run=++intervalRun;el('interval-list').innerHTML='<p class="loading">Consultando bloqueios…</p>';
 try{
 const list=await allRows('espaco_intervalos',{select:'id,profissional,inicio,fim,motivo',fim:'gt.'+new Date().toISOString(),order:'inicio.asc'});if(run!==intervalRun)return;
 el('interval-list').innerHTML=list.length?list.map(x=>'<article class="vf24-list-row"><div><b>'+esc(dateTime(x.inicio))+' – '+format(x.fim)+'</b><small>'+esc(x.profissional)+(x.motivo?' · '+esc(x.motivo):'')+'</small></div><button class="secondary" data-remove-interval="'+x.id+'">Liberar</button></article>').join(''):'<p class="muted">Nenhum intervalo bloqueado.</p>';
 if(staffOnly()){const rows=await request('/rest/v1/espaco_fidelidade_config?select=ativo,meta,beneficio&id=eq.1'),c=rows[0],f=el('loyalty-form');if(c){f.elements.active.checked=c.ativo;f.elements.goal.value=c.meta;f.elements.reward.value=c.beneficio}}
 }catch(e){say('interval-msg',e.message)}
}
el('day-block-shortcut').onclick=async()=>{intervalForm.elements.date.value=el('day').value;await switchTab('security');el('interval-settings').scrollIntoView({block:'start',behavior:'smooth'})};
intervalForm.onsubmit=async e=>{e.preventDefault();const f=e.target,p=professional||f.elements.pro.value,d=f.elements.date.value,start=f.elements.start.value,end=f.elements.end.value,b=f.querySelector('button');if(!d||!start||!end||start>=end||Date.parse(dt(d,end))<=Date.now()){say('interval-msg','Informe um intervalo futuro com término após o início.');return}
 if(!await window.VFControls.confirm('Bloquear este intervalo? Os agendamentos já realizados serão preservados.'))return;b.disabled=true;
 try{await request('/rest/v1/espaco_intervalos',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({profissional:p,inicio:dt(d,start),fim:dt(d,end),motivo:f.elements.reason.value.trim()})});say('interval-msg','Intervalo bloqueado.');f.elements.reason.value='';calendarKey='';await settings()}catch(e){say('interval-msg',e.message)}finally{b.disabled=false}
};
el('interval-list').onclick=async e=>{const b=e.target.closest('[data-remove-interval]');if(!b||!await window.VFControls.confirm('Liberar este horário?'))return;b.disabled=true;try{const rows=await request('/rest/v1/espaco_intervalos?'+q({id:'eq.'+b.dataset.removeInterval}),{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows.length)throw Error('Sem permissão ou bloqueio não encontrado.');say('interval-msg','Horário liberado.');calendarKey='';await settings()}catch(e){say('interval-msg',e.message);b.disabled=false}};
el('loyalty-form').onsubmit=async e=>{e.preventDefault();if(!staffOnly())return;const f=e.target,b=f.querySelector('[type=submit]'),reward=f.elements.reward.value.trim();if(f.elements.active.checked&&reward.length<3){say('loyalty-msg','Informe o benefício antes de ativar.');return}b.disabled=true;try{const rows=await request('/rest/v1/espaco_fidelidade_config?id=eq.1',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({ativo:f.elements.active.checked,meta:Number(f.elements.goal.value),beneficio:reward})});if(!rows.length)throw Error('Sem autorização.');say('loyalty-msg','Programa atualizado.')}catch(e){say('loyalty-msg',e.message)}finally{b.disabled=false}};
let waitRows=[],dayRun=0;
async function day(d,p){
 const run=++dayRun;const to=addDate(d,1),filter=p?{profissional:'eq.'+p}:{};
 el('day-intervals').replaceChildren();el('wait-staff-list').innerHTML='<p class="loading">Consultando lista de espera…</p>';
 try{const [intervals,wait]=await Promise.all([request('/rest/v1/espaco_intervalos?'+q({select:'profissional,inicio,fim,motivo',inicio:'lt.'+dt(to,'00:00'),fim:'gt.'+dt(d,'00:00'),...filter,order:'inicio.asc'})),request('/rest/v1/espaco_espera?'+q({select:'id,profissional,servico_id,servico,dia,nome,telefone,preferencia,estado',dia:'gte.'+today(),estado:'neq.encerrado',...filter,order:'dia.asc,criado_em.asc',limit:'100'}))]);if(run!==dayRun)return;
 el('day-intervals').innerHTML=intervals.map(x=>'<div class="vf24-block-day"><b>'+format(x.inicio)+'–'+format(x.fim)+' · Bloqueado</b><small>'+esc(x.profissional)+(x.motivo?' · '+esc(x.motivo):'')+'</small></div>').join('');waitRows=wait;
 el('wait-staff-list').innerHTML=waitRows.length?waitRows.map(x=>'<article class="vf24-list-row"><div><b>'+esc(x.nome)+'</b><small>'+esc(x.servico)+' · '+esc(x.profissional.split(' ')[0])+'</small><small>'+fmtDay(x.dia)+' · '+esc(x.preferencia)+' · '+(x.estado==='contatado'?'Contatada':'Aguardando')+'</small><div class="vf24-actions"><button class="secondary" data-waitact="notify" data-waitid="'+x.id+'">Ver vaga e avisar</button><button class="secondary" data-waitact="contact" data-waitid="'+x.id+'">Marcar contatada</button><button class="text-action" data-waitact="close" data-waitid="'+x.id+'">Encerrar</button></div></div></article>').join(''):'<p class="muted">Nenhuma cliente aguardando vaga.</p>';
 }catch(e){if(run===dayRun)say('wait-staff-msg',e.message)}
}
el('refresh-wait').onclick=()=>day(el('day').value,professional||el('professional').value);
el('wait-staff-list').onclick=async e=>{const b=e.target.closest('[data-waitact]'),r=b&&waitRows.find(x=>x.id===b.dataset.waitid);if(!r)return;b.disabled=true;try{
 if(b.dataset.waitact==='notify'){const result=await apiStaff('staff_availability',{service_id:r.servico_id,date:r.dia});const avail=result.slots.filter(t=>r.preferencia==='Qualquer horário'||(r.preferencia==='Manhã'?t<'13:00':t>='13:00'));if(!avail.length){say('wait-staff-msg','Ainda não há vagas correspondentes à preferência da cliente.');return}const url=phoneLink(r.telefone,'Olá, '+r.nome.split(' ')[0]+'! 💅 Abriu um horário para '+r.servico+' com '+r.profissional+' em '+fmtDay(r.dia)+' às '+avail.join(', ')+'. Quer agendar? A vaga depende da disponibilidade no momento da reserva.');say('wait-staff-msg','Mensagem pronta. Após enviar, marque como contatada.');makeLink('wait-staff-msg',url,'Abrir WhatsApp');location.assign(url);return}
 if(b.dataset.waitact==='close'&&!await window.VFControls.confirm('Encerrar esta solicitação de lista de espera?'))return;const rows=await request('/rest/v1/espaco_espera?'+q({id:'eq.'+r.id}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({estado:b.dataset.waitact==='close'?'encerrado':'contatado'})});if(!rows.length)throw Error('Sem autorização.');say('wait-staff-msg','Lista atualizada.');await day(el('day').value,professional||el('professional').value)
 }catch(e){say('wait-staff-msg',e.message)}finally{b.disabled=false}};
let currentClient=null,clientSeq=0;
async function client(c){
 currentClient=c;const run=++clientSeq;el('vf24-client-private').hidden=false;const f=el('client-note-form');f.elements.note.value='';f.elements.note.disabled=true;f.querySelector('button').disabled=true;say('client-note-msg','Consultando…');
 try{const rows=await request('/rest/v1/espaco_anotacoes?'+q({cliente_id:'eq.'+c.id,select:'texto'}));if(run!==clientSeq)return;f.elements.note.value=rows[0]?.texto||'';f.elements.note.disabled=false;f.querySelector('button').disabled=false;say('client-note-msg','')}catch(e){if(run===clientSeq)say('client-note-msg',e.message)}
 await points(c,run);
}
el('client-note-form').onsubmit=async e=>{e.preventDefault();const c=currentClient,f=e.target,b=f.querySelector('button');if(!c||el('vf24-client-private').hidden)return;b.disabled=true;try{await request('/rest/v1/espaco_anotacoes?on_conflict=cliente_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify({cliente_id:c.id,profissional:c.profissional,texto:f.elements.note.value,atualizado_em:new Date().toISOString()})});say('client-note-msg','Anotação salva.')}catch(e){say('client-note-msg',e.message)}finally{b.disabled=false}};
async function points(c,run=clientSeq){
 const box=el('client-points');box.innerHTML='<p class="loading">Consultando fidelidade…</p>';try{const r=await apiStaff('staff_loyalty',{client_id:c.id});if(run!==clientSeq)return;const cfg=r.config,progress=Math.min(100,(r.points/Math.max(1,cfg.meta))*100);
 box.innerHTML='<h3>Fidelidade</h3><div class="vf24-loyalty"><b>'+r.points+' / '+cfg.meta+' pontos</b><div class="finance-share"><span style="width:'+progress+'%"></span></div><small>'+r.visits+' atendimentos concluídos · '+(cfg.ativo?esc(cfg.beneficio):'Programa aguardando ativação')+'</small></div>'+(cfg.ativo&&r.points>=cfg.meta?'<button class="primary" id="redeem-loyalty">Registrar resgate</button>':'')+(r.redemptions?.length?'<p class="muted">'+r.redemptions.length+' benefício(s) já resgatado(s).</p>':'');
 const b=el('redeem-loyalty');if(b)b.onclick=async()=>{if(!await window.VFControls.confirm('Registrar o resgate do benefício '+cfg.beneficio+'? Serão utilizados '+cfg.meta+' pontos.'))return;b.disabled=true;try{await apiStaff('staff_loyalty',{client_id:c.id,redeem:true});await points(c,run)}catch(e){b.disabled=false;box.append(document.createTextNode(e.message))}}
 }catch(e){if(run===clientSeq)box.textContent=e.message}
}
let financeToken=0,lastExpenseRows=[],lastFinance=null;
const ef=el('expense-form');
el('expense-toggle').onclick=()=>{ef.hidden=!ef.hidden;if(!ef.hidden){ef.elements.date.value=today();ef.elements.date.max=today();ef.elements.pro.value=professional||el('finance-pro').value||'Espaço';ef.elements.description.focus()}};
ef.onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');if(!f.elements.date.value||Number(f.elements.amount.value)<=0)return;b.disabled=true;
 try{await request('/rest/v1/espaco_despesas',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({profissional:professional||f.elements.pro.value,descricao:f.elements.description.value.trim(),categoria:f.elements.category.value,valor:Number(f.elements.amount.value),dia:f.elements.date.value})});say('expense-msg','Despesa registrada.');f.reset();f.hidden=true;await loadFinance()}catch(e){say('expense-msg',e.message)}finally{b.disabled=false}
};
el('expense-list').onclick=async e=>{const b=e.target.closest('[data-delete-expense]');if(!b||!await window.VFControls.confirm('Excluir esta despesa registrada?'))return;b.disabled=true;try{const rows=await request('/rest/v1/espaco_despesas?'+q({id:'eq.'+b.dataset.deleteExpense}),{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows.length)throw Error('Sem permissão ou despesa não localizada.');say('expense-msg','Despesa removida.');await loadFinance()}catch(e){say('expense-msg',e.message);b.disabled=false}};
function sum(rows){return rows.reduce((s,x)=>s+Math.round(Number(x.valor)*100),0)/100}
function occupancy(appointments,days,intervals,from,to,pro){
 const list=pro?[pro]:PROS;let capacity=0;
 // Reference capacity: the 90/45-minute schedules approved for both professionals.
 const end=to<today()?to:today();
 for(let d=from;d<=end;d=addDate(d,1)){const dow=calendarDate(d).getUTCDay();if(dow<2||dow>6)continue;
  for(const person of list){
   if(days.some(x=>x.dia===d&&x.profissional===person))continue;
   const periods=person===PROS[0]?[[420,690],[780,1140]]:[[420,645],[780,1095]];
   for(const [a,b] of periods){const occupied=new Set();for(const x of intervals.filter(x=>x.profissional===person&&dayLocal(x.inicio)===d)){
    const lo=Number(format(x.inicio).slice(0,2))*60+Number(format(x.inicio).slice(3)),hi=Number(format(x.fim).slice(0,2))*60+Number(format(x.fim).slice(3));
    for(let m=Math.max(a,lo);m<Math.min(b,hi);m++)occupied.add(m)
   }capacity+=b-a-occupied.size}
  }
 }
 const booked=appointments.filter(x=>x.status!=='cancelado'&&dayLocal(x.inicio)<=end).reduce((s,x)=>s+Number(x.duracao_min),0);
 return capacity?Math.min(100,Math.round(booked/capacity*100)):null;
}
async function finance(rows,p,period){
 const run=++financeToken,from=period.from,to=period.to,until=addDate(to,1),filter=p?{profissional:'eq.'+p}:{};lastFinance={rows,p,period};
 el('expense-summary').innerHTML='<p class="loading">Consultando despesas…</p>';el('vf24-indicators').innerHTML='<p class="loading">Calculando indicadores…</p>';el('expense-list').replaceChildren();
 try{
 const expenses=await allRows('espaco_despesas',{select:'id,profissional,descricao,categoria,valor,dia',and:'(dia.gte.'+from+',dia.lte.'+to+')',...filter,order:'dia.desc,id.asc'});if(run!==financeToken)return;
 lastExpenseRows=expenses;const gross=sum(rows),cost=sum(expenses);el('expense-summary').innerHTML='<div class="vf24-metrics"><div><small>Despesas registradas</small><b>'+esc(money(cost))+'</b></div><div><small>Resultado após despesas</small><b class="'+(gross-cost<0?'vf24-negative':'vf24-positive')+'">'+esc(money(gross-cost))+'</b></div></div><p class="muted">Recebimentos menos despesas lançadas no período. Não inclui custos não registrados.</p>';
 el('expense-list').innerHTML=expenses.length?expenses.map(x=>'<article class="vf24-list-row"><div><b>'+esc(x.descricao)+'</b><small>'+esc(x.categoria)+' · '+esc(x.profissional)+' · '+fmtDay(x.dia)+'</small></div><div><b>'+esc(money(x.valor))+'</b><button class="text-action" data-delete-expense="'+x.id+'">Excluir</button></div></article>').join(''):'<p class="muted">Nenhuma despesa registrada no período.</p>';
 }catch(e){if(run===financeToken)say('expense-msg',e.message)}
 try{
 const d=calendarDate(to.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()-5);const chartFrom=isoDay(d),months=Array.from({length:6},(_,i)=>{const x=calendarDate(chartFrom);x.setUTCMonth(x.getUTCMonth()+i);return isoDay(x).slice(0,7)});
 const [appts,news,blocks,intervals,history]=await Promise.all([
 allRows('espaco_agendamentos',{select:'id,profissional,servico,inicio,status,duracao_min,faltou_em',and:'(inicio.gte.'+dt(from,'00:00')+',inicio.lt.'+dt(until,'00:00')+')',...filter,order:'inicio.asc,id.asc'}),
 allRows('espaco_clientes',{select:'id,telefone,profissional',and:'(criado_em.gte.'+dt(from,'00:00')+',criado_em.lt.'+dt(until,'00:00')+')',...filter,order:'id.asc'}),
 allRows('espaco_bloqueios',{select:'profissional,dia',and:'(dia.gte.'+from+',dia.lte.'+to+')',...filter,order:'dia.asc,profissional.asc'}),
 allRows('espaco_intervalos',{select:'profissional,inicio,fim',and:'(inicio.gte.'+dt(from,'00:00')+',inicio.lt.'+dt(until,'00:00')+')',...filter,order:'inicio.asc,id.asc'}),
 allRows('espaco_recebimentos',{select:'valor,profissional,recebido_em',and:'(recebido_em.gte.'+dt(chartFrom,'00:00')+',recebido_em.lt.'+dt(until,'00:00')+')',...filter,order:'recebido_em.asc,agendamento_id.asc'})
 ]);if(run!==financeToken)return;
 const completed=appts.filter(x=>x.status==='concluido').length,absences=appts.filter(x=>x.faltou_em).length,occup=occupancy(appts,blocks,intervals,from,to,p),newCount=new Set(news.map(x=>x.telefone)).size;
 const values=months.map(m=>sum(history.filter(x=>dayLocal(x.recebido_em).slice(0,7)===m))),max=Math.max(1,...values);
 const labels=months.map(m=>new Intl.DateTimeFormat('pt-BR',{month:'short',timeZone:'UTC'}).format(calendarDate(m+'-01')).replace('.',''));
 const gross=sum(rows),v=sum(rows.filter(x=>x.profissional===PROS[0])),share=gross?100*v/gross:0;
 const serviceMap=new Map();for(const x of rows){const nm=x.espaco_agendamentos?.servico||'Outros';serviceMap.set(nm,(serviceMap.get(nm)||0)+Number(x.valor))}
 const top=[...serviceMap.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);
 el('vf24-indicators').innerHTML='<section class="vf24-card"><h3>Indicadores do período</h3><div class="vf24-metrics"><div><small>Atendimentos concluídos</small><b>'+completed+'</b></div><div><small>Novas clientes</small><b>'+newCount+'</b></div><div><small>Não compareceram</small><b>'+absences+'</b></div><div><small>Ocupação estimada</small><b>'+(occup===null?'—':occup+'%')+'</b></div></div><p class="muted">Ocupação pelos minutos reservados até hoje, sobre a capacidade de referência, descontando folgas e bloqueios.</p></section>'+
 (staffOnly()&&!p?'<section class="vf24-card"><h3>Receita por profissional</h3><div class="vf24-donut-row"><div class="vf24-donut" style="--share:'+share.toFixed(2)+'%;--donut-fill:'+(gross?'#82564f':'#e7ddd5')+'"><div><small>Total</small><b>'+esc(money(gross))+'</b></div></div><div><p><i class="vf24-dot"></i> Vanessa <b>'+esc(money(v))+'</b></p><p><i class="vf24-dot fabiana"></i> Fabiana <b>'+esc(money(gross-v))+'</b></p></div></div></section>':'')+
 '<section class="vf24-card"><h3>Evolução dos recebimentos</h3><p class="muted">Últimos seis meses até o período selecionado</p><div class="vf24-bars">'+values.map((v,i)=>'<div class="vf24-bar"><small>'+esc(money(v))+'</small><div><span style="height:'+Math.max(v?4:0,100*v/max)+'%"></span></div><b>'+esc(labels[i])+'</b></div>').join('')+'</div></section>'+
 '<section class="vf24-card"><h3>Serviços com maior receita</h3>'+(top.length?top.map(([n,v])=>'<article class="vf24-list-row"><b>'+esc(n)+'</b><strong>'+esc(money(v))+'</strong></article>').join(''):'<p class="muted">Sem recebimentos neste período.</p>')+'</section>'
 }catch(e){if(run===financeToken)el('vf24-indicators').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
window.VFStaff={openManual,setup,action,withCode,settings,day,client,finance};
})();

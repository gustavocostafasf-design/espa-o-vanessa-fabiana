'use strict';
const BASE='https://oposzcwhxiuglavwaqza.supabase.co',KEY='sb_publishable_77dt2mdt430ZqjTfoACJQA_NT9S9v01';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let session=null,role=null,user=null,professional=null,loading=false,tab='appointments';
let businessSettings={endereco:'',mapa_url:''},referenceServices=[];
const saved=()=>window.VFSession.read();
const put=(s,keep)=>{session=window.VFSession.write(s,keep);return session};
const message=(id,t)=>{$(id).textContent=t;$(id).classList.toggle('notice',!!t)};
const q=o=>new URLSearchParams(o).toString();
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const format=t=>new Date(t).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
async function request(path,opts={},auth=true){if(auth&&session)session=await window.VFSession.fresh(session,token=>request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:token})},false));const headers={apikey:KEY,'Content-Type':'application/json',...opts.headers};if(auth&&session?.access_token)headers.Authorization='Bearer '+session.access_token;const res=await fetch(BASE+path,{...opts,headers});let data;try{data=await res.json()}catch{data=null}if(!res.ok){const code=data?.code||data?.error_code;throw Error((code==='invalid_credentials'||/invalid login credentials/i.test(data?.message||data?.msg||data?.error_description||data?.error||''))?'E-mail ou senha incorretos.':code==='over_email_send_rate_limit'?'Limite de envio atingido. Tente mais tarde.':code==='email_not_confirmed'?'Confirme seu e-mail antes de entrar.':data?.message||data?.msg||data?.error_description||data?.error||'Não foi possível completar a operação.')}return data}
const PORTAL=document.body.dataset.portal||'';
const PORTAL_NAMES={gustavo:'Gustavo',vanessa:'Vanessa',fabiana:'Fabiana'};
async function resolveIdentity(){
 user=await request('/auth/v1/user');
 const admins=await request('/rest/v1/espaco_admins?'+q({select:'perfil',user_id:'eq.'+user.id}));
 role=admins[0]?.perfil;
 if(!['superadmin','administrador'].includes(role))throw Error('Esta conta não tem autorização administrativa.');
 professional=role==='superadmin'?null:(await request('/rest/v1/espaco_servicos?select=profissional&limit=1'))[0]?.profissional||null;
 const identity=role==='superadmin'?'gustavo':professional==='Vanessa Figueiredo'?'vanessa':professional==='Fabiana dos Santos'?'fabiana':null;
 if(!identity)throw Error('Esta conta não possui um perfil profissional autorizado.');
 if(PORTAL&&PORTAL!==identity)throw Error('Este link é exclusivo de '+PORTAL_NAMES[PORTAL]+'. Entre com a conta correspondente ao seu perfil.');
 return identity;
}
async function openPanel({animate=false}={}){const identity=await resolveIdentity();const opening=animate?window.VFIntro?.enter():window.VFIntro?.ready;if(!PORTAL){await opening;location.replace('./'+identity+'.html?v=24.0');return;}$('login-card').hidden=true;$('reset-card').hidden=true;$('panel').hidden=false;$('remember-current').checked=window.VFSession.remembered;$('business-settings').hidden=role!=='superadmin';$('team-settings').hidden=role!=='superadmin';$('settings-profile-name').textContent=professional||'Gustavo Costa';$('settings-profile-role').textContent=role==='superadmin'?'Superadministrador · Gestão completa':'Profissional · Agenda própria';$('settings-profile-email').textContent=user.email;$('block-pro-wrap').hidden=!!professional;if(professional)$('block-pro').value=professional;$('account-role').textContent=role==='superadmin'?'SUPERADMINISTRADOR':'ADMINISTRADORA';$('who').textContent=professional||user.email;$('users-tab').hidden=role!=='superadmin';$('registered-accounts').hidden=role!=='superadmin';$('finance-tab').hidden=false;$('finance-pro-wrap').hidden=role!=='superadmin';$('finance').classList.toggle('own-finance',role!=='superadmin');$('panel-title').textContent=role==='superadmin'?'Painel de gestão':'Minha agenda';$('finance-title').textContent=role==='superadmin'?'Faturamento e relatórios':'Meu faturamento';$('client-filter-wrap').hidden=role!=='superadmin';$('finance-month').value=today().slice(0,7);setMonth();$('professional').hidden=!!professional;if(professional)$('professional').value=professional;$('day').value=today();window.VFStaff?.setup();await Promise.all([switchTab(window.VFPreferences?.staffTab()||'appointments'),opening])}
$('login').onsubmit=async e=>{e.preventDefault();if(loading)return;loading=true;message('login-msg','Entrando…');const b=e.target.querySelector('button');b.disabled=true;try{const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})},false);put(data,$('remember-login').checked);$('password').value='';await openPanel({animate:true});message('login-msg','')}catch(e){put(null);message('login-msg',e.message)}finally{loading=false;b.disabled=false}};
$('forgot').onclick=async()=>{if(!$('email').reportValidity())return;$('forgot').disabled=true;try{await request('/auth/v1/recover?'+q({redirect_to:new URL('./agenda.html',location.href).href}),{method:'POST',body:JSON.stringify({email:$('email').value.trim()})},false);message('login-msg','Se o e-mail estiver cadastrado, confira sua caixa de entrada. Se não receber, contate o superadministrador.')}catch(e){message('login-msg',e.message)}finally{$('forgot').disabled=false}};
$('settings-logout').onclick=()=>$('logout').click();
$('logout').onclick=async()=>{try{await request('/auth/v1/logout',{method:'POST'})}catch{}put(null);location.assign("./agenda.html?v=24.0")};
async function resetPassword(value){if(value.length<10)throw Error('A senha deve conter ao menos 10 caracteres.');await request('/auth/v1/user',{method:'PUT',body:JSON.stringify({password:value})})}
$('reset').onsubmit=async e=>{e.preventDefault();try{await resetPassword($('new-password').value);$('new-password').value='';await openPanel();message('admin-msg','Senha alterada.')}catch(e){message('reset-msg',e.message)}};
$('remember-current').onchange=async e=>{const input=e.currentTarget;input.disabled=true;try{await request('/auth/v1/user');put(session,input.checked);input.checked=window.VFSession.remembered;message('admin-msg',input.checked?'Login lembrado neste aparelho.':'Login não será lembrado ao fechar o aplicativo.')}catch(err){input.checked=window.VFSession.remembered;message('admin-msg',err.message)}finally{input.disabled=false}};
$('change-password').onsubmit=async e=>{e.preventDefault();try{await resetPassword($('change-pass').value);$('change-pass').value='';message('admin-msg','Senha alterada.')}catch(e){message('admin-msg',e.message)}};
async function switchTab(t){if(!role||(t==='users'&&role!=='superadmin'))return;tab=t;for(const id of ['appointments','clients','finance','services','users','security'])$(id).hidden=id!==t;document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));message('admin-msg','');if(t==='appointments')await loadAppointments();if(t==='services')await loadServices();if(t==='users')await loadStaff();if(t==='clients')await loadClients();if(t==='finance')await loadFinance();if(t==='security')await Promise.all([loadBlocks(),role==='superadmin'?loadBusinessSettings():Promise.resolve(),window.VFStaff?.settings()])}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
/* Calendário mensal: usa datas locais de São Paulo, sem conversão de fuso nos dias. */
let calendarMonth='', calendarCounts=new Map(), calendarBlocks=new Map(), calendarKey='', calendarRun=0, appointmentRun=0;
const calendarDate=s=>new Date(s+'T12:00:00Z');
const isoDay=d=>d.toISOString().slice(0,10);
const monthLabel=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
const fullDayLabel=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
function drawCalendar(){
 const selected=$('day').value;if(!selected)return;
 calendarMonth=selected.slice(0,7);
 const first=calendarDate(calendarMonth+'-01'),last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
 $('calendar-month').textContent=monthLabel.format(first);
 $('selected-day-title').textContent=fullDayLabel.format(calendarDate(selected))+(calendarBlocks.get(selected)?.length?' · Folga/bloqueio':'');
 const selectedHoliday=window.VFHolidays?.name(selected)||'',note=$('calendar-holiday');
 if(note){note.hidden=!selectedHoliday;note.innerHTML=selectedHoliday?'<i class="vf-holiday-dot" aria-hidden="true"></i><span>'+esc(selectedHoliday)+'</span>':''}
 const now=today(),focus=document.activeElement?.dataset?.calendarDay;
 let cells=Array.from({length:first.getUTCDay()},()=>'<span class="calendar-empty" aria-hidden="true"></span>');
 for(let day=1;day<=last.getUTCDate();day++){
  const date=calendarMonth+'-'+String(day).padStart(2,'0'),weekday=(first.getUTCDay()+day-1)%7,count=calendarCounts.get(date)||0;
  const holiday=window.VFHolidays?.name(date)||'';
  const blocked=calendarBlocks.get(date)||[];
  const label=fullDayLabel.format(calendarDate(date))+(blocked.length?', folga: '+blocked.join(', '):'')+(holiday?', '+holiday:'')+(count?', '+count+' agendamento(s)':'');
  cells.push('<button type="button" class="calendar-day'+(date===selected?' selected':'')+(date===now?' is-today':'')+([0,1].includes(weekday)?' is-closed':'')+(holiday?' is-holiday':'')+(blocked.length?' is-blocked':'')+'" data-calendar-day="'+date+'" aria-label="'+esc(label)+'" aria-pressed="'+(date===selected)+'"'+(date===now?' aria-current="date"':'')+(holiday?' title="'+esc(holiday)+'"':'')+'><span>'+day+'</span><span class="calendar-marker">'+(count?count:'')+'</span>'+(holiday?'<span class="vf-holiday-dot" aria-hidden="true"></span>':'')+'</button>');
 }
 $('calendar-days').innerHTML=cells.join('');
 if(focus)$('calendar-days').querySelector('[data-calendar-day="'+focus+'"]')?.focus({preventScroll:true});
}
async function loadCalendarMonth(force=false){
 const selected=$('day').value;if(!selected)return;
 const month=selected.slice(0,7),p=professional||$('professional').value,key=month+'|'+p;
 if(!force&&calendarKey===key){drawCalendar();return}
 calendarKey=key;calendarCounts=new Map();calendarBlocks=new Map();drawCalendar();
 const run=++calendarRun;
 $('calendar-status').textContent='Consultando o mês…';
 const next=calendarDate(month+'-01');next.setUTCMonth(next.getUTCMonth()+1);
 const query={select:'inicio,status,id',and:'(inicio.gte.'+month+'-01T00:00:00-03:00,inicio.lt.'+isoDay(next)+'T00:00:00-03:00)',status:'neq.cancelado',order:'inicio.asc,id.asc'};
 if(p)query.profissional='eq.'+p;
 try{
  const bq={select:'dia,profissional',and:'(dia.gte.'+month+'-01,dia.lt.'+isoDay(next)+')',order:'dia.asc,profissional.asc'};if(p)bq.profissional='eq.'+p;
  const [rows,blocks]=await Promise.all([allRows('espaco_agendamentos',query),request('/rest/v1/espaco_bloqueios?'+q(bq))]);
  if(run!==calendarRun)return;
  for(const b of blocks)calendarBlocks.set(b.dia,[...(calendarBlocks.get(b.dia)||[]),b.profissional]);
  for(const r of rows){const day=dayLocal(r.inicio);calendarCounts.set(day,(calendarCounts.get(day)||0)+1)}
  drawCalendar();
  $('calendar-status').textContent=rows.length?rows.length+' agendamento(s) no mês · números nos dias':'Nenhum agendamento no mês';
  if(blocks.length)$('calendar-status').textContent+=' · '+blocks.length+' bloqueio(s)';
 }catch(e){if(run===calendarRun){calendarKey='';$('calendar-status').textContent='Não foi possível consultar o mês. Toque em Atualizar.'}}
}
function chooseCalendarDay(date){$('day').value=date;drawCalendar();loadAppointments(false)}
function shiftMonth(n){
 const selected=$('day').value||today(),d=calendarDate(selected.slice(0,7)+'-01');
 d.setUTCMonth(d.getUTCMonth()+n);
 const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
 d.setUTCDate(Math.min(Number(selected.slice(8)),end.getUTCDate()));
 chooseCalendarDay(isoDay(d));
}
$('calendar-days').onclick=e=>{const button=e.target.closest('[data-calendar-day]');if(button)chooseCalendarDay(button.dataset.calendarDay)};
$('day-prev').onclick=()=>shiftMonth(-1);$('day-next').onclick=()=>shiftMonth(1);
$('today').onclick=()=>chooseCalendarDay(today());
$('professional').onchange=()=>loadAppointments(true);
$('refresh').onclick=()=>loadAppointments(true);
async function loadMessageContext(){
 const [settings,services]=await Promise.allSettled([
  request('/rest/v1/espaco_configuracoes?select=endereco,mapa_url&id=eq.1'),
  request('/rest/v1/espaco_servicos?select=nome,profissional,preco&ativo=eq.true')
 ]);
 if(settings.status==='fulfilled'&&settings.value[0])businessSettings=settings.value[0];
 if(services.status==='fulfilled')referenceServices=services.value;
}
let blockRun=0;
async function loadBlocks(){
 if(!role)return;const run=++blockRun;
 const day=today(),end=new Date(day+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+365);
 $('block-date').min=day;$('block-date').max=end.toISOString().slice(0,10);
 if(!$('block-date').value||$('block-date').value<day)$('block-date').value=day;
 $('block-list').innerHTML='<p class="loading">Consultando folgas…</p>';
 const query={select:'profissional,dia',dia:'gte.'+day,order:'dia.asc,profissional.asc'};
 if(professional)query.profissional='eq.'+professional;
 try{const rows=await request('/rest/v1/espaco_bloqueios?'+q(query));if(run!==blockRun)return;
 $('block-list').innerHTML=rows.length?rows.map(r=>'<div class="vf-block-row"><div><b>'+esc(fullDayLabel.format(calendarDate(r.dia)))+'</b><small>'+esc(r.profissional)+'</small></div><button class="secondary" type="button" data-unblock-day="'+esc(r.dia)+'" data-unblock-pro="'+esc(r.profissional)+'">Liberar dia</button></div>').join(''):'<p class="muted">Nenhuma folga futura bloqueada.</p>';
 }catch(e){if(run===blockRun)$('block-list').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
$('block-form').onsubmit=async e=>{e.preventDefault();if(!role)return;
 const button=e.target.querySelector('button'),dia=$('block-date').value,pro=professional||$('block-pro').value;
 if(!PROS.includes(pro)||!dia||dia<today()){message('block-msg','Escolha uma profissional e uma data futura.');return}
 if(!confirm('Bloquear '+fullDayLabel.format(calendarDate(dia))+' para '+pro+'? Reservas já existentes serão preservadas.'))return;
 button.disabled=true;
 try{await request('/rest/v1/espaco_bloqueios',{method:'POST',headers:{Prefer:'return=representation,resolution=ignore-duplicates'},body:JSON.stringify({profissional:pro,dia})});message('block-msg','Dia bloqueado para novos agendamentos.');calendarKey='';await loadBlocks()}catch(err){message('block-msg',err.message)}finally{button.disabled=false}
};
$('block-list').onclick=async e=>{const b=e.target.closest('[data-unblock-day]');if(!b||!role)return;
 const pro=b.dataset.unblockPro,dia=b.dataset.unblockDay;if(professional&&professional!==pro)return;
 if(!confirm('Liberar este dia para novos agendamentos?'))return;b.disabled=true;
 try{const rows=await request('/rest/v1/espaco_bloqueios?'+q({profissional:'eq.'+pro,dia:'eq.'+dia}),{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows?.length)throw Error('Dia não encontrado ou sem permissão.');message('block-msg','Dia liberado.');calendarKey='';await loadBlocks()}catch(err){message('block-msg',err.message);b.disabled=false}
};
async function loadBusinessSettings(){
 try{const rows=await request('/rest/v1/espaco_configuracoes?select=endereco,mapa_url&id=eq.1');
 if(!rows[0])throw Error('Configuração de endereço indisponível.');
 businessSettings=rows[0];$('business-address').value=businessSettings.endereco||'';$('business-maps').value=businessSettings.mapa_url||'';message('business-msg','')
 }catch(e){message('business-msg',e.message)}
}
$('business-form').onsubmit=async e=>{
 e.preventDefault();if(role!=='superadmin')return;const btn=e.target.querySelector('button');btn.disabled=true;
 try{const endereco=$('business-address').value.trim(),mapa_url=$('business-maps').value.trim();if(!endereco||endereco.length>300)throw Error('Informe o endereço completo.');
 if(mapa_url&&!window.VFWhatsApp.mapIsValid(mapa_url))throw Error('Informe um link válido do Google Maps ou deixe em branco.');
 const rows=await request('/rest/v1/espaco_configuracoes?id=eq.1',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({endereco,mapa_url})});
 if(!rows[0])throw Error('Não foi possível salvar o endereço.');businessSettings=rows[0];message('business-msg','Endereço salvo. As próximas mensagens incluirão a localização.')
 }catch(err){message('business-msg',err.message)}finally{btn.disabled=false}
};
function operationalStatus(r){return r.faltou_em?'faltou':r.status==='concluido'?'concluido':r.inicio_atendimento_em&&r.status!=='cancelado'?'em_atendimento':r.status}
async function loadAppointments(refreshMonth=true){
 if(!$('day').value)return;const run=++appointmentRun;loadCalendarMonth(refreshMonth);$('selected-day-count').textContent='Consultando horários…';appointmentRows=[];for(const id of ['pending','confirmed','completed','cancelled','noshow-count'])$(id).textContent='—';
 const date=$('day').value,end=calendarDate(date);end.setUTCDate(end.getUTCDate()+1);const p=professional||$('professional').value;
 const query={select:'id,nome,telefone,profissional,servico,inicio,fim,status,duracao_min,valor_previsto,whatsapp_autorizado,inicio_atendimento_em,faltou_em,espaco_notificacoes(id,inicio,estado)',and:'(inicio.gte.'+date+'T00:00:00-03:00,inicio.lt.'+isoDay(end)+'T00:00:00-03:00)',order:'inicio.asc'};if(p)query.profissional='eq.'+p;
 $('items').innerHTML='<p class="loading">Carregando agenda…</p>';
 try{
 const [rows]=await Promise.all([request('/rest/v1/espaco_agendamentos?'+q(query)),loadMessageContext()]);
 if(run!==appointmentRun||date!==$('day').value||p!==(professional||$('professional').value))return;
 appointmentRows=rows;$('selected-day-count').textContent=rows.length===1?'1 agendamento':rows.length+' agendamentos';
 for(const [id,status] of [['pending','pendente'],['confirmed','confirmado'],['completed','concluido'],['cancelled','cancelado'],['noshow-count','faltou']])$(id).textContent=rows.filter(r=>operationalStatus(r)===status||(status==='confirmado'&&operationalStatus(r)==='em_atendimento')).length;
 $('items').innerHTML=rows.length?rows.map(r=>{
 const status=operationalStatus(r),active=['pendente','confirmado','em_atendimento'].includes(status),past=Date.parse(r.inicio)<=Date.now(),future=!past&&active;
 const controls=(status==='pendente'?'<button class="primary" data-id="'+r.id+'" data-status="confirmado">Confirmar e abrir WhatsApp ↗</button><button class="secondary" data-id="'+r.id+'" data-status="confirmado" data-no-whatsapp="1">Só confirmar</button>':'')+
 (active&&past&&!r.inicio_atendimento_em?'<button class="primary" data-id="'+r.id+'" data-vf-act="start">Iniciar atendimento</button><button class="secondary" data-id="'+r.id+'" data-vf-act="noshow">Não compareceu</button>':'')+
 (active&&past?'<button class="primary" data-id="'+r.id+'" data-complete="1">Concluir e registrar</button>':'')+
 (future&&!r.inicio_atendimento_em?'<button class="secondary" data-id="'+r.id+'" data-vf-act="reschedule">Reagendar</button><button class="secondary" data-id="'+r.id+'" data-status="cancelado">Cancelar</button>':'')+
 (future&&r.whatsapp_autorizado?'<button class="secondary" data-id="'+r.id+'" data-vf-act="remind">Lembrete WhatsApp ↗</button>':'')+
 '<button class="secondary" data-id="'+r.id+'" data-vf-act="code">Código da reserva</button>';
 return '<article class="appointment vf24-timeline"><div class="vf24-time"><b>'+format(r.inicio)+'</b><small>'+format(r.fim)+'</small></div><div class="vf24-timeline-body"><span class="vf24-badge '+esc(status)+'">'+esc(statusLabel(status))+'</span><h3>'+esc(r.nome)+'</h3><p>'+esc(r.servico)+' · '+esc(r.profissional.split(' ')[0])+'</p><p class="muted"><a href="https://wa.me/'+esc(r.telefone.length===11||r.telefone.length===10?'55'+r.telefone:r.telefone)+'" target="_blank" rel="noopener">WhatsApp '+esc(r.telefone)+' ↗</a></p>'+notificationView(r)+'<div class="actions">'+controls+'</div></div></article>'
 }).join(''):'<p class="loading">Nenhum agendamento neste dia.</p>';
 window.VFStaff?.day(date,p);
 }catch(e){if(run!==appointmentRun)return;$('selected-day-count').textContent='Não foi possível carregar a agenda';$('items').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
$('items').onclick=async e=>{const b=e.target.closest('button[data-id]');if(!b)return;if(b.dataset.vfAct){await window.VFStaff?.action(b);return}if(b.dataset.copyMessage){const r=appointmentRows.find(x=>x.id===b.dataset.id);if(r?.status==='confirmado'&&r.whatsapp_autorizado)await copyConfirmation(await window.VFStaff?.withCode(confirmationLink(r),r.id)||confirmationLink(r),b);return}if(b.dataset.complete){openComplete(b.dataset.id);return}if(b.dataset.status==='confirmado'||b.dataset.notify){await confirmBooking(b);return}let patch={};if(b.dataset.reschedule){const date=prompt('Nova data (AAAA-MM-DD)', $('day').value);if(!date)return;const time=prompt('Novo horário (HH:MM)');if(!time)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)||!Number.isFinite(Date.parse(date+'T'+time+':00-03:00'))||Date.parse(date+'T'+time+':00-03:00')<=Date.now()){message('admin-msg','Escolha uma data e horário futuro válidos.');return}patch.inicio=date+'T'+time+':00-03:00';patch.status='pendente'}else{if(b.dataset.status==='cancelado'&&!confirm('Cancelar este agendamento?'))return;patch.status=b.dataset.status}b.disabled=true;try{const result=await request('/rest/v1/espaco_agendamentos?'+q({id:'eq.'+b.dataset.id}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(patch)});if(!result.length)throw Error('Não foi possível modificar este agendamento.');message('admin-msg','Agendamento atualizado.');await loadAppointments()}catch(e){message('admin-msg',e.message.includes('espaco_sem_sobreposicao')?'Este horário já está ocupado.':e.message);b.disabled=false}};
async function loadServices(){try{const rows=await request('/rest/v1/espaco_servicos?'+q({select:'*',order:'ordem.asc'}));$('service-admin').innerHTML=rows.map(s=>'<form class="admin-service" data-service="'+esc(s.id)+'"><b>'+esc(s.nome)+'<small class="muted" style="display:block">'+esc(s.profissional)+'</small></b><label class="muted">Minutos<input name="duration" type="number" min="5" max="660" required value="'+s.duracao_min+'"></label><label class="muted">R$<input name="price" type="number" min="0" step=".01" value="'+(s.preco??'')+'" placeholder="—"></label><label class="muted"><input type="checkbox" name="active" '+(s.ativo?'checked':'')+'> Ativo</label><button class="secondary" type="submit">Salvar</button></form>').join('')}catch(e){$('service-admin').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}}
$('service-admin').onsubmit=async e=>{e.preventDefault();const f=e.target;if(!f.dataset.service)return;const data=new FormData(f);const button=f.querySelector('button');button.disabled=true;try{const rows=await request('/rest/v1/espaco_servicos?'+q({id:'eq.'+f.dataset.service}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({duracao_min:Number(data.get('duration')),preco:data.get('price')===''?null:Number(data.get('price')),ativo:data.has('active')})});if(!rows.length)throw Error('Sem autorização para este serviço.');message('admin-msg','Serviço atualizado.')}catch(e){message('admin-msg',e.message)}finally{button.disabled=false}};
async function loadStaff(){try{const data=await request('/functions/v1/espaco-admin-v4',{method:'POST',body:JSON.stringify({action:'list'})});$('staff').innerHTML=data.staff.map(s=>'<div class="appointment"><div><b>'+esc(s.name)+'</b><p>'+esc(s.email)+'</p><small>'+ (s.exists?'Conta criada':'Aguardando criação da conta')+'</small></div><button class="secondary" data-staff="'+esc(s.email)+'" '+''+'> '+(s.exists?'Gerar novo acesso':'Criar acesso')+'</button></div>').join('')}catch(e){message('staff-msg',e.message)}}
$('staff').onclick=async e=>{const btn=e.target.closest('[data-staff]');if(!btn)return;btn.disabled=true;try{const result=await request('/functions/v1/espaco-admin-v4',{method:'POST',body:JSON.stringify({action:'setup_link',email:btn.dataset.staff})});$('staff-msg').replaceChildren();const text=document.createElement('p');text.textContent='Link de uso único para '+result.email+'. Envie somente para ela, antes de expirar.';const link=document.createElement('input');link.value=result.link;link.readOnly=true;link.style.width='100%';link.setAttribute('aria-label','Link privado de acesso');link.onclick=()=>link.select();const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copiar link';copy.onclick=async()=>{try{await navigator.clipboard.writeText(result.link);copy.textContent='Copiado!'}catch{link.select()}};$('staff-msg').append(text,link,copy);$('staff-msg').classList.add('notice');await loadStaff()}catch(e){message('staff-msg',e.message);btn.disabled=false}};
/* Novas áreas de gestão são inicializadas antes da recuperação de sessão. */
const PROS=['Vanessa Figueiredo','Fabiana dos Santos'];
const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dayLocal=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
const fmtDay=s=>String(s).slice(0,10).split('-').reverse().join('/');
const statusLabel=s=>({pendente:'PENDENTE',confirmado:'CONFIRMADO',cancelado:'CANCELADO',concluido:'CONCLUÍDO',em_atendimento:'EM ATENDIMENTO',faltou:'NÃO COMPARECEU'}[s]||s);
async function allRows(table,params){
 const out=[];let offset=0;
 for(;;){const rows=await request('/rest/v1/'+table+'?'+q({...params,limit:'500',offset:String(offset)}));if(!Array.isArray(rows))throw Error('Resposta inválida.');out.push(...rows);if(rows.length<500)return out;offset+=500}
}
let appointmentRows=[],completing=null,clients=[],registered=[],clientRun=0,historyRun=0,financeRows=[],financeLoaded=null,financeRun=0;
function openComplete(id){
 const a=appointmentRows.find(r=>r.id===id);if(!a||['cancelado','concluido'].includes(a.status))return;
 completing=id;const f=$('complete-form');f.reset();$('complete-info').innerHTML='<b>'+esc(a.nome)+'</b><p>'+esc(a.servico)+'</p><p>'+esc(a.profissional)+' · '+fmtDay(dayLocal(a.inicio))+' às '+format(a.inicio)+'</p>';
 f.elements.date.value=today();f.elements.date.min=dayLocal(a.inicio);f.elements.date.max=today();message('complete-msg','');$('complete-dialog').showModal();
}
$('complete-close').onclick=()=>$('complete-dialog').close();
$('complete-dialog').addEventListener('close',()=>{completing=null});
$('complete-form').elements.method.onchange=()=>{const f=$('complete-form');if(f.elements.method.value==='Cortesia')f.elements.amount.value='0'};
$('complete-form').onsubmit=async e=>{
 e.preventDefault();if(!completing)return;const f=e.target,btn=f.querySelector('[type=submit]'),amount=Number(f.elements.amount.value),method=f.elements.method.value,date=f.elements.date.value;
 if(!f.elements.amount.value||!Number.isFinite(amount)||amount<0||(amount===0)!==(method==='Cortesia')){message('complete-msg','Informe o valor recebido. Use Cortesia somente para valor zero.');return}
 btn.disabled=true;message('complete-msg','Registrando…');
 try{await request('/functions/v1/espaco-gestao-v5',{method:'POST',body:JSON.stringify({action:'complete',id:completing,amount,method,date})});$('complete-dialog').close();message('admin-msg','Atendimento concluído e recebimento registrado.');financeLoaded=null;await loadAppointments()}catch(e){message('complete-msg',e.message)}finally{btn.disabled=false}
};
async function loadClients(){
 const run=++clientRun;$('client-list').innerHTML='<p class="loading">Carregando clientes…</p>';$('client-history').hidden=true;
 try{clients=await allRows('espaco_clientes',{select:'id,profissional,nome,telefone',order:'nome.asc,id.asc'});if(run!==clientRun)return;renderClients();if(role==='superadmin')loadRegistered(run)}catch(e){if(run===clientRun)$('client-list').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
const notifyNames={pendente:'WhatsApp: mensagem pronta para envio manual',aguardando_configuracao:'WhatsApp: mensagem pronta para envio manual',falhou:'WhatsApp: mensagem pronta para envio manual',manual:'Mensagem pronta. Toque em Enviar no WhatsApp.',sem_abertura:'Agendamento salvo sem abrir o WhatsApp.',manual_profissional:'WhatsApp: confirmação disponível para a profissional.',enviando:'WhatsApp: verificar envio anterior',aceito:'WhatsApp: mensagem anteriormente aceita',verificar:'WhatsApp: verificar resultado do envio anterior',obsoleto:'WhatsApp: horário alterado',sem_consentimento:'WhatsApp: autorização de contato necessária.',telefone_invalido:'WhatsApp: confira o telefone da cliente.'};
function notificationFeedback(state){return 'Agendamento confirmado. '+(notifyNames[state]||'Confira a situação do WhatsApp na agenda.')}
function confirmationLink(r){
 const reference=referenceServices.find(s=>s.profissional===r.profissional&&s.nome===r.servico)?.preco??null;
 return window.VFWhatsApp.link(r,businessSettings,reference);
}
function validWhatsAppLink(url){try{const u=new URL(url),text=u.searchParams.get('text');return u.origin==='https://api.whatsapp.com'&&u.pathname==='/send'&&/^55[1-9][0-9]{9,10}$/.test(u.searchParams.get('phone')||'')&&!!text&&!text.includes(String.fromCodePoint(0xFFFD))}catch{return false}}
async function copyConfirmation(url,button){
 if(!validWhatsAppLink(url))return;
 const text=new URL(url).searchParams.get('text');
 try{await navigator.clipboard.writeText(text);button.textContent='Mensagem copiada!'}catch{
  // Fallback for browsers that restrict clipboard access.
  const box=document.createElement('textarea');box.value=text;box.readOnly=true;box.setAttribute('aria-label','Mensagem de confirmação');box.style.width='100%';box.rows=8;button.after(box);box.focus();box.select();
  try{if(document.execCommand('copy')){button.textContent='Mensagem copiada!';box.remove();return}}catch{}
  button.textContent='Selecione e copie a mensagem';
 }
}
async function confirmBooking(b){
 const r=appointmentRows.find(x=>x.id===b.dataset.id);if(!r)return;
 const launch=!b.dataset.noWhatsapp;
 let otherConsent=false;
 if(launch&&!r.whatsapp_autorizado){
  otherConsent=confirm('A cliente não marcou a autorização de WhatsApp no agendamento. Ela autorizou receber a confirmação por WhatsApp por outro meio? Se não, escolha Só confirmar.');
  if(!otherConsent)return;
 }
 b.disabled=true;
 try{
  const result=await request('/functions/v1/espaco-confirmar-v12',{method:'POST',body:JSON.stringify({action:b.dataset.notify?'prepare':'confirm',id:b.dataset.id,open_whatsapp:launch,contato_autorizado:otherConsent})});
  message('admin-msg',notificationFeedback(result.notification));
  if(launch&&validWhatsAppLink(result.whatsapp_url)){
   result.whatsapp_url=await window.VFStaff?.withCode(result.whatsapp_url,r.id)||result.whatsapp_url;
   // Keep a real click-to-chat link visible in case a mobile browser blocks the redirect.
   const fallback=document.createElement('a');fallback.className='secondary';fallback.href=result.whatsapp_url;fallback.textContent='Abrir conversa da cliente ↗';const copy=document.createElement('button');copy.className='secondary';copy.type='button';copy.textContent='Copiar mensagem';copy.onclick=()=>copyConfirmation(result.whatsapp_url,copy);
   $('admin-msg').append(document.createTextNode(' '),fallback,document.createTextNode(' '),copy);
   // Redirect the current tab immediately after the database confirms the booking.
   // Do not use an asynchronous popup. It is commonly blocked by iOS browsers.
   try{location.assign(result.whatsapp_url)}catch{}
   loadAppointments();
  }else await loadAppointments();
 }catch(e){message('admin-msg',e.message);b.disabled=false}
}
function notificationView(r){
 if(r.status!=='confirmado')return '';
 const n=(r.espaco_notificacoes||[]).find(x=>Date.parse(x.inicio)===Date.parse(r.inicio)),state=n?.estado||'pendente';
 const manual=['pendente','aguardando_configuracao','falhou'].includes(state);
 if(!manual)return '<p class="notify-state">'+esc(notifyNames[state]||state)+'</p>';
 const url=confirmationLink(r);
 if(!url)return '<p class="notify-state">WhatsApp: confira o telefone da cliente.</p>';
 if(!r.whatsapp_autorizado)return '<p class="notify-state">WhatsApp: confirme a autorização de contato da cliente.</p><div class="actions"><button class="secondary" data-id="'+esc(r.id)+'" data-notify="1">Abrir mensagem no WhatsApp ↗</button></div>';
 return '<p class="notify-state">WhatsApp: mensagem pronta para envio manual.</p><div class="actions"><button type="button" class="secondary" data-id="'+esc(r.id)+'" data-notify="1">Abrir mensagem no WhatsApp ↗</button><button type="button" class="secondary" data-id="'+esc(r.id)+'" data-copy-message="1">Copiar mensagem</button></div>';
}
async function loadRegistered(run){
 if(role!=='superadmin')return;$('registered-list').innerHTML='<p class="loading">Carregando contas…</p>';
 try{const rows=await allRows('espaco_perfis_clientes',{select:'user_id,nome,telefone,email,criado_em',order:'nome.asc,user_id.asc'});if(run!==clientRun)return;registered=rows;renderRegistered()}catch(e){if(run===clientRun)$('registered-list').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
function renderRegistered(){
 if(role!=='superadmin')return;const search=norm($('registered-search').value.trim()),digits=search.replace(/\D/g,'');
 const rows=registered.filter(c=>!search||norm(c.nome).includes(search)||norm(c.email).includes(search)||(digits&&c.telefone.includes(digits)));
 $('registered-count').textContent=registered.length+' conta(s)';
 $('registered-list').innerHTML=rows.length?rows.map(c=>'<article class="appointment"><div><b>'+esc(c.nome)+'</b><p>'+esc(c.email)+'</p><p class="muted">'+esc(c.telefone)+'</p></div><button class="secondary" data-account-client="'+esc(c.user_id)+'">Histórico completo</button></article>').join(''):'<p class="loading">Nenhuma conta cadastrada encontrada.</p>';
}
$('registered-search').oninput=renderRegistered;
$('registered-list').onclick=async e=>{
 const b=e.target.closest('[data-account-client]');if(!b||role!=='superadmin')return;const c=registered.find(x=>x.user_id===b.dataset.accountClient);if(!c)return;
 const run=++historyRun;$('client-history').hidden=false;$('vf24-client-private').hidden=true;$('history-title').textContent=c.nome+' · Histórico completo';$('history-list').innerHTML='<p class="loading">Carregando histórico…</p>';$('client-history').scrollIntoView({behavior:'smooth',block:'start'});
 try{const rows=await allRows('espaco_agendamentos',{select:'id,servico,profissional,inicio,fim,status,valor_previsto',cliente_usuario_id:'eq.'+c.user_id,order:'inicio.desc,id.asc'});if(run!==historyRun)return;$('history-list').innerHTML=rows.length?rows.map(r=>'<article class="appointment"><div><b>'+esc(r.servico)+'</b><p>'+esc(r.profissional)+' · '+fmtDay(dayLocal(r.inicio))+' · '+format(r.inicio)+'</p><p class="muted">'+(r.valor_previsto==null?'Valor a consultar':esc(money(r.valor_previsto)))+'</p></div><span class="muted">'+esc(statusLabel(operationalStatus(r)))+'</span></article>').join(''):'<p class="loading">Esta conta ainda não possui agendamentos.</p>'}catch(e){if(run===historyRun)$('history-list').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
};
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function renderClients(){
 const filter=professional||$('client-filter').value,search=norm($('client-search').value.trim()),digits=search.replace(/\D/g,'');const rows=clients.filter(c=>(!filter||c.profissional===filter)&&(!search||norm(c.nome).includes(search)||(digits&&c.telefone.includes(digits))));
 const groups=(filter?[filter]:PROS).map(p=>{const list=rows.filter(c=>c.profissional===p);return '<section class="client-group"><div class="section-heading"><h3>'+esc(p)+'</h3><span class="muted">'+list.length+' cliente(s)</span></div>'+(list.length?list.map(c=>'<article class="appointment"><div><b>'+esc(c.nome)+'</b><p class="muted">'+esc(c.telefone)+'</p></div><div class="actions"><a class="secondary" href="https://wa.me/'+esc(c.telefone.replace(/\D/g,''))+'" target="_blank" rel="noopener">WhatsApp</a><button class="secondary" data-client="'+esc(c.id)+'">Histórico</button></div></article>').join(''):'<p class="loading">Nenhuma cliente encontrada.</p>')+'</section>'});
 $('client-list').innerHTML=groups.join('');
}
$('client-search').oninput=renderClients;$('client-filter').onchange=()=>{$('client-history').hidden=true;renderClients()};
$('close-history').onclick=()=>{historyRun++;$('client-history').hidden=true};
$('client-list').onclick=async e=>{
 const b=e.target.closest('[data-client]');if(!b)return;const c=clients.find(c=>c.id===b.dataset.client);if(!c)return;
 const run=++historyRun;$('client-history').hidden=false;window.VFStaff?.client(c);$('history-title').textContent=c.nome+' · '+c.profissional;$('history-list').innerHTML='<p class="loading">Carregando histórico…</p>';$('client-history').scrollIntoView({behavior:'smooth',block:'start'});
 try{const rows=await allRows('espaco_agendamentos',{select:'id,servico,inicio,fim,status,inicio_atendimento_em,faltou_em',cliente_id:'eq.'+c.id,order:'inicio.desc,id.asc'});if(run!==historyRun)return;$('history-list').innerHTML=rows.length?rows.map(r=>'<article class="appointment"><div><b>'+esc(r.servico)+'</b><p>'+fmtDay(dayLocal(r.inicio))+' · '+format(r.inicio)+'</p></div><span class="muted">'+esc(statusLabel(operationalStatus(r)))+'</span></article>').join(''):'<p class="loading">Nenhum atendimento.</p>'}catch(e){if(run===historyRun)$('history-list').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
};
function setMonth(){
 const m=$('finance-month').value;if(!/^\d{4}-\d{2}$/.test(m))return;
 $('finance-from').value=m+'-01';const end=calendarDate(m+'-01');end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);$('finance-to').value=isoDay(end);
}
function updateFinancePeriod(){
 const month=$('finance-month').value,from=$('finance-from').value,to=$('finance-to').value;
 $('finance-period-title').textContent=month?monthLabel.format(calendarDate(month+'-01')):'Período personalizado';
 $('finance-period-dates').textContent=from&&to?fmtDay(from)+' – '+fmtDay(to):'';
}
function closeFinanceCustom(){
 $('finance-custom').hidden=true;$('finance-period-toggle').setAttribute('aria-expanded','false');$('finance-range-error').hidden=true;
}
function goFinanceMonth(month){
 $('finance-month').value=month;setMonth();closeFinanceCustom();return loadFinance();
}
function shiftFinanceMonth(n){
 const base=$('finance-month').value||$('finance-from').value.slice(0,7)||today().slice(0,7),d=calendarDate(base+'-01');
 d.setUTCMonth(d.getUTCMonth()+n);return goFinanceMonth(isoDay(d).slice(0,7));
}
$('finance-prev').onclick=()=>shiftFinanceMonth(-1);
$('finance-next').onclick=()=>shiftFinanceMonth(1);
$('finance-current').onclick=()=>goFinanceMonth(today().slice(0,7));
$('finance-period-toggle').onclick=()=>{
 if(!$('finance-custom').hidden){closeFinanceCustom();return}
 $('finance-range-start').value=$('finance-from').value;$('finance-range-end').value=$('finance-to').value;
 $('finance-custom').hidden=false;$('finance-period-toggle').setAttribute('aria-expanded','true');$('finance-range-error').hidden=true;
};
$('finance-custom').onsubmit=e=>{
 e.preventDefault();const from=$('finance-range-start').value,to=$('finance-range-end').value;
 if(!from||!to||from>to){$('finance-range-error').textContent='A data final precisa ser igual ou posterior à inicial.';$('finance-range-error').hidden=false;return}
 $('finance-month').value='';$('finance-from').value=from;$('finance-to').value=to;closeFinanceCustom();return loadFinance();
};
function syncFinancePro(){document.querySelectorAll('[data-finance-pro]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.financePro===$('finance-pro').value)))}
$('finance-pro').onchange=()=>{syncFinancePro();if(financeLoaded)renderFinance();else return loadFinance()};
document.querySelectorAll('[data-finance-pro]').forEach(b=>b.onclick=()=>{if(role!=='superadmin')return;$('finance-pro').value=b.dataset.financePro;return $('finance-pro').onchange()});
$('finance-refresh').onclick=loadFinance;
const totalRows=rows=>rows.reduce((s,r)=>s+Math.round(Number(r.valor)*100),0)/100;
const attendanceLabel=n=>n+' '+(n===1?'atendimento':'atendimentos');
function renderFinance(){
 if(!role||!financeLoaded)return;
 const p=professional||$('finance-pro').value,rows=financeRows.filter(r=>!p||r.profissional===p),total=totalRows(rows);
 syncFinancePro();
 const summary=role==='superadmin'&&!p?'<section class="finance-by-pro"><div class="finance-section-head"><h3>Por profissional</h3></div><div class="finance-pro-cards">'+PROS.map((pro,i)=>{
  const own=rows.filter(r=>r.profissional===pro),val=totalRows(own),share=total>0?Math.max(0,Math.min(100,val/total*100)):0;
  return '<article class="finance-pro-card pro-'+i+'"><div class="finance-pro-name"><span class="finance-pro-avatar" aria-hidden="true">'+esc(pro[0])+'</span><strong>'+esc(pro.split(' ')[0])+'</strong></div><b>'+esc(money(val))+'</b><small>'+attendanceLabel(own.length)+'</small><div class="finance-share" aria-label="'+Math.round(share)+'% do total"><span style="width:'+share.toFixed(2)+'%"></span></div></article>';
 }).join('')+'</div></section>':'';
 $('finance-results').innerHTML='<section class="finance-total-card"><div class="finance-total-top"><span>Total recebido</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/></svg></div><strong class="finance-total-value">'+esc(money(total))+'</strong><div class="finance-total-meta"><div><small>Atendimentos</small><b>'+rows.length+'</b></div><div><small>Recebimento médio</small><b>'+esc(money(rows.length?total/rows.length:0))+'</b></div></div></section>'+summary;
 const methods=new Map();
 for(const r of rows){const method=r.forma_pagamento||'Não informado';if(!methods.has(method))methods.set(method,[]);methods.get(method).push(r)}
 const payment=rows.length?'<section class="finance-payment-card"><div class="finance-section-head"><h3>Formas de pagamento</h3></div>'+[...methods.entries()].map(([method,items])=>{
  const amount=totalRows(items),share=total>0?Math.max(0,Math.min(100,amount/total*100)):0;
  return '<div class="finance-payment-row"><div><span>'+esc(method)+'</span><strong>'+esc(money(amount))+'</strong></div><div class="finance-share"><span style="width:'+share.toFixed(2)+'%"></span></div></div>'
 }).join('')+'</section>':'';
 const detail=rows.length?'<div class="finance-receipt-list">'+rows.slice().reverse().map(r=>{
  const a=r.espaco_agendamentos||{};
  return '<article class="finance-receipt"><div class="finance-receipt-main"><b>'+esc(a.nome||'Cliente')+'</b><span>'+esc(a.servico||'Atendimento')+'</span><small>'+esc(r.profissional)+' · '+esc(r.forma_pagamento||'Não informado')+'</small></div><div class="finance-receipt-value"><strong>'+esc(money(r.valor))+'</strong><small>'+fmtDay(dayLocal(r.recebido_em))+'</small></div></article>'
 }).join('')+'</div>':'<div class="finance-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3zm3 5h8m-8 4h8m-8 4h4"/></svg><b>Nenhum recebimento</b><p>Não há atendimentos concluídos com recebimento registrado neste período.</p></div>';
 $('finance-details').innerHTML=payment+'<section class="finance-history"><div class="finance-section-head"><h3>Recebimentos</h3><span>'+rows.length+'</span></div>'+detail+'</section>';
 $('report-buttons').hidden=role!=='superadmin';
 $('finance-individual-pdfs').hidden=!!p;
 $('finance-pdf-title').textContent=p?'Baixar PDF · '+p.split(' ')[0]:'Baixar relatório geral';window.VFStaff?.finance(rows,p,financeLoaded);
}
async function loadFinance(){
 if(!role)return;const run=++financeRun,from=$('finance-from').value,to=$('finance-to').value;financeLoaded=null;$('report-buttons').hidden=true;
 updateFinancePeriod();syncFinancePro();$('finance-details').replaceChildren();
 if(!from||!to||from>to){$('finance-results').innerHTML='<p class="notice">Escolha um período de datas válido.</p>';return}
 const end=calendarDate(to);end.setUTCDate(end.getUTCDate()+1);$('finance-results').innerHTML='<p class="loading">Consultando recebimentos…</p>';
 try{const rows=await allRows('espaco_recebimentos',{select:'agendamento_id,profissional,valor,recebido_em,forma_pagamento,espaco_agendamentos(nome,servico,inicio,duracao_min)',and:'(recebido_em.gte.'+from+'T00:00:00-03:00,recebido_em.lt.'+isoDay(end)+'T00:00:00-03:00)',order:'recebido_em.asc,agendamento_id.asc'});if(run!==financeRun)return;financeRows=professional?rows.filter(r=>r.profissional===professional):rows;financeLoaded={from,to};renderFinance()}catch(e){if(run===financeRun)$('finance-results').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
function downloadFinance(pro){
 if(role!=='superadmin'||!financeLoaded)return;
 const rows=financeRows.filter(r=>!pro||r.profissional===pro);
 try{const bytes=window.VFReport({rows,professional:pro||'Todas as profissionais',from:financeLoaded.from,to:financeLoaded.to,generatedBy:user.email,generatedAt:new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})});const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download='faturamento-'+(pro?pro.split(' ')[0].toLowerCase():'geral')+'-'+financeLoaded.from+'-a-'+financeLoaded.to+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}catch(e){message('admin-msg','Não foi possível gerar o PDF. '+e.message)}
}
$('pdf-selected').onclick=()=>downloadFinance($('finance-pro').value);document.querySelectorAll('[data-pdf]').forEach(b=>b.onclick=()=>downloadFinance(b.dataset.pdf));

(async()=>{const hash=new URLSearchParams(location.hash.slice(1));if(hash.get('token_hash')&&hash.get('type')==='recovery'){history.replaceState(null,'',location.pathname);message('login-msg','Validando o link seguro…');try{const data=await request('/auth/v1/verify',{method:'POST',body:JSON.stringify({token_hash:hash.get('token_hash'),type:'recovery'})},false);if(!data?.access_token)throw Error('Link expirado ou inválido.');put(data,false);await resolveIdentity();$('login-card').hidden=true;$('reset-card').hidden=false;return}catch(e){put(null);message('login-msg','Link inválido ou expirado. Solicite outro acesso.');return}}if(hash.get('access_token')){put({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token'),expires_at:Number(hash.get('expires_at')||Date.now()/1000+3600)},false);history.replaceState(null,'',location.pathname);if(hash.get('type')==='recovery'){try{await resolveIdentity();$('login-card').hidden=true;$('reset-card').hidden=false;return}catch(e){put(null);message('login-msg',e.message);return}}}else put(saved());if(hash.get('error_description'))message('login-msg',hash.get('error_description'));if(session)try{await openPanel()}catch(e){put(null);message('login-msg',e.message)}})();

window.addEventListener('pageshow',e=>{if(e.persisted&&role&&tab==='appointments')loadAppointments()});

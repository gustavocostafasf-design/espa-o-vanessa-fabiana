'use strict';
const API='https://oposzcwhxiuglavwaqza.supabase.co/functions/v1/espaco-agenda-v11';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v==null?'Consultar valor':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const galleryPhotos=['profissionais.webp','unhas-principal.webp','cabelos-balayage.webp','unhas-decoradas.webp','cabelos-loiros.webp','unhas-francesinha.webp','cabelos-ondas.webp','unhas-delicadas.webp','cabelos-morenos.webp','cabelos-ruivos.webp','unhas-galeria.webp'];
let rescheduling=null;
let catalog=[],filter='all',step=0,service=null,date='',time='',month='',schedule=[],name='',phone='',optin=false,busy=false,loadingSlots=false,refreshing=false,loadToken=0,slotMessage='';
const modal=$('#booking'),body=$('#booking-body'),next=$('#next'),back=$('#back'),slotsModal=$('#slot-popup'),slotConfirm=$('#slot-confirm');
async function api(action,fields={}){
 const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
 let j;try{j=await r.json()}catch{throw Error('Sistema temporariamente indisponível. Tente novamente.')}
 if(!r.ok){const e=Error(j.error||'Não foi possível concluir. Tente novamente.');e.status=r.status;throw e}return j
}
function serviceCard(s){return '<article class="service"><img src="assets/'+esc(s.id==='sobrancelha'||/sobrancelha/i.test(s.nome)?'sobrancelhas.webp':s.foto)+'" alt="" loading="lazy"><div><h3>'+esc(s.nome)+'</h3><p>'+esc(s.profissional)+' · '+s.duracao_min+' min</p><p class="price">'+money(s.preco)+'</p></div><button data-book="'+esc(s.id)+'">Agendar →</button></article>'}
function renderCatalog(){const list=catalog.filter(s=>filter==='all'||s.profissional.startsWith(filter));$('#service-count').textContent=list.length+' serviços';$('#catalog').innerHTML=list.map(serviceCard).join('')||'<p class="loading">Nenhum serviço disponível.</p>'}
async function loadCatalog(){try{const data=await api('catalog');catalog=data.services;window.VFLoyalty=data.loyalty;window.dispatchEvent(new Event("vf-catalog-loaded"));renderCatalog()}catch(e){$('#catalog').innerHTML='<p class="notice">'+esc(e.message)+'</p><button class="secondary" id="retry-catalog">Tentar novamente</button>';$('#retry-catalog').onclick=loadCatalog}}
$$('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;$$('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));renderCatalog()});
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
const dObj=s=>new Date(s+'T12:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
function addDays(s,n){const d=dObj(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)}
function isOpen(d){const w=dObj(d).getUTCDay();return w>=2&&w<=6}
const inRange=d=>d>=today()&&d<=addDays(today(),365);
function monthLabel(d){return dObj(d+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'})}
function showDate(d){return dObj(d).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'})}
function holiday(d){return window.VFHolidays?.name(d)||''}
function shiftMonth(n){const d=dObj(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);const m=iso(d).slice(0,7);if(m>=today().slice(0,7)&&m<=addDays(today(),365).slice(0,7)){month=m;drawMonth()}}
function drawMonth(){
 const first=dObj(month+'-01'),last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
 const now=today(),end=addDays(now,365),focus=document.activeElement?.dataset?.date;
 $('#month-label').textContent=monthLabel(month);
 $('#prev-month').disabled=month<=now.slice(0,7);$('#next-month').disabled=month>=end.slice(0,7);
 let cells=Array.from({length:first.getUTCDay()},()=>'<span aria-hidden="true"></span>');
 for(let d=1;d<=last.getUTCDate();d++){
  const day=month+'-'+String(d).padStart(2,'0'),h=holiday(day),enabled=inRange(day)&&isOpen(day);
  cells.push('<button type="button" data-date="'+day+'" class="book-cal-day'+(day===date?' selected':'')+(day===now?' is-today':'')+(h?' is-holiday':'')+'" aria-label="'+esc(showDate(day)+(h?', '+h:'')+(enabled?'':', indisponível'))+'" aria-pressed="'+(date===day)+'"'+(enabled?'':' disabled')+(h?' title="'+esc(h)+'"':'')+'>'+d+(h?'<i class="vf-holiday-dot" aria-hidden="true"></i>':'')+'</button>')
 }
 $('#book-calendar').innerHTML=cells.join('');
 if(focus)$('#book-calendar').querySelector('[data-date="'+focus+'"]')?.focus({preventScroll:true});
}
function renderDateStep(){
 body.innerHTML='<div class="summary book-service-summary"><b>'+esc(service.nome)+'</b><p>'+esc(service.profissional)+' · '+service.duracao_min+' min · '+money(service.preco)+'</p></div><div class="book-calendar-card"><div class="book-month-nav"><button type="button" class="secondary" id="prev-month" aria-label="Mês anterior">‹</button><b id="month-label" aria-live="polite"></b><button type="button" class="secondary" id="next-month" aria-label="Próximo mês">›</button></div><div class="book-weekdays" aria-hidden="true"><span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span></div><div id="book-calendar" class="book-calendar" aria-label="Dias do mês"></div><div class="book-cal-footer"><span class="vf-holiday-legend"><i class="vf-holiday-dot" aria-hidden="true"></i> Feriado</span><span>Terça a sábado</span></div></div><p class="muted book-date-help">Deslize para mudar o mês ou toque em uma data.</p>';
 drawMonth();
 const card=body.querySelector('.book-calendar-card');
 let origin=null,swipedAt=0;
 card.addEventListener('touchstart',e=>{origin=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true});
 card.addEventListener('touchcancel',()=>{origin=null},{passive:true});
 card.addEventListener('touchend',e=>{if(!origin||e.touches.length)return;const point=e.changedTouches[0],dx=point.clientX-origin.x,dy=point.clientY-origin.y;origin=null;if(Math.abs(dx)>45&&Math.abs(dx)>1.4*Math.abs(dy)){swipedAt=Date.now();if(e.cancelable)e.preventDefault();shiftMonth(dx<0?1:-1);card.animate?.([{opacity:.65,transform:'translateX('+(dx<0?'10':'-10')+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:170,easing:'ease-out'})}},{passive:false});
 card.addEventListener('click',e=>{if(Date.now()-swipedAt<350){e.preventDefault();e.stopImmediatePropagation()}},true);
}
function start(s=null){if(busy)return;rescheduling=null;service=s;step=s?1:0;date='';time='';month=today().slice(0,7);schedule=[];name='';phone='';const remembered=window.VFPreferences?.contact();if(remembered){name=remembered.name;phone=remembered.phone}optin=false;slotMessage='';loadingSlots=false;refreshing=false;++loadToken;if(!modal.open)modal.showModal();draw()}
function startReschedule(code,booking,onDone){
 if(busy||!booking?.can_change)return;
 rescheduling={code,onDone};service={id:booking.service_id,nome:booking.service,profissional:booking.professional,duracao_min:booking.duration,preco:booking.price};
 step=1;date='';time='';const oldDay=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(booking.start));
 month=(inRange(oldDay)?oldDay:today()).slice(0,7);schedule=[];slotMessage='';loadingSlots=false;refreshing=false;++loadToken;
 if(!modal.open)modal.showModal();draw();body.scrollTop=0;
}
window.VFBooking={reschedule:startReschedule};
function availability(d){return rescheduling?api('manage_availability',{code:rescheduling.code,date:d}):api('availability',{service_id:service.id,date:d})}
function draw(){
 const titles=rescheduling?['Escolha um serviço','Escolha uma nova data','Confirme o novo horário','Reagendamento solicitado']:['Escolha um serviço','Escolha uma data','Seus dados','Agendamento solicitado'];
 $('#booking .eyebrow').textContent=rescheduling?'REAGENDAMENTO':'AGENDAMENTO';
 $('#step-title').textContent=titles[step];$('#progress').innerHTML=[0,1,2].map(i=>'<span class="'+(i<=step?'done':'')+'"></span>').join('');
 back.hidden=step===0||step===3;next.hidden=step===1;next.textContent=step===2?(rescheduling?'Solicitar reagendamento':'Solicitar agendamento'):step===3?'Concluir':'Continuar →';next.disabled=busy||(step===0&&!service);
 if(step===0)body.innerHTML=catalog.length?catalog.map(s=>'<button type="button" class="choice '+(service?.id===s.id?'selected':'')+'" data-choice="'+esc(s.id)+'"><span><b>'+esc(s.nome)+'</b><small>'+esc(s.profissional)+' · '+s.duracao_min+' min</small></span><span class="price vf-service-price">'+money(s.preco)+'</span></button>').join(''):'<p class="notice">Os serviços não estão disponíveis no momento. Feche e tente novamente.</p>';
 else if(step===1)renderDateStep();
 else if(step===2&&rescheduling){
 body.innerHTML='<div class="summary"><b>'+esc(service.nome)+'</b><p>'+esc(service.profissional)+'</p><p>'+esc(showDate(date))+' às '+esc(time)+' · '+service.duracao_min+' min</p><p class="price vf-service-price">'+esc(money(service.preco))+'</p></div><p class="notice">A profissional deverá confirmar o novo horário. O agendamento anterior será substituído somente após salvar esta solicitação.</p><p id="book-error" role="status"></p>';
 }
 else if(step===2){
 body.innerHTML='<div class="summary"><b>'+esc(service.nome)+'</b><p>'+esc(service.profissional)+'</p><p>'+esc(showDate(date))+' às '+esc(time)+' · '+service.duracao_min+' min</p><p class="price vf-service-price">'+money(service.preco)+'</p></div><form id="customer"><label class="field">Seu nome completo<input id="customer-name" required minlength="3" maxlength="90" autocomplete="name" value="'+esc(name)+'"></label><label class="field">WhatsApp com DDD<input id="customer-phone" type="tel" required maxlength="20" inputmode="tel" autocomplete="tel" placeholder="(00) 00000-0000" value="'+esc(phone)+'"></label><label class="booking-optin"><input type="checkbox" id="whatsapp-optin" required '+(optin?'checked':'')+'><span>Autorizo receber pelo WhatsApp a confirmação e as informações deste agendamento.</span></label><p class="muted">Seu horário ficará pendente até a confirmação da profissional pelo WhatsApp.</p><div id="book-error" aria-live="polite"></div></form>';
 $('#customer').onsubmit=e=>{e.preventDefault();submitBooking()}
 }
}
const labels={available:'Disponível',occupied:'Ocupado',past:'Encerrado',unavailable:'Indisponível'};
function renderSlots(err=''){
 $('#slot-day').textContent=showDate(date);
 $('#slot-service').textContent=service.nome+' · '+service.profissional;
 const h=holiday(date),holidayEl=$('#slot-holiday');holidayEl.hidden=!h;holidayEl.textContent=h;
 $('#slot-message').innerHTML=slotMessage?'<p class="notice">'+esc(slotMessage)+'</p>':'';
 $('#slot-refresh').disabled=loadingSlots||refreshing;
 slotConfirm.disabled=loadingSlots||!schedule.some(x=>x.time===time&&x.status==='available');
 slotConfirm.textContent=rescheduling?'Reagendar':'Agendar';
 $('#slot-popup .eyebrow').textContent=rescheduling?'REAGENDAMENTO':'AGENDAMENTO';
 const el=$('#slots');
 if(err){el.innerHTML='<p class="notice">'+esc(err)+'</p><button type="button" class="secondary" id="retry-slots">Tentar novamente</button>';slotConfirm.disabled=true;return}
 if(loadingSlots){el.innerHTML='<p class="loading">Consultando agenda…</p>';return}
 if(!schedule.length){el.innerHTML='<p class="notice">Nenhum horário de atendimento nessa data.</p>';return}
 const available=schedule.filter(x=>x.status==='available').length;
 const buttons=items=>items.map(x=>'<button type="button" class="slot-tile '+esc(x.status)+(x.time===time?' selected':'')+'" data-time="'+esc(x.time)+'" aria-label="'+esc(x.time+', '+labels[x.status])+'" aria-pressed="'+(time===x.time)+'"'+(x.status==='available'?'':' disabled')+'><b>'+esc(x.time)+'</b><small>'+esc(labels[x.status])+'</small></button>').join('');
 const morning=schedule.filter(x=>x.time<'13:00'),afternoon=schedule.filter(x=>x.time>='13:00');
 el.innerHTML='<p class="slot-count">'+(available?available+(available===1?' horário disponível':' horários disponíveis'):'Nenhum horário disponível')+'</p>'+(morning.length?'<div class="slot-period">Manhã</div><div class="slot-grid">'+buttons(morning)+'</div>':'')+(afternoon.length?'<div class="slot-period">Tarde</div><div class="slot-grid">'+buttons(afternoon)+'</div>':'')+(rescheduling?'':'<button type="button" class="secondary vf24-wait-button" id="join-wait">Entrar na lista de espera</button>')
}
async function chooseDate(d,{keepNotice=false}={}){
 if(!inRange(d)||!isOpen(d))return;date=d;month=d.slice(0,7);time='';schedule=[];loadingSlots=true;refreshing=false;if(!keepNotice)slotMessage='';
 const token=++loadToken;drawMonth();renderSlots();if(!slotsModal.open)slotsModal.showModal();$('#slot-title').focus({preventScroll:true});$('#slot-body').scrollTop=0;
 try{const result=await availability(date);if(token!==loadToken||!slotsModal.open)return;schedule=result.schedule;loadingSlots=false;renderSlots()}
 catch(e){if(token!==loadToken||!slotsModal.open)return;loadingSlots=false;renderSlots(e.message)}
}
async function refreshSlots(manual=false){
 if(!slotsModal.open||loadingSlots||refreshing||!date||step!==1)return;refreshing=true;
 const token=loadToken,d=date,s=service.id;$('#slot-refresh').disabled=true;
 try{const result=await availability(d);if(token!==loadToken||!slotsModal.open||date!==d||service.id!==s)return;const changed=JSON.stringify(result.schedule)!==JSON.stringify(schedule);schedule=result.schedule;if(time&&!schedule.some(x=>x.time===time&&x.status==='available')){time='';slotMessage='Este horário não está mais disponível. Escolha outro.'}if(changed||manual===true||$('#retry-slots'))renderSlots()}
 catch(e){if(manual===true&&token===loadToken){slotMessage='Não foi possível atualizar. Tente novamente.';renderSlots()}}
 finally{if(token===loadToken){refreshing=false;$('#slot-refresh').disabled=false}}
}
setInterval(()=>{if(!document.hidden)refreshSlots()},15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSlots()});window.addEventListener('focus',()=>refreshSlots());
body.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.choice){service=catalog.find(s=>s.id===b.dataset.choice);draw()}else if(b.dataset.date)chooseDate(b.dataset.date);else if(b.id==='prev-month')shiftMonth(-1);else if(b.id==='next-month')shiftMonth(1)});
$('#slots').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.id==='retry-slots'){chooseDate(date);return}if(b.id==='join-wait'){window.VFReservations?.wait(service,date);return}if(!schedule.some(x=>x.time===b.dataset.time&&x.status==='available'))return;time=b.dataset.time;slotMessage='';renderSlots();$('#slots').querySelector('[data-time="'+time+'"]')?.focus({preventScroll:true})});
$('#slot-close').onclick=()=>slotsModal.close();$('#slot-refresh').onclick=()=>refreshSlots(true);
slotsModal.addEventListener('close',()=>{if(slotsModal.open)return;++loadToken;loadingSlots=false;refreshing=false});
slotConfirm.onclick=()=>{if(!schedule.some(x=>x.time===time&&x.status==='available'))return;slotsModal.close();step=2;draw();body.scrollTop=0};
next.onclick=()=>{if(busy)return;if(step===0&&service){step=1;draw();body.scrollTop=0}else if(step===2){if(rescheduling)submitReschedule();else $('#customer').requestSubmit();}else if(step===3)modal.close()};
function saveFields(){name=$('#customer-name')?.value||name;phone=$('#customer-phone')?.value||phone;optin=!!$('#whatsapp-optin')?.checked}
back.onclick=()=>{if(busy)return;if(step===2){if(!rescheduling)saveFields();step=1;draw();body.scrollTop=0}else if(step===1){if(rescheduling){modal.close();return}step=0;date='';time='';schedule=[];draw();body.scrollTop=0}};
function normalizePhone(p){let d=p.replace(/\D/g,'');if(d.startsWith('55')&&[12,13].includes(d.length))d=d.slice(2);return d}
async function submitReschedule(){
 if(busy||!rescheduling)return;busy=true;next.disabled=true;back.disabled=true;next.textContent='Salvando…';
 const editing=rescheduling;
 try{
  await api('reschedule',{code:editing.code,date,time});step=3;busy=false;draw();
  body.innerHTML='<div class="success"><div class="tick">✓</div><h2>Reagendamento solicitado!</h2><p>Aguarde a confirmação da profissional.</p><div class="summary"><b>'+esc(service.nome)+'</b><p>'+esc(showDate(date))+' às '+esc(time)+'</p></div></div>';
  body.scrollTop=0;editing.onDone?.();
 }catch(e){
  busy=false;
  if(e.status===409){step=1;slotMessage=e.message;draw();await chooseDate(date,{keepNotice:true})}
  else{$('#book-error').textContent=e.message;next.disabled=false;next.textContent='Solicitar reagendamento'}
 }finally{busy=false;back.disabled=false}
}
async function submitBooking(){
 if(busy)return;saveFields();name=name.trim();const digits=normalizePhone(phone);
 if(name.length<3||!/^\d{10,11}$/.test(digits)||!(/^[1-9]/.test(digits))){$('#book-error').innerHTML='<p class="notice">Informe seu nome completo e WhatsApp com DDD.</p>';return}
 if(!optin)return;
 busy=true;next.disabled=true;back.disabled=true;next.textContent='Confirmando…';
 try{
  const result=await api('book',{service_id:service.id,date,time,name,phone:digits,whatsapp_opt_in:true,guest:true});
  window.VFPreferences?.saveContact(name,digits);window.VFReservations?.record(result.code);
  step=3;busy=false;draw();body.innerHTML='<div class="success"><div class="tick">✓</div><h2>Horário solicitado!</h2><p>Aguarde a confirmação de '+esc(service.profissional)+' pelo WhatsApp informado.</p><div class="summary"><p><b>'+esc(service.nome)+'</b></p><p>'+esc(showDate(date))+' às '+esc(time)+'</p><p>Protocolo: '+esc(result.id.slice(0,8).toUpperCase())+'</p></div></div>';if(result.code)window.VFReservations?.success(body,result.code);body.scrollTop=0
 }catch(e){
  if(e.status===409){step=1;busy=false;slotMessage='Este horário não está mais disponível. Escolha outro.';draw();await chooseDate(date,{keepNotice:true})}
  else{$('#book-error').innerHTML='<p class="notice">'+esc(e.message)+'</p>';next.disabled=false;next.textContent='Solicitar agendamento'}
 }finally{busy=false;back.disabled=false}
}
$$('[data-start]').forEach(b=>b.onclick=()=>start());$('#catalog').addEventListener('click',e=>{const b=e.target.closest('[data-book]');if(b)start(catalog.find(s=>s.id===b.dataset.book))});$('[data-close]').onclick=()=>{if(!busy)modal.close()};modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});modal.addEventListener('close',()=>{++loadToken;if(slotsModal.open)slotsModal.close()});
let lightIndex=0;const light=$('#lightbox');function openPhoto(file){lightIndex=galleryPhotos.indexOf(file);$('#light-img').src='assets/'+galleryPhotos[lightIndex];if(!light.open)light.showModal()}function movePhoto(delta){lightIndex=(lightIndex+delta+galleryPhotos.length)%galleryPhotos.length;openPhoto(galleryPhotos[lightIndex])}
$('#gallery').innerHTML=galleryPhotos.slice(1).map(p=>'<button data-photo="'+p+'" aria-label="Ampliar foto"><img src="assets/'+p+'" alt="Inspiração de beleza" loading="lazy"></button>').join('');
document.addEventListener('click',e=>{const b=e.target.closest('[data-photo]');if(b)openPhoto(b.dataset.photo)});$('#light-prev').onclick=()=>movePhoto(-1);$('#light-next').onclick=()=>movePhoto(1);$('#lightbox .close').onclick=()=>light.close();$('#gallery-prev').onclick=()=>$('#gallery').scrollBy({left:-250,behavior:'smooth'});$('#gallery-next').onclick=()=>$('#gallery').scrollBy({left:250,behavior:'smooth'});light.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')movePhoto(-1);if(e.key==='ArrowRight')movePhoto(1)});
if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}}),{threshold:.06});$$('.gallery-section,.side-card').forEach(el=>{el.classList.add('reveal');obs.observe(el)})}
loadCatalog();


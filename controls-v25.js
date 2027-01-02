/* V&F: accessible, branded replacements for native date/time/select pickers.
   Keep the original controls in the form for existing values, events and validation. */
(function(){
'use strict';
const SEL='select:not([multiple]),input[type=date],input[type=month],input[type=time]';
const controls=new Map();
const p2=n=>String(n).padStart(2,'0');
const utc=d=>new Date(d+'T12:00:00Z'),day=d=>d.toISOString().slice(0,10);
const today=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Sao_Paulo'}).format(new Date());
const dateText=v=>v?utc(v).toLocaleDateString('pt-BR',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'}):'Escolher data';
const monthText=v=>utc(v+'-01').toLocaleDateString('pt-BR',{timeZone:'UTC',month:'long',year:'numeric'});
const svg=(path)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const calendarIcon=svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/>');
const clockIcon=svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
const chevron=svg('<path d="m8 10 4 4 4-4"/>');
const dlg=document.createElement('dialog');dlg.id='vf-picker';dlg.className='vf-picker';dlg.setAttribute('aria-labelledby','vf-picker-title');
dlg.innerHTML='<header class="vf-picker-head"><h2 id="vf-picker-title"></h2><button type="button" class="close vf-picker-close" aria-label="Fechar seleção">×</button></header><div class="vf-picker-body"></div><footer class="vf-picker-foot" hidden></footer>';
document.body.append(dlg);
const head=dlg.querySelector('h2'),content=dlg.querySelector('.vf-picker-body'),foot=dlg.querySelector('footer');
let source=null,origin=null,settle=null,month='',selected='',hour=7,minute=0,swipe=null,selectionAt=0;
const create=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
function button(cls,text,fn){const b=create('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}
function labelFor(el){
 const explicit=el.getAttribute('aria-label');if(explicit)return explicit;
 const label=el.labels?.[0];if(label){const clone=label.cloneNode(true);clone.querySelectorAll('input,select,textarea,.vf-control').forEach(x=>x.remove());return clone.textContent.trim()||'Selecionar'}
 return el.id==='professional'?'Profissional':el.type==='date'?'Escolher data':el.type==='time'?'Escolher horário':'Selecionar';
}
function display(el){
 if(el.tagName==='SELECT')return el.selectedOptions[0]?.textContent.trim()||'Selecione';
 if(el.type==='date')return dateText(el.value);
 if(el.type==='month')return el.value?monthText(el.value):'Escolher mês';
 return el.value||'Escolher horário';
}
function sync(el){const f=controls.get(el);if(!f)return;
 const caption=display(el),label=labelFor(el);if(f.caption.textContent!==caption)f.caption.textContent=caption;
 const hidden=el.hidden||el.style.display==='none';if(f.trigger.hidden!==hidden)f.trigger.hidden=hidden;f.trigger.setAttribute('aria-disabled',String(el.disabled));f.trigger.tabIndex=el.disabled?-1:0;
 const aria=label+': '+caption;if(f.trigger.getAttribute('aria-label')!==aria)f.trigger.setAttribute('aria-label',aria);
}
function attach(el){
 if(controls.has(el))return;
 const trigger=create('span','vf-control');trigger.setAttribute('role','button');trigger.setAttribute('aria-haspopup','dialog');trigger.tabIndex=0;
 if(el.id)trigger.dataset.vfFor=el.id;
 if(el.name)trigger.dataset.vfName=el.name;
 const caption=create('span','vf-control-value'),icon=create('span','vf-control-icon');
 icon.innerHTML=el.type==='date'||el.type==='month'?calendarIcon:el.type==='time'?clockIcon:chevron;
 trigger.append(caption,icon);el.classList.add('vf-native-source');el.tabIndex=-1;el.setAttribute('aria-hidden','true');el.after(trigger);
 controls.set(el,{trigger,caption});
 const activate=e=>{e.preventDefault();e.stopPropagation();if(!el.disabled&&!el.hidden)open(el)};
 trigger.addEventListener('click',activate);trigger.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){activate(e)}});
 el.addEventListener('click',activate);el.addEventListener('input',()=>sync(el));el.addEventListener('change',()=>sync(el));
 el.addEventListener('invalid',e=>{if(!el.checkValidity){return}e.preventDefault();if(!el.disabled&&!el.hidden&&!dlg.open){trigger.focus();open(el)}});
 sync(el);
}
function syncAll(){for(const [el,f] of controls){if(!el.isConnected){f.trigger.remove();controls.delete(el)}else sync(el)}}
function scan(){document.querySelectorAll(SEL).forEach(attach);syncAll()}
let queued=false;
function queueScan(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;scan()})}
new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&(r.target.tagName==='SELECT'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(SEL)||n.querySelector(SEL))))||r.type==='attributes'&&r.target.matches(SEL)))queueScan()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled','style','selected','value','min','max']});
document.addEventListener('reset',()=>setTimeout(syncAll,0),true);
setInterval(()=>{if(!document.hidden)syncAll()},250);
function resetView(title){head.textContent=title;content.replaceChildren();foot.replaceChildren();foot.hidden=true;content.scrollTop=0}
function show(title){resetView(title);if(!dlg.open)dlg.showModal();head.tabIndex=-1;head.focus({preventScroll:true})}
function close(){if(dlg.open)dlg.close()}
function complete(value){
 const el=source;if(!el||el.disabled)return;const old=el.value;el.value=value;
 if(!el.validity.valid){el.value=old;return}
 source=null;sync(el);close();el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
}
function footer(title,fn,enabled=true){foot.hidden=false;foot.replaceChildren();const b=button('primary',title,fn);b.disabled=!enabled;foot.append(b);return b}
function open(el){
 if(!el||el.disabled||el.hidden)return;if(!controls.has(el))attach(el);source=el;origin=controls.get(el)?.trigger;settle=null;
 if(el.type==='date'||el.type==='month'){month=(el.value||today()).slice(0,7);if(el.min&&month<el.min.slice(0,7))month=el.min.slice(0,7);if(el.max&&month>el.max.slice(0,7))month=el.max.slice(0,7);show(el.type==='month'?'Escolha o mês':'Escolha uma data');renderCalendar()}
 else if(el.type==='time'){[hour,minute]=(el.value||'07:00').split(':').map(Number);show(labelFor(el));renderClock()}
 else if(el.name==='time'&&el.closest('#manual-form')){selected=el.value;show('Escolha o horário');renderSlots()}
 else{show(labelFor(el));renderOptions()}
}
function shift(n){
 if(!source)return;let d=utc(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);const m=day(d).slice(0,7);
 if(source.min&&m<source.min.slice(0,7)||source.max&&m>source.max.slice(0,7))return;month=m;renderCalendar()
}
function renderCalendar(){
 const el=source;if(!el)return;content.replaceChildren();
 const card=create('div','book-calendar-card');const nav=create('div','book-month-nav');
 const prev=button('secondary','‹',()=>shift(-1)),next=button('secondary','›',()=>shift(1));prev.setAttribute('aria-label','Mês anterior');next.setAttribute('aria-label','Próximo mês');
 prev.disabled=!!el.min&&month<=el.min.slice(0,7);next.disabled=!!el.max&&month>=el.max.slice(0,7);const title=create('b','',monthText(month));title.setAttribute('aria-live','polite');nav.append(prev,title,next);card.append(nav);
 if(el.type==='month'){footer('Selecionar mês',()=>complete(month));content.append(card);return}
 const weekdays=create('div','book-weekdays');['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(x=>weekdays.append(create('span','',x)));card.append(weekdays);
 const grid=create('div','book-calendar');const first=utc(month+'-01'),last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);const now=today(),booking=!!el.closest('#manual-form');
 for(let j=0;j<first.getUTCDay();j++)grid.append(create('span'));
 for(let j=1;j<=last.getUTCDate();j++){const d=month+'-'+p2(j),date=utc(d),h=window.VFHolidays?.name(d)||'',dow=date.getUTCDay();const b=button('book-cal-day',j,()=>{if(Date.now()-selectionAt>300)complete(d)});
  b.disabled=!!(el.min&&d<el.min||el.max&&d>el.max||booking&&(dow<2||dow>6));
  b.classList.toggle('selected',d===el.value);b.classList.toggle('is-today',d===now);b.classList.toggle('is-holiday',!!h);
  if(h){const i=create('i','vf-holiday-dot');i.setAttribute('aria-hidden','true');b.append(i)}
  b.setAttribute('aria-label',date.toLocaleDateString('pt-BR',{timeZone:'UTC',weekday:'long',day:'2-digit',month:'long',year:'numeric'})+(h?', '+h:''));b.setAttribute('aria-pressed',String(d===el.value));grid.append(b)
 }
 card.append(grid);const legend=create('div','book-cal-footer');const mark=create('span','vf-holiday-legend');mark.append(create('i','vf-holiday-dot'),document.createTextNode(' Feriado'));legend.append(mark);if(booking)legend.append(create('span','','Terça a sábado'));card.append(legend);
 card.addEventListener('touchstart',e=>{swipe=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{passive:true});
 card.addEventListener('touchcancel',()=>swipe=null,{passive:true});
 card.addEventListener('touchend',e=>{if(!swipe||e.touches.length)return;const t=e.changedTouches[0],dx=t.clientX-swipe[0],dy=t.clientY-swipe[1];swipe=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){selectionAt=Date.now();if(e.cancelable)e.preventDefault();shift(dx<0?1:-1)}},{passive:false});
 content.append(card,create('p','book-date-help muted','Deslize para mudar o mês ou toque em uma data.'));
 if(!el.required&&el.value)content.append(button('secondary vf-picker-clear','Limpar data',()=>complete('')));
}
function renderOptions(){
 const el=source;if(!el)return;content.replaceChildren();
 const list=create('div','vf-picker-options');
 for(const o of el.options){if(o.hidden)continue;const row=button('vf-picker-option',o.textContent.trim(),()=>complete(o.value));row.disabled=o.disabled||o.parentElement?.disabled===true;
 if(o.selected){row.classList.add('selected');row.append(create('b','vf-option-check','✓'))}row.setAttribute('aria-pressed',String(o.selected));list.append(row)}
 content.append(list);if(!list.children.length)content.append(create('p','muted','Nenhuma opção disponível.'));
}
function renderSlots(){
 const el=source;if(!el)return;content.replaceChildren();
 const dates=el.form?.elements.date?.value;content.append(create('p','vf-picker-date',dateText(dates)));
 const rows=[...el.options].filter(o=>o.value&&/^\d{2}:\d{2}$/.test(o.value));
 const available=rows.filter(o=>!o.disabled).length;
 const legend=create('div','slot-legend');for(const [cls,txt] of [['','Disponível'],['taken','Ocupado'],['closed','Indisponível']]){const item=create('span');item.append(create('i',cls),document.createTextNode(txt));legend.append(item)}content.append(legend,create('p','slot-count',available+' horário(s) disponível(is)'));
 let apply=footer('Selecionar horário',()=>complete(selected),rows.some(o=>o.value===selected&&!o.disabled));
 const groups=[['Manhã',rows.filter(o=>o.value<'13:00')],['Tarde',rows.filter(o=>o.value>='13:00')]];
 const tiles=[];for(const [title,opts] of groups){if(!opts.length)continue;content.append(create('div','slot-period',title));const grid=create('div','slot-grid');for(const o of opts){
  const desc=o.textContent.split(' · ')[1]||(!o.disabled?'Disponível':'Indisponível'),status=o.disabled?(/Ocupado/.test(desc)?'occupied':'unavailable'):'available';
  const tile=button('slot-tile '+status,'',()=>{selected=o.value;for(const t of tiles){const active=t.dataset.value===selected;t.classList.toggle('selected',active);t.setAttribute('aria-pressed',String(active))}apply.disabled=false});
  tile.dataset.value=o.value;tile.append(create('b','',o.value),create('small','',desc));tile.disabled=o.disabled;tile.classList.toggle('selected',o.value===selected);tile.setAttribute('aria-pressed',String(o.value===selected));tile.setAttribute('aria-label',o.value+', '+desc);tiles.push(tile);grid.append(tile)
 }content.append(grid)}
 if(!rows.length)content.append(create('p','muted','Nenhum horário disponível.'));
}
function renderClock(){
 content.replaceChildren();const time=create('p','vf-clock-value',p2(hour)+':'+p2(minute));time.setAttribute('aria-live','polite');content.append(time);
 const box=create('div','vf-clock-grid');
 for(const [title,len,get,set] of [['Hora',24,()=>hour,v=>hour=v],['Minuto',60,()=>minute,v=>minute=v]]){
 const section=create('section','vf-clock-section');section.append(create('h3','',title));const grid=create('div','vf-clock-options');const items=[];
 for(let i=0;i<len;i++){const b=button('vf-picker-option',p2(i),()=>{set(i);items.forEach((x,j)=>{x.classList.toggle('selected',j===i);x.setAttribute('aria-pressed',String(j===i))});time.textContent=p2(hour)+':'+p2(minute)});b.classList.toggle('selected',i===get());b.setAttribute('aria-pressed',String(i===get()));items.push(b);grid.append(b)}section.append(grid);box.append(section)
 }content.append(box);footer('Selecionar horário',()=>complete(p2(hour)+':'+p2(minute)))
}
function ask(text){return new Promise(resolve=>{source=null;origin=document.activeElement;settle=resolve;show('Confirmação');content.append(create('p','vf-picker-message',text));foot.hidden=false;const no=button('secondary','Voltar',()=>finish(false)),yes=button('primary','Confirmar',()=>finish(true));foot.append(no,yes)})}
function finish(result){const fn=settle;settle=null;source=null;close();if(fn)fn(result)}
function showText(title,text){source=null;origin=document.activeElement;settle=null;show(title);const value=create('textarea','vf-text-copy');value.readOnly=true;value.value=text;value.rows=3;value.setAttribute('aria-label',title);content.append(value);footer('Fechar',()=>finish(false));value.focus();value.select()}
dlg.querySelector('.vf-picker-close').onclick=()=>finish(false);
dlg.addEventListener('cancel',e=>{e.preventDefault();finish(false)});
dlg.addEventListener('close',()=>{if(dlg.open)return;if(settle){const fn=settle;settle=null;fn(false)}source=null;if(origin?.isConnected&&origin.getClientRects().length)origin.focus({preventScroll:true});origin=null});
window.VFControls={open,sync:syncAll,confirm:ask,showText};
scan();
})();

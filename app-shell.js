(function(){
'use strict';
const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
if(document.body.classList.contains('client-app')){
 let lastScreen='home';const dialog=q('#account-dialog');
 function openScreen(name,resetSearch=true){
  if(name==='account'){q('#account-open').click();return}
  const next=q('[data-screen="'+name+'"]');if(!next)return;
  lastScreen=name;
  qa('[data-screen]').forEach(el=>el.hidden=el!==next);
  qa('.app-nav [data-screen-link]').forEach(b=>{const on=b.dataset.screenLink===name;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  if(name==='services'&&resetSearch){q('#catalog-search').value='';applySearch()}
  if(name==='space')next.querySelector('.gallery-section')?.classList.add('visible');
  window.scrollTo({top:0,behavior:'instant'});
 }
 function applySearch(){
  const needle=q('#catalog-search').value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const cards=qa('#catalog .service');let visible=0;
  cards.forEach(c=>{const s=c.textContent.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();c.hidden=!!needle&&!s.includes(needle);if(!c.hidden)visible++});
  q('#search-empty').hidden=!(cards.length&&visible===0);
  if(cards.length)q('#service-count').textContent=visible+' serviço'+(visible===1?'':'s');
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-screen-link],[data-pro-link]');if(!b)return;
  if(b.dataset.proLink){openScreen('services');q('[data-filter="'+b.dataset.proLink+'"]')?.click();}
  else openScreen(b.dataset.screenLink);
 });
 q('#catalog-search').addEventListener('input',applySearch);
 new MutationObserver(applySearch).observe(q('#catalog'),{childList:true});
 if(dialog)new MutationObserver(()=>{qa('.app-nav [data-screen-link]').forEach(b=>{const active=dialog.open?b.dataset.screenLink==='account':b.dataset.screenLink===lastScreen;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}).observe(dialog,{attributes:true,attributeFilter:['open']});
 function updateGreeting(){const p=window.VFAccount?.profile;if(p?.nome)q('#app-welcome').textContent='Olá, '+p.nome.trim().split(/\s+/)[0]+'!';else q('#app-welcome').textContent='Olá, seja bem-vinda!'}
 window.addEventListener('load',()=>{window.VFAccount?.ready.then(updateGreeting);new MutationObserver(updateGreeting).observe(q('#account-open'),{childList:true,subtree:true})});
 const install=q('#install-app'),help=q('#install-help');const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 let canInstall=false;
 window.addEventListener('beforeinstallprompt',()=>{canInstall=true});
 window.addEventListener('appinstalled',()=>{install.closest('.app-install-card').hidden=true;help.hidden=true});
 if(standalone())install.closest('.app-install-card').hidden=true;
 install.addEventListener('click',()=>{if(canInstall)return;help.hidden=false;help.textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?'No Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”.':'No menu do navegador, escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.'});
}
if(document.body.classList.contains('staff-app')){
 const panel=q('#panel'),nav=q('.staff-nav');if(!panel||!nav)return;
 const sync=()=>{
  document.body.classList.toggle('staff-signed-in',!panel.hidden);
  const team=q('#users-tab'),security=nav.querySelector('[data-tab=security]');
  if(team?.classList.contains('active'))security?.classList.add('active');
  nav.querySelectorAll('[data-tab]').forEach(b=>{if(b.classList.contains('active'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 };
 new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(sync).observe(q('#users-tab'),{attributes:true,attributeFilter:['class']});
 // Existing admin.js owns all navigation, data fetching, and authorization.
 nav.addEventListener('click',()=>{setTimeout(()=>{window.scrollTo({top:0,behavior:'instant'});sync()},0)});
 document.addEventListener('click',e=>{if(e.target.closest('.team-entry,.team-back'))setTimeout(()=>{window.scrollTo({top:0,behavior:'instant'});sync()},0)});
 sync();
}
})();

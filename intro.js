(function(){
'use strict';
const DURATION=3000,KEY='vf-intro-seen-v18';
let active=null;
const publicApp=document.body.classList.contains('client-app');
const logo='./assets/marca-vf.png';
function wasSeen(){try{return sessionStorage.getItem(KEY)==='1'}catch{return false}}
function remember(){try{sessionStorage.setItem(KEY,'1')}catch{}}
function play(){
 if(active)return active;
 const dlg=document.createElement('dialog');dlg.id='vf-intro';dlg.setAttribute('aria-label','Abertura do Espaço Vanessa e Fabiana');dlg.setAttribute('aria-modal','true');dlg.tabIndex=-1;
 dlg.innerHTML='<div class="vf-intro-frame" aria-hidden="true"></div><div class="vf-intro-halo" aria-hidden="true"></div>' +(publicApp?'':'<button type="button" class="vf-intro-skip">Pular</button>')+ '<div class="vf-intro-content"><div class="vf-intro-orbit"><div class="vf-intro-arc" aria-hidden="true"></div><div class="vf-intro-arc alt" aria-hidden="true"></div><div class="vf-intro-spark one" aria-hidden="true"></div><div class="vf-intro-spark two" aria-hidden="true"></div><div class="vf-intro-spark three" aria-hidden="true"></div><div class="vf-intro-logo"><img alt="Logo V&F" src="'+logo+'" decoding="sync"></div></div><p class="vf-intro-kicker">ESPAÇO</p><p class="vf-intro-name">Vanessa <span>&amp;</span> Fabiana</p><div class="vf-intro-divider" aria-hidden="true"><i></i></div><div class="vf-intro-progress" aria-hidden="true"><span></span></div></div>';
 let resolve;active=new Promise(r=>{resolve=r});const result=active;let timer,finished=false;
 function finish(){
  if(finished)return;finished=true;clearTimeout(timer);try{if(dlg.open&&typeof dlg.close==='function')dlg.close()}catch{}dlg.remove();active=null;remember();resolve();
 }
 try{
  document.body.append(dlg);dlg.querySelector('.vf-intro-skip')?.addEventListener('click',finish);
  dlg.addEventListener('cancel',e=>{e.preventDefault();if(!publicApp)finish()});dlg.addEventListener('close',finish);
  if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
  dlg.focus({preventScroll:true});
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  timer=setTimeout(finish,reduce&&!publicApp?650:DURATION);
 }catch{finish()}
 return result;
}
const force=new URLSearchParams(location.search).get('intro')==='1';
const ready=(publicApp||!wasSeen()||force)?play():Promise.resolve();
window.VFIntro={ready,enter:play,replay:play};
document.addEventListener('click',e=>{if(e.target.closest('[data-vf-intro]')){e.preventDefault();play()}});
})();

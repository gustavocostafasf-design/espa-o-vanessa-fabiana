'use strict';
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{/* Booking is still available as a normal website. */})});
}
let installPrompt=null;
const button=document.getElementById('install-app');
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
  if(button)button.hidden=false;
});
if(button)button.addEventListener('click',async()=>{
  if(!installPrompt)return;
  const prompt=installPrompt;
  installPrompt=null;
  button.hidden=true;
  try{await prompt.prompt();await prompt.userChoice}catch{}
});
window.addEventListener('appinstalled',()=>{installPrompt=null;if(button)button.hidden=true});

// The installed experience stays at its own scale; normal browser pages retain accessibility zoom.
(function(){
 const mode=matchMedia('(display-mode: standalone)');
 const installed=()=>mode.matches||navigator.standalone===true;
 const meta=document.querySelector('meta[name=viewport]');
 const normal=meta?.content||'width=device-width, initial-scale=1, viewport-fit=cover';
 const apply=()=>{document.documentElement.classList.toggle('vf-installed',installed());if(meta)meta.content=installed()?'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover':normal};
 apply();mode.addEventListener?.('change',apply);
 for(const event of ['gesturestart','gesturechange','gestureend'])document.addEventListener(event,e=>{if(installed()&&e.cancelable)e.preventDefault()},{passive:false});
 for(const event of ['touchstart','touchmove'])document.addEventListener(event,e=>{if(installed()&&e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});
 document.addEventListener('wheel',e=>{if(installed()&&e.ctrlKey&&e.cancelable)e.preventDefault()},{passive:false});
})();

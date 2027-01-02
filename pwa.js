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

// Stop the iOS rubber-band at the screen edges, including older WebKit versions
// where CSS overscroll-behavior by itself does not reliably stop viewport bounce.
(function(){
 const root=document.documentElement;
 let startX=0,startY=0,lastY=0,axis='',path=[];
 function active(){return root.classList.contains('vf-installed')}
 function reset(){axis='';path=[]}
 document.addEventListener('touchstart',e=>{
  reset();if(!active()||e.touches.length!==1)return;
  const t=e.touches[0];startX=t.clientX;startY=lastY=t.clientY;
  path=e.composedPath();
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!active()||!path.length||e.touches.length!==1||!e.cancelable)return;
  const t=e.touches[0],dx=t.clientX-startX,dy=t.clientY-startY,delta=t.clientY-lastY;lastY=t.clientY;
  if(!axis){if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;axis=Math.abs(dx)>Math.abs(dy)?'x':'y'}
  // Do not block horizontal calendar swipes, gallery navigation or input controls.
  if(axis!=='y'||!delta||path.some(el=>el instanceof Element&&el.matches('input,select,textarea,[contenteditable="true"]')))return;
  for(const el of path){
   if(!(el instanceof Element)||el===document.body||el===root)continue;
   const overflow=getComputedStyle(el).overflowY;
   if(!/^(auto|scroll|overlay)$/.test(overflow))continue;
   const max=el.scrollHeight-el.clientHeight;
   if(max>1&&((delta>0&&el.scrollTop>0.5)||(delta<0&&el.scrollTop<max-0.5)))return;
  }
  // Gesture would travel beyond the content rather than scroll it.
  e.preventDefault();
 },{passive:false});
 document.addEventListener('touchend',reset,{passive:true});
 document.addEventListener('touchcancel',reset,{passive:true});
})();

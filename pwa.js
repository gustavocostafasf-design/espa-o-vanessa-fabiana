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

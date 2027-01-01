(function(){
'use strict';
// Only persist the session when the user opts in. A password is never stored.
const TEMP='vf-session-v4', KEEP='espaco-vf-auth-session-v1';
let remembered=false,inFlight=null;
function claims(token){try{const payload=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(payload.padEnd(Math.ceil(payload.length/4)*4,'=')))}catch{return {}}}
function normalize(data){
 if(!data||typeof data.access_token!=='string'||!data.access_token)return null;
 const exp=Number(data.expires_at)||Number(claims(data.access_token).exp)||Math.floor(Date.now()/1000)+Number(data.expires_in||3600);
 return {access_token:data.access_token,refresh_token:typeof data.refresh_token==='string'?data.refresh_token:null,expires_at:exp};
}
function readStored(persistent){try{return normalize(JSON.parse((persistent?localStorage:sessionStorage).getItem(persistent?KEEP:TEMP)||'null'))}catch{return null}}
function remove(persistent){try{(persistent?localStorage:sessionStorage).removeItem(persistent?KEEP:TEMP)}catch{}}
function store(persistent,value){try{(persistent?localStorage:sessionStorage).setItem(persistent?KEEP:TEMP,JSON.stringify(value));return true}catch{return false}}
function read(){
 const persistent=readStored(true);
 if(persistent){remembered=true;return persistent}
 remembered=false;return readStored(false);
}
function write(data,keep=remembered){
 if(!data){remembered=false;remove(true);remove(false);return null}
 const s=normalize(data);if(!s)throw Error('Não foi possível iniciar a sessão.');
 if(keep&&s.refresh_token&&store(true,s)){
  remembered=true;remove(false);
 }else{
  remembered=false;remove(true);store(false,s);
 }
 return s;
}
function sameSession(a,b){
 const ac=claims(a.access_token),bc=claims(b.access_token);
 if(ac.session_id&&bc.session_id)return ac.session_id===bc.session_id&&ac.sub===bc.sub;
 if(ac.sub&&bc.sub)return ac.sub===bc.sub;
 return a.access_token===b.access_token||a.refresh_token===b.refresh_token;
}
function current(s){
 if(!s||!remembered)return s;
 const active=readStored(true);
 if(!active||!sameSession(s,active))throw Error('A sessão foi encerrada ou alterada. Entre novamente.');
 return active;
}
async function fresh(s,exchange){
 if(!s)return null;
 if(inFlight)return inFlight;
 const run=async()=>{
  const active=current(s);
  if(!active.refresh_token||active.expires_at>Date.now()/1000+60)return active;
  const data=await exchange(active.refresh_token);
  // Do not restore a session that has been signed out or replaced from another tab.
  if(remembered){const latest=current(active);if(latest.refresh_token!==active.refresh_token)return latest}
  return write(data);
 };
 const operation=remembered&&typeof navigator.locks?.request==='function'
  ?navigator.locks.request('espaco-vf-session-refresh-v1',run):run();
 inFlight=Promise.resolve(operation).finally(()=>{inFlight=null});
 return inFlight;
}
window.addEventListener('storage',event=>{
 if(event.key!==KEEP||!remembered)return;
 try{
  const old=normalize(JSON.parse(event.oldValue||'null')),next=normalize(JSON.parse(event.newValue||'null'));
  if(!next||!old||!sameSession(old,next))location.reload();
 }catch{location.reload()}
});
window.VFSession={read,write,fresh,get remembered(){return remembered}};
})();

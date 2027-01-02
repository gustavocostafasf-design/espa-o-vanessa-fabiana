(function(){
'use strict';
const BASE='https://oposzcwhxiuglavwaqza.supabase.co',KEY='sb_publishable_77dt2mdt430ZqjTfoACJQA_NT9S9v01';
const $=id=>document.getElementById(id),dlg=$('account-dialog'),body=$('account-body');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q=o=>new URLSearchParams(o).toString(),digits=s=>String(s??'').replace(/\D/g,'');
const root=()=> 'https://gustavocostafasf-design.github.io/espa-o-vanessa-fabiana/';
const money=v=>v==null?'Valor a consultar':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const status=s=>({pendente:'Aguardando confirmação',confirmado:'Confirmado',cancelado:'Cancelado',concluido:'Concluído'}[s]||s);
const fmt=t=>new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
let session=null,user=null,profile=null,staff=null,mode='login',busy=false,historyRun=0;
const put=(s,keep)=>{session=window.VFSession.write(s,keep);return session};
const saved=()=>window.VFSession.read();
function errorText(j){const msg=j?.msg||j?.message||j?.error_description||j?.error||'Não foi possível completar a operação.';if(/invalid login credentials/i.test(msg))return 'E-mail ou senha incorretos.';if(/email not confirmed/i.test(msg))return 'Confirme seu e-mail antes de entrar.';if(/rate limit/i.test(msg))return 'Limite de tentativas atingido. Tente novamente mais tarde.';return msg}
async function request(path,opts={},auth=true){
 if(auth&&session)session=await window.VFSession.fresh(session,token=>request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:token})},false));
 const headers={apikey:KEY,'Content-Type':'application/json',...opts.headers};if(auth&&session?.access_token)headers.Authorization='Bearer '+session.access_token;
 const r=await fetch(BASE+path,{...opts,headers});let j;try{j=await r.json()}catch{j=null}if(!r.ok){const e=Error(errorText(j));e.status=r.status;throw e}return j;
}
function notice(t){const n=$('account-msg');if(n){n.textContent=t||'';n.classList.toggle('notice',!!t)}}
function open(){if(!dlg.open)dlg.showModal()}
function header(){ $('account-open').textContent=staff?'Meu painel':profile?'Minha conta':user?'Completar cadastro':'Entrar / Minha conta'}
function formProfile(n='',p=''){return '<label class="field">Nome completo<input id="acct-name" required minlength="3" maxlength="90" autocomplete="name" value="'+esc(n)+'"></label><label class="field">WhatsApp com DDD<input id="acct-phone" required inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(00) 00000-0000" value="'+esc(p)+'"></label>'}
function fields(){const name=$('acct-name').value.trim(),phone=digits($('acct-phone').value);if(name.length<3||!/^\d{10,13}$/.test(phone))throw Error('Informe seu nome e WhatsApp com DDD.');return{nome:name,telefone:phone}}
async function fetchProfile(){const rows=await request('/rest/v1/espaco_perfis_clientes?'+q({select:'user_id,nome,telefone,email',user_id:'eq.'+user.id}));return rows[0]||null}
async function saveProfile(values){
 const data=await request('/rest/v1/espaco_perfis_clientes'+(profile?'?'+q({user_id:'eq.'+user.id}):''),{method:profile?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(profile?values:{user_id:user.id,...values})});
 profile=data[0];if(!profile)throw Error('Não foi possível salvar seu perfil.');header();return profile;
}
async function identify({redirectStaff=true,animate=false}={}){
 user=await request('/auth/v1/user');
 const roles=await request('/rest/v1/espaco_admins?'+q({select:'perfil',user_id:'eq.'+user.id}));
 staff=roles[0]?.perfil||null;
 if(staff){header();if(animate)await window.VFIntro?.enter();else await window.VFIntro?.ready;if(redirectStaff){location.assign('./agenda.html?v=18.0');return 'staff'}return 'staff'}
 profile=await fetchProfile();
 if(!profile){const m=user.user_metadata||{},nome=String(m.full_name||'').trim(),telefone=digits(m.phone);if(nome.length>=3&&nome.length<=90&&/^\d{10,13}$/.test(telefone)){try{await saveProfile({nome,telefone})}catch{profile=await fetchProfile()}}}
 if(animate)await window.VFIntro?.enter();else await window.VFIntro?.ready;header();return profile?'customer':'incomplete';
}
function draw(which='login',message='',emailValue=''){
 mode=which;
 dlg.classList.toggle('vf-auth-dialog',['login','signup','forgot','resend','reset'].includes(which));
 const titles={login:'Entrar na minha conta',signup:'Criar minha conta',forgot:'Recuperar senha',resend:'Reenviar confirmação',reset:'Nova senha',profile:'Completar cadastro',history:'Minha conta'};
 $('account-title').textContent=titles[which]||'Minha conta';
 if(['login','signup','forgot','resend'].includes(which)){
 body.innerHTML='<div class="vf-login-brand"><button type="button" class="vf-login-logo" data-vf-intro aria-label="Rever abertura do aplicativo"><img src="./assets/marca-vf.png" alt="Logo V&amp;F" width="108" height="108" decoding="async"></button><small>ESPAÇO</small><strong>Vanessa &amp; Fabiana</strong></div><form id="account-form">'+(which==='signup'?formProfile():'')+'<label class="field">E-mail<input id="acct-email" type="email" required autocomplete="username" value="'+esc(emailValue)+'"></label>'+(['forgot','resend'].includes(which)?'':'<label class="field">Senha<input id="acct-password" type="password" required '+(which==='signup'?'minlength="10" autocomplete="new-password"':'autocomplete="current-password"')+'></label>')+(which==='signup'?'<p class="account-note">Use pelo menos 10 caracteres. Você receberá um e-mail para confirmar o cadastro.</p>':'')+(which==='login'?'<label class="remember-login"><input id="acct-remember" type="checkbox"><span>Lembrar login neste aparelho</span></label>':'')+'<p id="account-msg" role="status"></p><button class="primary account-full" type="submit">'+(which==='signup'?'Criar conta':which==='forgot'?'Enviar link de recuperação':which==='resend'?'Reenviar e-mail de confirmação':'Entrar')+'</button></form><div class="account-links">'+(which==='login'?'<button class="secondary" data-account="signup">Criar conta</button><button class="secondary" data-account="forgot">Esqueci minha senha</button><button class="secondary" data-account="resend">Reenviar confirmação</button>':'<button class="secondary" data-account="login">Voltar ao login</button>')+'</div>';
 }else if(which==='reset'){body.innerHTML='<form id="account-form"><label class="field">Nova senha<input id="acct-password" type="password" required minlength="10" autocomplete="new-password"></label><p id="account-msg" role="status"></p><button class="primary account-full">Salvar senha</button></form>'}
 else if(which==='profile'){const m=user?.user_metadata||{};body.innerHTML='<form id="account-form">'+formProfile(m.full_name||'',m.phone||'')+'<p id="account-msg" role="status"></p><button class="primary account-full">Salvar cadastro</button></form><button class="secondary account-full" data-account="logout">Sair</button>'}
 else if(which==='history'){
 body.innerHTML='<div class="account-summary"><b>'+esc(profile.nome)+'</b><p>'+esc(user.email)+'</p><p>WhatsApp: '+esc(profile.telefone)+'</p></div><div class="account-links"><button class="primary" data-account="book">Novo agendamento</button><button class="secondary" data-account="logout">Sair</button></div><label class="remember-login"><input id="acct-keep" type="checkbox" '+(window.VFSession.remembered?'checked':'')+'><span>Lembrar login neste aparelho</span></label><p id="acct-keep-msg" class="muted" role="status"></p><h3 class="account-heading">Meus agendamentos</h3><div id="my-history" aria-live="polite"><p class="loading">Carregando…</p></div><details class="account-edit"><summary>Editar meus dados</summary><form id="account-form">'+formProfile(profile.nome,profile.telefone)+'<p id="account-msg" role="status"></p><button class="primary account-full">Salvar dados</button></form></details>';loadHistory();
 }
 if($('account-form'))$('account-form').onsubmit=submit;
 if($('acct-keep'))$('acct-keep').onchange=async e=>{
  const input=e.currentTarget;input.disabled=true;
  try{await request('/auth/v1/user');put(session,input.checked);input.checked=window.VFSession.remembered;$('acct-keep-msg').textContent=input.checked?'Login lembrado neste aparelho.':'Login não será lembrado ao fechar o aplicativo.'}
  catch(err){input.checked=window.VFSession.remembered;$('acct-keep-msg').textContent=err.message}finally{input.disabled=false}
 };

 if(message)notice(message);
}
async function submit(e){
 e.preventDefault();if(busy)return;busy=true;const btn=e.target.querySelector('[type=submit]')||e.target.querySelector('button');btn.disabled=true;notice('Aguarde…');
 try{
  if(mode==='resend'){const email=$('acct-email').value.trim();await request('/auth/v1/resend?'+q({redirect_to:root()}),{method:'POST',body:JSON.stringify({type:'signup',email})},false);draw('login','Se houver cadastro pendente, confira a caixa de entrada e o spam.',email);return}
  if(mode==='forgot'){await request('/auth/v1/recover?'+q({redirect_to:root()}),{method:'POST',body:JSON.stringify({email:$('acct-email').value.trim()})},false);draw('login','Se a conta estiver cadastrada, confira seu e-mail.');return}
  if(mode==='reset'){await request('/auth/v1/user',{method:'PUT',body:JSON.stringify({password:$('acct-password').value})});const result=await identify();if(result!=='staff')draw(result==='customer'?'history':'profile','Senha atualizada.');return}
  if(mode==='profile'||mode==='history'){await saveProfile(fields());draw('history','Cadastro atualizado.');return}
  const email=$('acct-email').value.trim(),password=$('acct-password').value;
  if(mode==='signup'){
   const v=fields();
   const data=await request('/auth/v1/signup?'+q({redirect_to:root()}),{method:'POST',body:JSON.stringify({email,password,data:{full_name:v.nome,phone:v.telefone}})},false);
   if(!data?.access_token){draw('login','Enviamos a confirmação para o e-mail informado. Confirme o cadastro e depois entre com sua senha.',email);return}put(data,false);
  }else{
   const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false);put(data,!!$('acct-remember')?.checked);
  }
  const result=await identify({animate:true});if(result==='staff')return;draw(result==='customer'?'history':'profile');if(result==='customer'&&document.getElementById('booking')?.open){dlg.close();window.dispatchEvent(new Event('vf-account-ready'))}
 }catch(err){notice(err.message)}finally{busy=false;btn.disabled=false}
}
async function loadHistory(){
 const run=++historyRun;try{const all=[];for(let off=0;;off+=500){const rows=await request('/rest/v1/espaco_agendamentos?'+q({select:'id,servico,profissional,inicio,fim,status,valor_previsto',cliente_usuario_id:'eq.'+user.id,order:'inicio.desc,id.asc',limit:'500',offset:String(off)}));all.push(...rows);if(rows.length<500)break}
 if(run!==historyRun||!$('my-history'))return;$('my-history').innerHTML=all.length?all.map(r=>'<article class="my-booking"><div><b>'+esc(r.servico)+'</b><p>'+esc(r.profissional)+' · '+esc(fmt(r.inicio))+'</p><p>'+esc(money(r.valor_previsto))+'</p></div><span class="booking-status '+esc(r.status)+'">'+esc(status(r.status))+'</span></article>').join(''):'<p class="loading">Você ainda não tem agendamentos.</p>';
 }catch(e){if(run===historyRun&&$('my-history'))$('my-history').innerHTML='<p class="notice">'+esc(e.message)+'</p>'}
}
$('account-open').onclick=async()=>{await ready;if(staff){location.assign('./agenda.html?v=18.0');return}draw(profile?'history':user?'profile':'login');open()};
$('account-close').onclick=()=>dlg.close();
body.onclick=async e=>{const b=e.target.closest('[data-account]');if(!b)return;const a=b.dataset.account;if(a==='logout'){try{await request('/auth/v1/logout',{method:'POST'})}catch{}put(null);user=null;staff=null;profile=null;header();draw('login');return}if(a==='book'){dlg.close();document.querySelector('[data-start]')?.click();return}draw(a,'',$('acct-email')?.value||'')};
const ready=(async()=>{
 try{const hash=new URLSearchParams(location.hash.slice(1));if(hash.get('token_hash')&&['recovery','signup','email'].includes(hash.get('type'))){const data=await request('/auth/v1/verify',{method:'POST',body:JSON.stringify({token_hash:hash.get('token_hash'),type:hash.get('type')})},false);put(data,false);history.replaceState(null,'',location.pathname+location.search);if(hash.get('type')==='recovery'){draw('reset');open();return}}
 else if(hash.get('access_token')){put({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token'),expires_at:Number(hash.get('expires_at')||Date.now()/1000+3600)},false);history.replaceState(null,'',location.pathname+location.search);if(hash.get('type')==='recovery'){draw('reset');open();return}}
 else put(saved());
 if(hash.get('error_description')){history.replaceState(null,'',location.pathname+location.search);draw('login','O link expirou ou não é válido. Entre ou toque em Reenviar confirmação.');open()}
 if(session){const preview=new URLSearchParams(location.search).has('catalogo');const result=await identify({redirectStaff:!preview});if(result==='incomplete'){draw('profile');open()}else if(result==='customer'&&(hash.get('access_token')||hash.get('token_hash'))){draw('history');open()}}
 }catch(e){put(null);user=null;profile=null;staff=null;header();if(location.hash){history.replaceState(null,'',location.pathname+location.search);draw('login','Não foi possível validar o link. Entre novamente.');open()}}
})();
window.VFAccount={ready,get profile(){return profile},get token(){return session?.access_token||null},async access(){await ready;if(profile){if(session?.expires_at<Date.now()/1000+60)try{await request('/auth/v1/user')}catch{put(null);profile=null;user=null;header()}if(profile)return true}if(staff){draw('login','Entre com uma conta de cliente para agendar.');try{await request('/auth/v1/logout',{method:'POST'})}catch{}put(null);staff=null;user=null;header()}draw(user?'profile':'login');open();return false}};
})();

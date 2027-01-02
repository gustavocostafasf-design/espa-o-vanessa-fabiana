(function(){
'use strict';
const $=id=>document.getElementById(id);
const isStaff=document.body.classList.contains('staff-app'),scope=isStaff?'staff-'+(document.body.dataset.portal||'login'):'client';
const key='vf-preferences-v22-'+scope;
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}};
let prefs=read();
// New clients remember contact details by default; explicit opt-outs are preserved.
const rememberContact=()=>!isStaff&&prefs.remember!==false;
function save(){try{localStorage.setItem(key,JSON.stringify(prefs));return true}catch{return false}}
function status(id,text){const el=$(id);if(el)el.textContent=text}
function apply(){document.body.classList.toggle('vf-large-text',!!prefs.large);if($('vf-large-text'))$('vf-large-text').checked=!!prefs.large}
apply();
if($('vf-large-text'))$('vf-large-text').onchange=e=>{prefs.large=e.target.checked;apply();if(!save())status(isStaff?'staff-settings-msg':'client-settings-msg','Preferência não pôde ser guardada neste aparelho.')};
const link=new URL('./',location.href).href;
async function share(id){
 try{if(navigator.share){await navigator.share({title:'Espaço Vanessa & Fabiana',url:link});return}if(navigator.clipboard){await navigator.clipboard.writeText(link);status(id,'Link copiado.');return}}
 catch(e){if(e.name==='AbortError')return}
 const el=$(id);if(el){el.replaceChildren();const input=document.createElement('input');input.type='url';input.value=link;input.readOnly=true;input.setAttribute('aria-label','Link para clientes');el.append(input);input.select()}
}
const shareButton=$(isStaff?'staff-share':'client-share');if(shareButton)shareButton.onclick=()=>share(isStaff?'staff-settings-msg':'client-settings-msg');
if(!isStaff){
 const favorite=$('client-favorite'),remember=$('client-remember');
 if(favorite){favorite.value=['all','Vanessa','Fabiana'].includes(prefs.favorite)?prefs.favorite:'all';favorite.onchange=()=>{prefs.favorite=favorite.value;if(!save())status('client-settings-msg','Não foi possível salvar.');else status('client-settings-msg','Preferência salva.')}}
 if(remember){remember.checked=rememberContact();remember.onchange=()=>{prefs.remember=remember.checked;if(!prefs.remember){delete prefs.contact;window.dispatchEvent(new Event('vf-clear-private'))}save();status('client-settings-msg',prefs.remember?'Seus dados serão lembrados após o próximo agendamento.':'Seus dados não serão lembrados.')}}
 if($('client-clear'))$('client-clear').onclick=()=>{delete prefs.contact;window.dispatchEvent(new Event('vf-clear-private'));save();status('client-settings-msg','Dados locais apagados. Agendamentos enviados não foram apagados.')};
}else{
 const startup=$('staff-start-page');
 if(startup){startup.value=['appointments','clients','finance','services','security'].includes(prefs.startup)?prefs.startup:'appointments';startup.onchange=()=>{prefs.startup=startup.value;save();status('staff-settings-msg','Tela inicial salva neste aparelho.')}}
 const install=$('staff-install');if(install)install.onclick=()=>{status('staff-settings-msg',(navigator.standalone||matchMedia('(display-mode: standalone)').matches)?'O aplicativo já está instalado.':/iPhone|iPad|iPod/.test(navigator.userAgent)?'No Safari: Compartilhar → Adicionar à Tela de Início.':'No menu do navegador, selecione Instalar aplicativo.')};
}
window.VFPreferences={
 rememberContact,
 favorite:()=>['Vanessa','Fabiana'].includes(prefs.favorite)?prefs.favorite:'all',
 contact:()=>rememberContact()&&prefs.contact?prefs.contact:null,
 saveContact:(name,phone)=>{if(rememberContact()){prefs.contact={name,phone};save()}},
 staffTab:()=>isStaff&&['appointments','clients','finance','services','security'].includes(prefs.startup)?prefs.startup:'appointments'
};
})();

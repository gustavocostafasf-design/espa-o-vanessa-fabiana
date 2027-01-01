const base=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
const q=(x:Record<string,string>)=>new URLSearchParams(x).toString();
async function db(path:string,opts:RequestInit={}){const r=await fetch(base+'/rest/v1/'+path,{...opts,headers:{...headers,...opts.headers}});const j=await r.json().catch(()=>null);if(!r.ok)throw new Error('Não foi possível atualizar a agenda.');return j}
const localDay=(date:string)=>new Date(date).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const localTime=(date:string)=>new Date(date).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
const money=(v:number|null)=>v==null?'Consultar valor':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 if(req.method!=='POST')return json({error:'Método inválido.'},405);
 try{
 const token=req.headers.get('Authorization');if(!token?.startsWith('Bearer '))return json({error:'Sessão necessária.'},401);
 const ar=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:token}});if(!ar.ok)return json({error:'Sessão inválida.'},401);
 const u=await ar.json(),rs=await db('espaco_admins?'+q({user_id:'eq.'+u.id,select:'perfil'})),role=rs[0]?.perfil;
 const scopes:Record<string,string>={'figueiredov231@gmail.com':'Vanessa Figueiredo','fabianacsantos79@gmail.com':'Fabiana dos Santos'};
 const email=String(u.email||'').toLowerCase(),allowed=role==='superadmin'&&email==='gustavocosta.fasf@gmail.com'?null:role==='administrador'?scopes[email]:undefined;
 if(allowed===undefined)return json({error:'Acesso não autorizado.'},403);
 const b=await req.json();if(!['confirm','prepare'].includes(b.action)||typeof b.id!=='string'||!/^[-0-9a-f]{36}$/i.test(b.id))return json({error:'Solicitação inválida.'},400);
 const list=await db('espaco_agendamentos?'+q({id:'eq.'+b.id,select:'id,nome,telefone,profissional,servico,inicio,fim,status,valor_previsto,whatsapp_autorizado'}));let a=list[0];
 if(!a||(allowed&&a.profissional!==allowed))return json({error:'Agendamento não autorizado.'},403);
 if(b.action==='confirm'&&a.status==='pendente'){
  const changed=await db('espaco_agendamentos?'+q({id:'eq.'+a.id,status:'eq.pendente'}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'confirmado'})});
  if(!changed.length)return json({error:'A agenda foi alterada. Atualize.'},409);
  a=changed[0];
 }
 if(a.status!=='confirmado')return json({error:'O horário não está confirmado.'},409);
 if(b.open_whatsapp!==true)return json({ok:true,notification:'sem_abertura'});
 // A draft is opened only with recorded customer permission or a staff member confirming permission received separately. Never falsify the stored customer consent.
 if(!a.whatsapp_autorizado&&b.contato_autorizado!==true)return json({ok:true,notification:'sem_consentimento'});
 const out=await db('espaco_notificacoes?'+q({agendamento_id:'eq.'+a.id,inicio:'eq.'+a.inicio,select:'id,estado'}));
 const state=out[0]?.estado||'pendente';
 // Never send a message through a third-party API. Keep old delivery states intact.
 if(['aceito','enviando','verificar','obsoleto'].includes(state))return json({ok:true,notification:state});
 const digits=String(a.telefone).replace(/\D/g,''),to=digits.length===10||digits.length===11?'55'+digits:digits;
 if(!/^55[1-9][0-9]{9,10}$/.test(to))return json({ok:true,notification:'telefone_invalido'});
 const msg=['Olá, '+a.nome+'! 😊','Seu agendamento no *Espaço Vanessa & Fabiana* foi confirmado!','','*Profissional:* '+a.profissional,'*Serviço:* '+a.servico,'*Data:* '+localDay(a.inicio),'*Horário:* '+localTime(a.inicio),'*Valor:* '+money(a.valor_previsto),'','Até lá! 💖'].join('\n');
 return json({ok:true,notification:'manual',whatsapp_url:'https://wa.me/'+to+'?text='+encodeURIComponent(msg)});
 }catch{return json({error:'Não foi possível concluir a operação. Atualize a agenda antes de tentar novamente.'},503)}
});

const base=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
const q=(x:Record<string,string>)=>new URLSearchParams(x).toString();
async function db(path:string,opts:RequestInit={}){const r=await fetch(base+'/rest/v1/'+path,{...opts,headers:{...headers,...opts.headers}});const j=await r.json().catch(()=>null);if(!r.ok)throw new Error('Não foi possível atualizar a agenda.');return j}
const localDay=(date:string)=>new Date(date).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const localTime=(date:string)=>new Date(date).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
const money=(v:number|null)=>v==null?'Consultar valor':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
async function mark(id:string,state:string,message_id?:string){await db('espaco_notificacoes?'+q({id:'eq.'+id}),{method:'PATCH',body:JSON.stringify({estado:state,atualizado_em:new Date().toISOString(),...(message_id?{mensagem_id:message_id}:{})})})}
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
 const b=await req.json();if(!['confirm','retry'].includes(b.action)||typeof b.id!=='string'||!/^[-0-9a-f]{36}$/i.test(b.id))return json({error:'Solicitação inválida.'},400);
 const list=await db('espaco_agendamentos?'+q({id:'eq.'+b.id,select:'id,nome,telefone,profissional,servico,inicio,fim,status,valor_previsto,whatsapp_autorizado'}));let a=list[0];
 if(!a||(allowed&&a.profissional!==allowed))return json({error:'Agendamento não autorizado.'},403);
 if(b.action==='confirm'&&a.status==='pendente'){
  const changed=await db('espaco_agendamentos?'+q({id:'eq.'+a.id,status:'eq.pendente'}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'confirmado'})});
  if(!changed.length)return json({error:'A agenda foi alterada. Atualize.'},409);
  a=changed[0];
 }
 if(a.status!=='confirmado')return json({error:'O horário não está confirmado.'},409);
 if(!a.whatsapp_autorizado)return json({ok:true,notification:'sem_consentimento'});
 const out=await db('espaco_notificacoes?'+q({agendamento_id:'eq.'+a.id,inicio:'eq.'+a.inicio,select:'id,estado'}));const n=out[0];if(!n)return json({ok:true,notification:'pendente'});
 if(['aceito','enviando','verificar','obsoleto'].includes(n.estado))return json({ok:true,notification:n.estado});
 const prefix=a.profissional==='Vanessa Figueiredo'?'VF_WA_VANESSA':'VF_WA_FABIANA';
 const phoneId=Deno.env.get(prefix+'_PHONE_ID'),accessToken=Deno.env.get(prefix+'_TOKEN'),template=Deno.env.get(prefix+'_TEMPLATE'),version=Deno.env.get('VF_WA_GRAPH_VERSION');
 if(!phoneId||!accessToken||!template||!version||!/^v\d+\.\d+$/.test(version)||!/^\d+$/.test(phoneId)){await mark(n.id,'aguardando_configuracao');return json({ok:true,notification:'aguardando_configuracao'})}
 const claimed=await db('espaco_notificacoes?'+q({id:'eq.'+n.id,estado:'in.(pendente,aguardando_configuracao,falhou)'}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({estado:'enviando',atualizado_em:new Date().toISOString()})});
 if(!claimed.length)return json({ok:true,notification:'enviando'});
 const current=(await db('espaco_agendamentos?'+q({id:'eq.'+a.id,select:'inicio,status'})))[0];
 if(!current||current.status!=='confirmado'||current.inicio!==a.inicio){await mark(n.id,'obsoleto');return json({ok:true,notification:'obsoleto'})}
 const digits=String(a.telefone).replace(/\D/g,''),to=digits.length===10||digits.length===11?'55'+digits:digits;
 const params=[a.nome,a.servico,a.profissional,localDay(a.inicio),localTime(a.inicio),money(a.valor_previsto)].map(text=>({type:'text',text:String(text)}));
 try{
 const res=await fetch('https://graph.facebook.com/'+version+'/'+phoneId+'/messages',{method:'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to,type:'template',template:{name:template,language:{code:'pt_BR'},components:[{type:'body',parameters:params}]}}),signal:AbortSignal.timeout(15000)});
 const result=await res.json().catch(()=>null);
 if(res.ok&&result?.messages?.[0]?.id){await mark(n.id,'aceito',result.messages[0].id);return json({ok:true,notification:'aceito'})}
 if(!res.ok&&res.status>=400&&res.status<500){await mark(n.id,'falhou');return json({ok:true,notification:'falhou'})}
 await mark(n.id,'verificar');return json({ok:true,notification:'verificar'});
 }catch{await mark(n.id,'verificar');return json({ok:true,notification:'verificar'})}
 }catch{return json({error:'Não foi possível concluir a operação. Atualize a agenda antes de tentar novamente.'},503)}
});

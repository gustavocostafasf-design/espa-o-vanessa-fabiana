const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 if(req.method!=='POST')return json({error:'Método inválido.'},405);
 try{
  const token=req.headers.get('Authorization');
  if(!token?.startsWith('Bearer '))return json({error:'Entre na sua conta.'},401);
  const ver=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:token}});
  if(!ver.ok)return json({error:'Sessão inválida.'},401);
  const user=await ver.json();
  const result=await fetch(base+'/rest/v1/espaco_admins?'+new URLSearchParams({user_id:'eq.'+user.id,select:'perfil'}),{headers});
  if(!result.ok)return json({error:'Não foi possível verificar a autorização.'},503);
  const roles=await result.json(), role=roles[0]?.perfil;
  const identities:Record<string,string>={'figueiredov231@gmail.com':'Vanessa Figueiredo','fabianacsantos79@gmail.com':'Fabiana dos Santos'};
  const email=String(user.email||'').toLowerCase();
  const professional=role==='superadmin'?null:identities[email];
  if(!(role==='superadmin'&&email==='gustavocosta.fasf@gmail.com')&&!(role==='administrador'&&professional))return json({error:'Acesso não autorizado.'},403);
  const b=await req.json();
  if(b.action!=='complete'||typeof b.id!=='string'||!/^[-a-f0-9]{36}$/i.test(b.id)||typeof b.amount!=='number'||!Number.isFinite(b.amount)||b.amount<0||b.amount>99999999.99||!['Pix','Dinheiro','Cartão de crédito','Cartão de débito','Outro','Cortesia'].includes(b.method)|| (b.amount===0)!==(b.method==='Cortesia')||typeof b.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.date))return json({error:'Preencha o valor, forma de pagamento e data corretamente.'},400);
  const done=await fetch(base+'/rest/v1/rpc/espaco_concluir_atendimento',{method:'POST',headers,body:JSON.stringify({p_id:b.id,p_ator:user.id,p_profissional:professional,p_valor:b.amount,p_forma:b.method,p_data:b.date})});
  if(!done.ok){const err=await done.json().catch(()=>({}));return json({error:err.code==='42501'?'Agendamento não autorizado.':err.code==='23514'?err.message:err.code==='23505'?'Atendimento já registrado.':'Não foi possível concluir o atendimento.'},err.code==='42501'?403:409)}
  return json({ok:true});
 }catch{return json({error:'Serviço indisponível. Tente novamente.'},503)}
});

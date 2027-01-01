const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const requireAccount=Deno.env.get('VF_REQUIRE_CUSTOMER_ACCOUNT')==='true';
const headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization, apikey','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
class HttpError extends Error{status:number;constructor(message:string,status=400){super(message);this.status=status}}
async function db(path:string,options:RequestInit={}){const res=await fetch(base+'/rest/v1/'+path,{...options,headers:{...headers,...options.headers}});const data=await res.json();if(!res.ok){if(data.code==='23514')throw new HttpError('Horário indisponível. Volte e escolha outro.',409);if(data.code==='23P01'||data.code==='23505')throw new HttpError('Este horário acabou de ser ocupado. Volte e escolha outro.',409);console.error('db',res.status,data.code);throw new HttpError('Não foi possível acessar a agenda agora.',503)}return data}
const query=(obj:Record<string,string>)=>new URLSearchParams(obj).toString();
async function service(id:unknown){if(typeof id!=='string'||!/^[-a-z]+$/.test(id))throw new HttpError('Selecione um serviço.');const rows=await db('espaco_servicos?'+query({id:'eq.'+id,ativo:'eq.true',select:'*'}));if(!rows.length)throw new HttpError('Serviço indisponível.',404);return rows[0]}
function dateInfo(date:unknown){if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new HttpError('Data inválida.');const d=new Date(date+'T12:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)throw new HttpError('Data inválida.');const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+365);if(date<today||date>end.toISOString().slice(0,10))throw new HttpError('Escolha uma data nos próximos 365 dias.');return {date,open:d.getUTCDay()>=2&&d.getUTCDay()<=6}}
const toISO=(date:string,time:string)=>new Date(date+'T'+time+':00-03:00').toISOString();
async function slots(date:string,s:{profissional:string,duracao_min:number},open:boolean){
 if(!open)return [];
 const start=toISO(date,'07:00');
 const tomorrow=new Date(date+'T12:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
 const end=toISO(tomorrow.toISOString().slice(0,10),'00:00');
 const rows=await db('espaco_agendamentos?'+query({select:'inicio,fim',profissional:'eq.'+s.profissional,status:'neq.cancelado',inicio:'lt.'+end,fim:'gt.'+start}));
 const out:string[]=[];
 for(const [first,last] of [[420,600],[780,1050]])for(let min=first;min<=last;min+=15){
  const finish=min+s.duracao_min;
  if((min<=600&&finish>780)||finish>=1440)continue;
  const t=String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
  const a=Date.parse(toISO(date,t)),b=a+s.duracao_min*60000;
  if(a>Date.now()&&!rows.some((r:{inicio:string,fim:string})=>Date.parse(r.inicio)<b&&Date.parse(r.fim)>a))out.push(t)
 }
 return out
}
Deno.serve(async(req)=>{if(req.method==='OPTIONS')return new Response(null,{headers:cors});if(req.method!=='POST')return json({error:'Método não permitido.'},405);try{if(Number(req.headers.get('content-length'))>8192)throw new HttpError('Solicitação inválida.');const b=await req.json();
if(b.action==='catalog'){const services=await db('espaco_servicos?'+query({select:'id,profissional,nome,duracao_min,preco,foto',ativo:'eq.true',order:'ordem.asc'}));return json({services,require_account:requireAccount})}
if(b.action==='availability'||b.action==='book'){const s=await service(b.service_id);const {date,open}=dateInfo(b.date);const available=await slots(date,s,open);if(b.action==='availability')return json({slots:available});
const name=typeof b.name==='string'?b.name.trim():'';const phone=typeof b.phone==='string'?b.phone.replace(/\D/g,''):'';if(name.length<3||name.length>90||!/^\d{10,13}$/.test(phone))throw new HttpError('Informe nome e telefone válidos.');if(!available.includes(b.time))throw new HttpError('Horário indisponível. Volte e escolha outro.',409);
const token=req.headers.get('Authorization');let userId:string|null=null;
if(token?.startsWith('Bearer ')){
 const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:token}});if(!auth.ok)throw new HttpError('Sua sessão expirou. Entre novamente.',401);const u=await auth.json();
 const profiles=await db('espaco_perfis_clientes?'+query({user_id:'eq.'+u.id,select:'user_id'}));if(!profiles.length)throw new HttpError('Complete seu cadastro antes de agendar.',403);
 const admins=await db('espaco_admins?'+query({user_id:'eq.'+u.id,select:'perfil'}));if(admins.length)throw new HttpError('Use uma conta de cliente para agendar.',403);userId=u.id;
}else if(requireAccount||b.guest!==true)throw new HttpError('Entre na sua conta antes de agendar.',401);
const data=await db('espaco_agendamentos?select=id',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({nome:name,telefone:phone,profissional:s.profissional,servico:s.nome,inicio:toISO(date,b.time),duracao_min:s.duracao_min,status:'pendente',cliente_usuario_id:userId,valor_previsto:s.preco,whatsapp_autorizado:b.whatsapp_opt_in===true})});return json({id:data[0].id,status:'pendente'},201)}
throw new HttpError('Solicitação inválida.');
}catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);console.error('espaco v7',e instanceof Error?e.name:'error');return json({error:'Não foi possível concluir. Tente novamente.'},500)}});

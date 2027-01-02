const base=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization, apikey','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
class HttpError extends Error{status:number;constructor(message:string,status=400){super(message);this.status=status}}
async function db(path:string,options:RequestInit={}){const res=await fetch(base+'/rest/v1/'+path,{...options,headers:{...headers,...options.headers}});const data=await res.json();if(!res.ok){if(data.code==='23514')throw new HttpError('Horário indisponível. Volte e escolha outro.',409);if(data.code==='23P01'||data.code==='23505')throw new HttpError('Este horário acabou de ser ocupado. Volte e escolha outro.',409);console.error('db',res.status,data.code);throw new HttpError('Não foi possível acessar a agenda agora.',503)}return data}
const query=(obj:Record<string,string>)=>new URLSearchParams(obj).toString();
async function service(id:unknown){if(typeof id!=='string'||!/^[-a-z]+$/.test(id))throw new HttpError('Selecione um serviço.');const rows=await db('espaco_servicos?'+query({id:'eq.'+id,ativo:'eq.true',select:'*'}));if(!rows.length)throw new HttpError('Serviço indisponível.',404);return rows[0]}
function dateInfo(date:unknown){if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new HttpError('Data inválida.');const d=new Date(date+'T12:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)throw new HttpError('Data inválida.');const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+365);if(date<today||date>end.toISOString().slice(0,10))throw new HttpError('Escolha uma data nos próximos 365 dias.');return {date,open:d.getUTCDay()>=2&&d.getUTCDay()<=6}}
const toISO=(date:string,time:string)=>new Date(date+'T'+time+':00-03:00').toISOString();
async function slots(date:string,s:{profissional:string,duracao_min:number},open:boolean,exclude?:string){
 if(!open)return [];
 const start=toISO(date,'07:00');
 const tomorrow=new Date(date+'T12:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
 const end=toISO(tomorrow.toISOString().slice(0,10),'00:00');
 const [allRows,blocks,intervals]=await Promise.all([db('espaco_agendamentos?'+query({select:'id,inicio,fim',profissional:'eq.'+s.profissional,status:'neq.cancelado',inicio:'lt.'+end,fim:'gt.'+start})),db('espaco_bloqueios?'+query({select:'dia',profissional:'eq.'+s.profissional,dia:'eq.'+date,limit:'1'})),db('espaco_intervalos?'+query({select:'inicio,fim',profissional:'eq.'+s.profissional,inicio:'lt.'+end,fim:'gt.'+start}))]);
 const rows=allRows.filter((r:{id:string})=>r.id!==exclude);
 const blocked=blocks.length>0;
 const out:{time:string,status:'available'|'occupied'|'past'|'unavailable'}[]=[];
 const duration=Number(s.duracao_min);
 if(!Number.isFinite(duration)||duration<=0)return [];
 const stride=Math.max(15,Math.ceil(duration/15)*15);
 for(const [first,last] of [[420,600],[780,1050]]){
 const starts:number[]=[];for(let min=first;min<=last;min+=stride)starts.push(min);
 if(starts.at(-1)!==last)starts.push(last);
 for(const min of starts){
  const finish=min+duration;
  
  const t=String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
  const a=Date.parse(toISO(date,t)),b=a+s.duracao_min*60000;
  const status=a<=Date.now()?'past':((min<=600&&finish>780)||finish>=1440)?'unavailable':rows.some((r:{inicio:string,fim:string})=>Date.parse(r.inicio)<b&&Date.parse(r.fim)>a)?'occupied':(blocked||intervals.some((r:{inicio:string,fim:string})=>Date.parse(r.inicio)<b&&Date.parse(r.fim)>a))?'unavailable':'available';out.push({time:t,status})
 }
 }
 return out
}

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuid(v:unknown){if(typeof v!=='string'||!UUID.test(v))throw new HttpError('Código ou registro inválido.',404);return v.toLowerCase()}
function contact(b:any){const name=typeof b.name==='string'?b.name.trim():'';let phone=typeof b.phone==='string'?b.phone.replace(/\D/g,''):'';if(phone.startsWith('55')&&[12,13].includes(phone.length))phone=phone.slice(2);if(name.length<3||name.length>90||!(/^[1-9][0-9]{9,10}$/).test(phone))throw new HttpError('Informe nome completo e WhatsApp com DDD.');return {name,phone}}
async function booking(id:string){const rows=await db('espaco_agendamentos?'+query({id:'eq.'+uuid(id),select:'id,nome,profissional,servico,inicio,fim,status,duracao_min,valor_previsto,inicio_atendimento_em,faltou_em,cliente_id,telefone,whatsapp_autorizado'}));if(!rows.length)throw new HttpError('Reserva não encontrada.',404);return rows[0]}
async function accessCode(id:string){const rows=await db('espaco_reserva_codigos?'+query({agendamento_id:'eq.'+id,select:'codigo'}));if(!rows.length)throw new HttpError('Código não disponível.',404);return rows[0].codigo}
async function byCode(code:unknown){const rows=await db('espaco_reserva_codigos?'+query({codigo:'eq.'+uuid(code),select:'agendamento_id'}));if(!rows.length)throw new HttpError('Código de acesso não encontrado.',404);return booking(rows[0].agendamento_id)}
function mutable(a:any){return ['pendente','confirmado'].includes(a.status)&&!a.inicio_atendimento_em&&Date.parse(a.inicio)>Date.now()}
async function publicView(a:any){const rows=await db('espaco_servicos?'+query({profissional:'eq.'+a.profissional,nome:'eq.'+a.servico,ativo:'eq.true',select:'id',limit:'1'}));return {id:a.id,professional:a.profissional,service:a.servico,service_id:rows[0]?.id??null,start:a.inicio,end:a.fim,duration:a.duracao_min,price:a.valor_previsto,status:a.faltou_em?'faltou':a.status==='concluido'?'concluido':a.inicio_atendimento_em&&a.status!=='cancelado'?'em_atendimento':a.status,can_change:mutable(a)}}
async function staff(req:Request){
 const auth=req.headers.get('authorization');if(!auth?.startsWith('Bearer '))throw new HttpError('Entre na sua conta profissional.',401);
 const res=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:auth}});if(!res.ok)throw new HttpError('Sessão expirada. Entre novamente.',401);
 const u=await res.json();const rows=await db('espaco_admins?'+query({user_id:'eq.'+u.id,select:'perfil'}));
 const profile=rows[0]?.perfil,professional=profile==='superadmin'?null:profile==='administrador'?({'figueiredov231@gmail.com':'Vanessa Figueiredo','fabianacsantos79@gmail.com':'Fabiana dos Santos'} as Record<string,string>)[String(u.email).toLowerCase()]:undefined;
 if(profile!=='superadmin'&&!professional)throw new HttpError('Acesso não autorizado.',403);return {profile,professional}
}
function own(actor:any,pro:string){if(actor.professional&&actor.professional!==pro)throw new HttpError('Acesso não autorizado.',403)}
async function loyaltyConfig(){const r=await db('espaco_fidelidade_config?select=ativo,meta,beneficio&id=eq.1');return r[0]}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});if(req.method!=='POST')return json({error:'Método não permitido.'},405);
 try{
 if(Number(req.headers.get('content-length'))>8192)throw new HttpError('Solicitação inválida.');
 const b=await req.json();if(!b||typeof b!=='object')throw new HttpError('Solicitação inválida.');
 if(b.action==='catalog'){const [services,loyalty]=await Promise.all([db('espaco_servicos?'+query({select:'id,profissional,nome,duracao_min,preco,foto',ativo:'eq.true',order:'ordem.asc'})),loyaltyConfig()]);return json({services,require_account:false,loyalty:loyalty?.ativo?loyalty:null})}
 if(b.action==='availability'||b.action==='book'||b.action==='staff_manual'||b.action==='staff_availability'){
  const actor=b.action.startsWith('staff_')?await staff(req):null;
  const s=await service(b.service_id);if(actor)own(actor,s.profissional);
  const {date,open}=dateInfo(b.date);const schedule=await slots(date,s,open);const available=schedule.filter(x=>x.status==='available').map(x=>x.time);
  if(b.action.endsWith('availability'))return json({slots:available,schedule});
  const {name,phone}=contact(b);if(!actor&&b.whatsapp_opt_in!==true)throw new HttpError('Autorize o contato pelo WhatsApp.');
  if(!available.includes(b.time))throw new HttpError('Horário indisponível. Escolha outro.',409);
  const rows=await db('espaco_agendamentos?select=id',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({nome:name,telefone:phone,profissional:s.profissional,servico:s.nome,inicio:toISO(date,b.time),duracao_min:s.duracao_min,status:actor?'confirmado':'pendente',cliente_usuario_id:null,valor_previsto:s.preco,whatsapp_autorizado:b.whatsapp_opt_in===true})});
  return json({id:rows[0].id,status:actor?'confirmado':'pendente',code:await accessCode(rows[0].id)},201);
 }
 if(b.action==='waitlist'){
  const s=await service(b.service_id),{date,open}=dateInfo(b.date),{name,phone}=contact(b);
  if(!open||b.whatsapp_opt_in!==true)throw new HttpError('Escolha um dia de atendimento e autorize o contato.');
  const schedule=await slots(date,s,open);if(!schedule.length||schedule.every(x=>x.status==='past'))throw new HttpError('Escolha uma data futura.');
  const preference=['Manhã','Tarde','Qualquer horário'].includes(b.preference)?b.preference:'Qualquer horário';
  await db('espaco_espera?on_conflict=profissional,servico_id,dia,telefone',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({profissional:s.profissional,servico_id:s.id,servico:s.nome,dia:date,nome:name,telefone:phone,preferencia:preference})});return json({ok:true});
 }
 if(['manage','manage_availability','cancel','reschedule'].includes(b.action)){
  const a=await byCode(b.code);if(b.action==='manage')return json({booking:await publicView(a)});
  if(!mutable(a))throw new HttpError('Este agendamento não pode mais ser alterado. Fale com a profissional.',409);
  if(b.action==='manage_availability'||b.action==='reschedule'){
   const {date,open}=dateInfo(b.date);const schedule=await slots(date,a,open,a.id);const available=schedule.filter(x=>x.status==='available').map(x=>x.time);
   if(b.action==='manage_availability')return json({slots:available,schedule});
   if(!available.includes(b.time))throw new HttpError('Horário indisponível. Escolha outro.',409);
  }
  const patch=b.action==='cancel'?{status:'cancelado'}:{status:'pendente',inicio:toISO(b.date,b.time)};
  const updated=await db('espaco_agendamentos?'+query({id:'eq.'+a.id,status:'in.(pendente,confirmado)',inicio:'eq.'+a.inicio,inicio_atendimento_em:'is.null'}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(patch)});
  if(!updated.length)throw new HttpError('O agendamento foi alterado. Atualize e tente novamente.',409);
  return json({booking:await publicView(updated[0])});
 }
 if(['staff_code','staff_start','staff_no_show','staff_reschedule','staff_reminder'].includes(b.action)){
  const actor=await staff(req),a=await booking(b.id);own(actor,a.profissional);
  if(b.action==='staff_code')return json({code:await accessCode(a.id)});
  if(b.action==='staff_reminder'){
   if(!a.whatsapp_autorizado||!mutable(a))throw new HttpError('A reserva precisa estar ativa e a cliente deve autorizar o WhatsApp.');
   return json({code:await accessCode(a.id)});
  }
  if(b.action==='staff_reschedule'){
   if(!mutable(a))throw new HttpError('Este atendimento não pode ser reagendado.');
   const {date,open}=dateInfo(b.date);const list=await slots(date,a,open,a.id);
   if(!list.some(x=>x.time===b.time&&x.status==='available'))throw new HttpError('Horário indisponível.',409);
   const rows=await db('espaco_agendamentos?'+query({id:'eq.'+a.id,status:'in.(pendente,confirmado)',inicio:'eq.'+a.inicio,inicio_atendimento_em:'is.null'}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({inicio:toISO(b.date,b.time),status:'pendente'})});
   if(!rows.length)throw new HttpError('Agendamento alterado. Atualize.',409);return json({ok:true});
  }
  if(!['pendente','confirmado'].includes(a.status)||a.inicio_atendimento_em||Date.parse(a.inicio)>Date.now())throw new HttpError('Atendimento ainda não iniciou, já registrado ou encerrado.');
  const rows=await db('espaco_agendamentos?'+query({id:'eq.'+a.id,status:'in.(pendente,confirmado)',inicio:'eq.'+a.inicio,inicio_atendimento_em:'is.null'}),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(b.action==='staff_start'?{inicio_atendimento_em:new Date().toISOString()}:{status:'cancelado',faltou_em:new Date().toISOString()})});
  if(!rows.length)throw new HttpError('Agendamento alterado. Atualize.',409);return json({ok:true});
 }
 if(b.action==='staff_loyalty'){
  const actor=await staff(req),clientId=uuid(b.client_id);
  const rows=await db('espaco_clientes?'+query({id:'eq.'+clientId,select:'id,profissional'}));if(!rows.length)throw new HttpError('Cliente não encontrada.',404);const c=rows[0];own(actor,c.profissional);
  const [config,visits,redemptions]=await Promise.all([loyaltyConfig(),db('espaco_agendamentos?'+query({cliente_id:'eq.'+clientId,status:'eq.concluido',select:'id',limit:'1000'})),db('espaco_fidelidade_resgates?'+query({cliente_id:'eq.'+clientId,select:'ciclo,pontos,beneficio,criado_em',order:'ciclo.desc',limit:'1000'}))]);
  const used=redemptions.reduce((s:number,x:any)=>s+x.pontos,0),points=Math.max(0,visits.length-used);
  if(b.redeem===true){
   if(!config?.ativo||points<config.meta)throw new HttpError('Não há benefício disponível.');
   await db('espaco_fidelidade_resgates',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({cliente_id:c.id,profissional:c.profissional,ciclo:(redemptions[0]?.ciclo||0)+1,pontos:config.meta,beneficio:config.beneficio})});
   return json({config,points:points-config.meta,redeemed:true});
  }
  return json({config,points,visits:visits.length,redemptions});
 }
 throw new HttpError('Solicitação inválida.');
 }catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);console.error('espaco v10',e instanceof Error?e.name:'error');return json({error:'Não foi possível concluir. Tente novamente.'},500)}
});

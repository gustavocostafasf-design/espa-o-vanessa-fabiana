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
async function slots(date:string,s:{profissional:string,duracao_min:number},open:boolean){
 if(!open)return [];
 const start=toISO(date,'07:00');
 const tomorrow=new Date(date+'T12:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
 const end=toISO(tomorrow.toISOString().slice(0,10),'00:00');
 const [rows,blocks]=await Promise.all([db('espaco_agendamentos?'+query({select:'inicio,fim',profissional:'eq.'+s.profissional,status:'neq.cancelado',inicio:'lt.'+end,fim:'gt.'+start})),db('espaco_bloqueios?'+query({select:'dia',profissional:'eq.'+s.profissional,dia:'eq.'+date,limit:'1'}))]);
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
  const status=a<=Date.now()?'past':((min<=600&&finish>780)||finish>=1440)?'unavailable':rows.some((r:{inicio:string,fim:string})=>Date.parse(r.inicio)<b&&Date.parse(r.fim)>a)?'occupied':blocked?'unavailable':'available';out.push({time:t,status})
 }
 }
 return out
}
Deno.serve(async(req)=>{if(req.method==='OPTIONS')return new Response(null,{headers:cors});if(req.method!=='POST')return json({error:'Método não permitido.'},405);try{if(Number(req.headers.get('content-length'))>8192)throw new HttpError('Solicitação inválida.');const b=await req.json();
if(b.action==='catalog'){const services=await db('espaco_servicos?'+query({select:'id,profissional,nome,duracao_min,preco,foto',ativo:'eq.true',order:'ordem.asc'}));return json({services,require_account:false})}
if(b.action==='availability'||b.action==='book'){const s=await service(b.service_id);const {date,open}=dateInfo(b.date);const schedule=await slots(date,s,open);const available=schedule.filter(x=>x.status==='available').map(x=>x.time);if(b.action==='availability')return json({slots:available,schedule});
const name=typeof b.name==='string'?b.name.trim():'';
let phone=typeof b.phone==='string'?b.phone.replace(/\D/g,''):'';
if(phone.startsWith('55')&&[12,13].includes(phone.length))phone=phone.slice(2);
if(name.length<3||name.length>90||!/^\d{10,11}$/.test(phone)||!(/^[1-9][0-9]/.test(phone)))throw new HttpError('Informe nome completo e WhatsApp com DDD.');
if(b.whatsapp_opt_in!==true)throw new HttpError('Confirme a autorização para receber a mensagem do agendamento no WhatsApp.');
if(!available.includes(b.time))throw new HttpError('Horário indisponível. Volte e escolha outro.',409);
const data=await db('espaco_agendamentos?select=id',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({nome:name,telefone:phone,profissional:s.profissional,servico:s.nome,inicio:toISO(date,b.time),duracao_min:s.duracao_min,status:'pendente',cliente_usuario_id:null,valor_previsto:s.preco,whatsapp_autorizado:b.whatsapp_opt_in===true})});return json({id:data[0].id,status:'pendente'},201)}
throw new HttpError('Solicitação inválida.');
}catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);console.error('espaco v9',e instanceof Error?e.name:'error');return json({error:'Não foi possível concluir. Tente novamente.'},500)}});

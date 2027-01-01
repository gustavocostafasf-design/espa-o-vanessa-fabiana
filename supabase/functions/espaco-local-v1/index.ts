import './whatsapp-message.js';
const WA=(globalThis as any).VFWhatsApp;
const base=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,OPTIONS','Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='GET')return json({error:'Método inválido.'},405);
 try{
  // Only the already-public business address and map are exposed. Never return staff or customer data.
  const r=await fetch(base+'/rest/v1/espaco_configuracoes?id=eq.1&select=endereco,mapa_url&limit=1',{headers:{apikey:key,Authorization:'Bearer '+key}});
  if(!r.ok)return json({error:'Localização indisponível.'},503);
  const rows=await r.json(),settings=rows[0]||{},endereco=String(settings.endereco||'').trim(),mapa_url=WA.mapLink(settings);
  if(!endereco||!mapa_url)return json({error:'Localização ainda não cadastrada.'},404);
  return json({endereco,mapa_url});
 }catch{return json({error:'Localização indisponível.'},503)}
});

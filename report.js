/* Portable A4 PDF report. Uses standard PDF fonts and WinAnsi text encoding. */
(function(root){
'use strict';
const brl=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}).replace(/\u00a0/g,' ');
const total=rows=>rows.reduce((s,r)=>s+Math.round(Number(r.valor)*100),0)/100;
const date=s=>String(s).slice(0,10).split('-').reverse().join('/');
const localDate=s=>date(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(s)));
const localTime=s=>new Date(s).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
const wrap=(s,max)=>{const words=String(s||'').trim().split(/\s+/),out=[];let line='';for(let word of words){while(word.length>max){if(line){out.push(line);line=''}out.push(word.slice(0,max));word=word.slice(max)}if(!word)continue;if(line.length+word.length+1>max){out.push(line);line=word}else line+=(line?' ':'')+word}if(line)out.push(line);return out.length?out:['—']};
const hex=s=>'<'+Array.from(String(s??'').replace(/\u00a0/g,' ').replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/…/g,'...')).map(c=>{const n=c.charCodeAt(0);return (n>=32&&n<=255?n:63).toString(16).padStart(2,'0')}).join('')+'>';
const approximate=(s,size)=>String(s).split('').reduce((w,c)=>w+(/[ilI.,:!| ']/.test(c)?.28:/[MW@%]/.test(c)?.86:.56)*size,0);
function makeReport({rows,professional,from,to,generatedBy,generatedAt}){
 const W=595.28,H=841.89,x=36,right=559.28,pages=[];let ops=[],y=0;
 const t=(s,px,py,size=10,bold=false,color='0.19 0.15 0.14',align='left')=>{if(align==='right')px-=approximate(s,size);ops.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+color+' rg 1 0 0 1 '+px.toFixed(2)+' '+(H-py).toFixed(2)+' Tm '+hex(s)+' Tj ET')};
 const rect=(px,py,w,h,color)=>ops.push(color+' rg '+px+' '+(H-py-h).toFixed(2)+' '+w+' '+h+' re f');
 const line=(py)=>ops.push('0.87 0.81 0.77 RG 0.55 w '+x+' '+(H-py).toFixed(2)+' m '+right+' '+(H-py).toFixed(2)+' l S');
 const rose='0.48 0.27 0.24',muted='0.40 0.35 0.33';
 function start(first){
  ops=[];rect(0,0,W,8,rose);t('VF',x,43,22,true,rose);t('ESPAÇO VANESSA & FABIANA',x+45,40,11,true,rose);
  t('Relatório de faturamento',x,76,23,true);t(professional,x,96,12,true,rose);t('Período: '+date(from)+' a '+date(to),x,113,10,false,muted);
  if(first){rect(x,128,right-x,58,'0.95 0.91 0.88');t('TOTAL RECEBIDO',x+12,146,9,true,rose);t(brl(total(rows)),x+12,170,22,true);t(rows.length+' atendimento(s) concluído(s)',right-12,168,11,false,muted,'right');y=205;
   for(const p of ['Vanessa Figueiredo','Fabiana dos Santos']){if(professional!=='Todas as profissionais'&&professional!==p)continue;const own=rows.filter(r=>r.profissional===p);t(p,x,y,10,true);t(own.length+' atendimento(s)  |  '+brl(total(own)),right,y,10,false,rose,'right');y+=16}
   y+=13;
  }else y=139;
  rect(x,y,right-x,24,'0.48 0.27 0.24');t('RECEBIMENTO',x+6,y+15,8,true,'1 1 1');t('CLIENTE E SERVIÇO',x+93,y+15,8,true,'1 1 1');t('PROFISSIONAL',x+299,y+15,8,true,'1 1 1');t('VALOR',right-7,y+15,8,true,'1 1 1','right');y+=35;
 }
 function end(){pages.push(ops);ops=[]}
 start(true);
 if(!rows.length){t('Nenhum recebimento registrado neste período.',x,y+15,11,false,muted)}
 rows.forEach((r,i)=>{
  const a=r.espaco_agendamentos||{},name=wrap(a.nome,32),service=wrap(a.servico,36),prof=wrap(r.profissional,20),method=wrap(r.forma_pagamento,22);
  const lines=name.length+service.length+1, h=Math.max(52,lines*12+11,(prof.length+method.length)*12+11);
  if(y+h>790){end();start(false)}
  if(i%2===0)rect(x,y-9,right-x,h,'0.985 0.97 0.96');
  t(localDate(r.recebido_em),x+6,y+3,9,true);t('Atend. '+(a.inicio?localDate(a.inicio):'-'),x+6,y+16,8,false,muted);if(a.inicio)t(localTime(a.inicio),x+6,y+28,8,false,muted);
  let yy=y+3;for(const l of name){t(l,x+93,yy,10,true);yy+=12}for(const l of service){t(l,x+93,yy,9,false);yy+=12}
  yy=y+3;for(const l of prof){t(l,x+299,yy,9,true);yy+=12}for(const l of method){t(l,x+299,yy,8,false,muted);yy+=12}
  t(brl(r.valor),right-7,y+3,10,true,rose,'right');y+=h;line(y-9);
 });
 end();
 const objects=[null,'<< /Type /Catalog /Pages 2 0 R >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const refs=[];
 pages.forEach((p,i)=>{
  ops=p;line(806);t('Emitido em '+generatedAt,x,819,8,false,muted);t('Página '+(i+1)+' de '+pages.length,right,819,8,false,muted,'right');t('Responsável: '+generatedBy,x,832,8,false,muted);
  const stream=ops.join('\n')+'\n';const page=objects.length,content=page+1;refs.push(page+' 0 R');
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+content+' 0 R >>');
  objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
 });
 objects[2]='<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.join(' ')+'] >>';
 let pdf='%PDF-1.4\n', offsets=[0];
 for(let i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=i+' 0 obj\n'+objects[i]+'\nendobj\n'}
 const xref=pdf.length;pdf+='xref\n0 '+objects.length+'\n0000000000 65535 f \n';for(let i=1;i<offsets.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';pdf+='trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new TextEncoder().encode(pdf);
}
root.VFReport=makeReport;if(typeof module!=='undefined')module.exports=makeReport;
})(typeof window!=='undefined'?window:globalThis);

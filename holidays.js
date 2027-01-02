'use strict';
/* Calendário informativo de Luz–MG. Não participa das regras de disponibilidade.
   Datas fixas: calendário municipal de 2026 e feriados nacionais vigentes.
   Sexta-feira Santa e Corpus Christi são calculados a partir da Páscoa.
   Pontos facultativos não são incluídos. */
(function(){
 const fixed=Object.freeze({
  '01-01':'Confraternização Universal',
  '02-02':'Nossa Senhora da Luz',
  '04-21':'Tiradentes',
  '05-01':'Dia do Trabalhador',
  '09-07':'Independência do Brasil e Emancipação de Luz',
  '10-12':'Nossa Senhora Aparecida',
  '11-02':'Finados',
  '11-15':'Proclamação da República',
  '11-20':'Dia da Consciência Negra',
  '12-08':'Imaculada Conceição',
  '12-25':'Natal'
 });
 const cache=new Map();
 function easter(year){
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,
   f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,
   i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
   n=h+l-7*m+114;
  return new Date(Date.UTC(year,Math.floor(n/31)-1,n%31+1,12));
 }
 function forYear(year){
  if(!cache.has(year)){
   const holidays=new Map(Object.entries(fixed).map(([day,name])=>[year+'-'+day,name]));
   for(const [offset,name] of [[-2,'Paixão de Cristo'],[60,'Corpus Christi']]){
    const date=easter(year);date.setUTCDate(date.getUTCDate()+offset);
    holidays.set(date.toISOString().slice(0,10),name);
   }
   cache.set(year,holidays);
  }
  return cache.get(year);
 }
 window.VFHolidays=Object.freeze({
  name(date){if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';const y=Number(date.slice(0,4));return y>=1900&&y<=9999?forYear(y).get(date)||'':'';}
 });
})();

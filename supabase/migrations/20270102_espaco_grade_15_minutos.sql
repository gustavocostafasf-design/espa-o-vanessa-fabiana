create or replace function public.espaco_validar_horario()
returns trigger language plpgsql set search_path = '' as $$
declare
 local_inicio timestamp;
 local_fim timestamp;
 horario time;
begin
 new.fim := new.inicio + make_interval(mins => new.duracao_min);
 if tg_op = 'UPDATE' then
   if new.inicio is not distinct from old.inicio
      and new.duracao_min is not distinct from old.duracao_min
      and new.profissional is not distinct from old.profissional
      and not (old.status = 'cancelado' and new.status <> 'cancelado') then
      return new;
   end if;
 end if;
 if new.status = 'cancelado' then return new; end if;
 local_inicio := new.inicio at time zone 'America/Sao_Paulo';
 local_fim := new.fim at time zone 'America/Sao_Paulo';
 horario := local_inicio::time;
 if extract(isodow from local_inicio) not between 2 and 6
    or not ((horario between time '07:00' and time '10:00')
        or (horario between time '13:00' and time '17:30'))
    or extract(minute from local_inicio)::int % 15 <> 0
    or extract(second from local_inicio) <> 0
    or local_fim::date <> local_inicio::date
    or (horario <= time '10:00' and local_fim::time > time '13:00') then
    raise exception 'Início do atendimento de terça a sábado, das 07:00 às 10:00 e das 13:00 às 17:30.' using errcode = '23514';
 end if;
 if exists(select 1 from public.espaco_bloqueios b where b.profissional=new.profissional and b.dia=local_inicio::date) then
   raise exception 'A profissional bloqueou este dia para novos agendamentos.' using errcode='23514';
 end if;
 -- Every 15-minute start is allowed; the exclusion constraint prevents overlapping reservations.
 return new;
end
$$;

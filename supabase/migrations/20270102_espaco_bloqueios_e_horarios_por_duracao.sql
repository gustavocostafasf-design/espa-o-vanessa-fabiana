create table public.espaco_bloqueios (
  profissional text not null check (profissional in ('Vanessa Figueiredo','Fabiana dos Santos')),
  dia date not null,
  created_at timestamptz not null default now(),
  primary key (profissional,dia)
);
alter table public.espaco_bloqueios enable row level security;
revoke all on public.espaco_bloqueios from anon, authenticated;
grant select,insert,delete on public.espaco_bloqueios to authenticated;
grant select,insert,delete on public.espaco_bloqueios to service_role;
create policy espaco_bloqueios_read on public.espaco_bloqueios for select to authenticated using (public.espaco_pode_acessar(profissional));
create policy espaco_bloqueios_insert on public.espaco_bloqueios for insert to authenticated with check (public.espaco_pode_acessar(profissional) and dia >= (now() at time zone 'America/Sao_Paulo')::date and dia <= (now() at time zone 'America/Sao_Paulo')::date + 365);
create policy espaco_bloqueios_delete on public.espaco_bloqueios for delete to authenticated using (public.espaco_pode_acessar(profissional));
create or replace function public.espaco_validar_horario()
returns trigger language plpgsql set search_path = '' as $$
declare
 local_inicio timestamp;
 local_fim timestamp;
 horario time;
 minutos integer;
 passo integer;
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
 -- Public bookings use the service-length start grid. Staff may manually reschedule at valid 15-minute starts.
 if tg_op='INSERT' then
   minutos := extract(hour from local_inicio)::integer*60 + extract(minute from local_inicio)::integer;
   passo := greatest(15,ceil(new.duracao_min::numeric/15)::integer*15);
   if minutos not in (600,1050) and mod(minutos-case when minutos<=600 then 420 else 780 end,passo)<>0 then
     raise exception 'Escolha um horário válido para a duração do serviço.' using errcode='23514';
   end if;
 end if;
 return new;
end
$$;

-- V24: additive management features; existing bookings and receipts preserved.
alter table public.espaco_agendamentos add column if not exists inicio_atendimento_em timestamptz;
alter table public.espaco_agendamentos add column if not exists faltou_em timestamptz;
create table public.espaco_reserva_codigos(
 agendamento_id uuid primary key references public.espaco_agendamentos(id) on delete cascade,
 codigo uuid unique not null default gen_random_uuid()
);
alter table public.espaco_reserva_codigos enable row level security;
revoke all on public.espaco_reserva_codigos from public,anon,authenticated;
grant select,insert on public.espaco_reserva_codigos to service_role;
insert into public.espaco_reserva_codigos(agendamento_id) select id from public.espaco_agendamentos on conflict do nothing;
create function vf_privado.criar_codigo_reserva() returns trigger language plpgsql set search_path='' as $$
begin insert into public.espaco_reserva_codigos(agendamento_id) values(new.id) on conflict do nothing; return new; end $$;
revoke all on function vf_privado.criar_codigo_reserva() from public,anon,authenticated;
create trigger espaco_codigo_reserva after insert on public.espaco_agendamentos for each row execute function vf_privado.criar_codigo_reserva();

create table public.espaco_intervalos(
 id uuid primary key default gen_random_uuid(),
 profissional text not null check(profissional in ('Vanessa Figueiredo','Fabiana dos Santos')),
 inicio timestamptz not null, fim timestamptz not null check(fim>inicio),
 motivo text not null default '' check(length(motivo)<=160),
 criado_em timestamptz not null default now(),
 check((inicio at time zone 'America/Sao_Paulo')::date=(fim at time zone 'America/Sao_Paulo')::date)
);
alter table public.espaco_intervalos enable row level security;
revoke all on public.espaco_intervalos from public,anon,authenticated;
grant select,insert,delete on public.espaco_intervalos to authenticated,service_role;
create policy intervalo_read on public.espaco_intervalos for select to authenticated using(public.espaco_pode_acessar(profissional));
create policy intervalo_add on public.espaco_intervalos for insert to authenticated with check(public.espaco_pode_acessar(profissional) and fim>now() and inicio<now()+interval '366 days');
create policy intervalo_remove on public.espaco_intervalos for delete to authenticated using(public.espaco_pode_acessar(profissional));
create index espaco_intervalos_pro_inicio on public.espaco_intervalos(profissional,inicio);
-- A blocked interval and a new booking for a given professional/day cannot race.
create function vf_privado.travar_intervalo() returns trigger language plpgsql set search_path='' as $$
begin perform pg_advisory_xact_lock(hashtextextended(new.profissional||'|'||(new.inicio at time zone 'America/Sao_Paulo')::date::text,0)); return new; end $$;
revoke all on function vf_privado.travar_intervalo() from public,anon,authenticated;
create trigger espaco_intervalo_lock before insert on public.espaco_intervalos for each row execute function vf_privado.travar_intervalo();
create function vf_privado.validar_intervalo_reserva() returns trigger language plpgsql set search_path='' as $$
declare f timestamptz;
begin
 if new.status='cancelado' then return new; end if;
 if tg_op='UPDATE' then
  if new.inicio is not distinct from old.inicio and new.duracao_min is not distinct from old.duracao_min and new.profissional is not distinct from old.profissional and old.status<>'cancelado' then return new; end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(new.profissional||'|'||(new.inicio at time zone 'America/Sao_Paulo')::date::text,0));
 f:=new.inicio+make_interval(mins=>new.duracao_min);
 if exists(select 1 from public.espaco_intervalos b where b.profissional=new.profissional and b.inicio<f and b.fim>new.inicio) then
  raise exception 'Horário bloqueado pela profissional.' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function vf_privado.validar_intervalo_reserva() from public,anon,authenticated;
-- trigger runs as caller; partial block check sees own data for authenticated staff and all for service role
create trigger espaco_intervalo_reserva before insert or update on public.espaco_agendamentos for each row execute function vf_privado.validar_intervalo_reserva();

create table public.espaco_espera(
 id uuid primary key default gen_random_uuid(),
 profissional text not null check(profissional in ('Vanessa Figueiredo','Fabiana dos Santos')),
 servico_id text not null references public.espaco_servicos(id), servico text not null,
 dia date not null, nome text not null check(length(nome) between 3 and 90),
 telefone text not null check(telefone ~ '^[1-9][0-9]{9,10}$'),
 preferencia text not null default 'Qualquer horário' check(preferencia in ('Qualquer horário','Manhã','Tarde')),
 estado text not null default 'aguardando' check(estado in ('aguardando','contatado','encerrado')),
 criado_em timestamptz not null default now(),
 unique(profissional,servico_id,dia,telefone)
);
alter table public.espaco_espera enable row level security;
revoke all on public.espaco_espera from public,anon,authenticated;
grant select on public.espaco_espera to authenticated;
grant update(estado) on public.espaco_espera to authenticated;
grant select,insert,update on public.espaco_espera to service_role;
create policy espera_read on public.espaco_espera for select to authenticated using(public.espaco_pode_acessar(profissional));
create policy espera_update on public.espaco_espera for update to authenticated using(public.espaco_pode_acessar(profissional)) with check(public.espaco_pode_acessar(profissional));

create table public.espaco_anotacoes(
 cliente_id uuid primary key, profissional text not null,
 texto text not null default '' check(length(texto)<=3000), atualizado_em timestamptz not null default now(),
 foreign key(cliente_id,profissional) references public.espaco_clientes(id,profissional) on delete cascade
);
alter table public.espaco_anotacoes enable row level security;
revoke all on public.espaco_anotacoes from public,anon,authenticated;
grant select,insert,update on public.espaco_anotacoes to authenticated,service_role;
create policy anotacoes_read on public.espaco_anotacoes for select to authenticated using(public.espaco_pode_acessar(profissional));
create policy anotacoes_add on public.espaco_anotacoes for insert to authenticated with check(public.espaco_pode_acessar(profissional));
create policy anotacoes_change on public.espaco_anotacoes for update to authenticated using(public.espaco_pode_acessar(profissional)) with check(public.espaco_pode_acessar(profissional));

create table public.espaco_despesas(
 id uuid primary key default gen_random_uuid(), profissional text not null check(profissional in ('Vanessa Figueiredo','Fabiana dos Santos','Espaço')),
 descricao text not null check(length(descricao) between 2 and 160),
 categoria text not null check(categoria in ('Produtos','Materiais','Aluguel','Contas','Equipamentos','Outros')),
 valor numeric(12,2) not null check(valor>0), dia date not null check(dia>=date '2020-01-01'),
 criado_em timestamptz not null default now()
);
alter table public.espaco_despesas enable row level security;
revoke all on public.espaco_despesas from public,anon,authenticated;
grant select,insert,delete on public.espaco_despesas to authenticated,service_role;
create policy despesas_read on public.espaco_despesas for select to authenticated using(public.espaco_pode_acessar(profissional));
create policy despesas_add on public.espaco_despesas for insert to authenticated with check(public.espaco_pode_acessar(profissional));
create policy despesas_remove on public.espaco_despesas for delete to authenticated using(public.espaco_pode_acessar(profissional));
create index espaco_despesas_dia_pro on public.espaco_despesas(dia,profissional);

create table public.espaco_fidelidade_config(
 id integer primary key check(id=1), ativo boolean not null default false, meta int not null default 5 check(meta between 2 and 30),
 beneficio text not null default '' check(length(beneficio)<=180),
 check(not ativo or length(trim(beneficio))>=3)
);
insert into public.espaco_fidelidade_config(id) values(1);
alter table public.espaco_fidelidade_config enable row level security;
revoke all on public.espaco_fidelidade_config from public,anon,authenticated;
grant select on public.espaco_fidelidade_config to authenticated, service_role;
grant update(ativo,meta,beneficio) on public.espaco_fidelidade_config to authenticated;
create policy fidelidade_read on public.espaco_fidelidade_config for select to authenticated using(public.espaco_pode_acessar('Vanessa Figueiredo') or public.espaco_pode_acessar('Fabiana dos Santos'));
create policy fidelidade_super_update on public.espaco_fidelidade_config for update to authenticated using(public.espaco_pode_acessar('Espaço')) with check(public.espaco_pode_acessar('Espaço'));

create table public.espaco_fidelidade_resgates(
 id uuid primary key default gen_random_uuid(), cliente_id uuid not null, profissional text not null,
 ciclo int not null check(ciclo>0), pontos int not null check(pontos between 2 and 30),
 beneficio text not null, criado_em timestamptz not null default now(),
 foreign key(cliente_id,profissional) references public.espaco_clientes(id,profissional),
 unique(cliente_id,ciclo)
);
alter table public.espaco_fidelidade_resgates enable row level security;
revoke all on public.espaco_fidelidade_resgates from public,anon,authenticated;
grant select on public.espaco_fidelidade_resgates to authenticated;
grant select,insert on public.espaco_fidelidade_resgates to service_role;
create policy fidelidade_resgates_read on public.espaco_fidelidade_resgates for select to authenticated using(public.espaco_pode_acessar(profissional));

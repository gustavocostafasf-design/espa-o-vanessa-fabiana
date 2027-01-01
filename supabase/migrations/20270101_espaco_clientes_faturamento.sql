-- Cadastro independente por profissional; recebimentos restritos ao superadmin.
create schema if not exists vf_privado;
revoke all on schema vf_privado from public,anon,authenticated;
grant usage on schema vf_privado to service_role;
create function vf_privado.telefone_normalizado(p text) returns text
language sql immutable strict set search_path='' as $$
 select case when length(t) in (10,11) then '55'||t else t end
 from (select regexp_replace(p,'[^0-9]','','g') t) s
$$;
create table public.espaco_clientes (
 id uuid primary key default gen_random_uuid(),
 profissional text not null check(profissional in ('Vanessa Figueiredo','Fabiana dos Santos')),
 nome text not null,
 telefone text not null,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now(),
 unique(profissional,telefone), unique(id,profissional)
);
alter table public.espaco_clientes enable row level security;
revoke all on public.espaco_clientes from public,anon,authenticated;
grant select on public.espaco_clientes to authenticated;
grant all on public.espaco_clientes to service_role;
create policy clientes_por_profissional on public.espaco_clientes for select to authenticated
 using(public.espaco_pode_acessar(profissional));
alter table public.espaco_agendamentos add column cliente_id uuid;
alter table public.espaco_agendamentos add constraint espaco_cliente_fk foreign key(cliente_id,profissional) references public.espaco_clientes(id,profissional);
create index espaco_agenda_cliente_idx on public.espaco_agendamentos(cliente_id,inicio desc);
insert into public.espaco_clientes(profissional,nome,telefone,criado_em,atualizado_em)
 select distinct on (profissional,vf_privado.telefone_normalizado(telefone))
 profissional,nome,vf_privado.telefone_normalizado(telefone),criado_em,criado_em
 from public.espaco_agendamentos
 order by profissional,vf_privado.telefone_normalizado(telefone),criado_em desc,id;
update public.espaco_agendamentos a set cliente_id=c.id
 from public.espaco_clientes c where a.profissional=c.profissional and vf_privado.telefone_normalizado(a.telefone)=c.telefone;
alter table public.espaco_agendamentos alter column cliente_id set not null;
create function vf_privado.vincular_cliente() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 insert into public.espaco_clientes(profissional,nome,telefone)
 values(new.profissional,new.nome,vf_privado.telefone_normalizado(new.telefone))
 on conflict(profissional,telefone) do update set nome=excluded.nome,atualizado_em=now()
 returning id into new.cliente_id;
 return new;
end $$;
create trigger espaco_cliente_auto before insert or update of nome,telefone,profissional
 on public.espaco_agendamentos for each row execute function vf_privado.vincular_cliente();
alter table public.espaco_agendamentos drop constraint espaco_agendamentos_status_check;
alter table public.espaco_agendamentos add constraint espaco_agendamentos_status_check check(status in ('pendente','confirmado','cancelado','concluido'));
revoke update on public.espaco_agendamentos from authenticated;
grant update(status,inicio) on public.espaco_agendamentos to authenticated;
create function vf_privado.proteger_conclusao() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if current_user in ('authenticated','anon') and
 (new.status='concluido' or (tg_op='UPDATE' and old.status='concluido')) then
 raise exception 'Use a conclusão de atendimento para registrar o recebimento.' using errcode='42501';
 end if;
 return new;
end $$;
create trigger espaco_proteger_conclusao before insert or update on public.espaco_agendamentos
 for each row execute function vf_privado.proteger_conclusao();
create table public.espaco_recebimentos(
 agendamento_id uuid primary key references public.espaco_agendamentos(id) on delete restrict,
 profissional text not null check(profissional in ('Vanessa Figueiredo','Fabiana dos Santos')),
 valor numeric(10,2) not null check(valor>=0),
 forma_pagamento text not null check(forma_pagamento in ('Pix','Dinheiro','Cartão de crédito','Cartão de débito','Outro','Cortesia')),
 recebido_em timestamptz not null default now(),
 registrado_por uuid not null references auth.users(id),
 check((valor=0 and forma_pagamento='Cortesia') or (valor>0 and forma_pagamento<>'Cortesia'))
);
create index espaco_recebimentos_periodo on public.espaco_recebimentos(recebido_em,profissional);
alter table public.espaco_recebimentos enable row level security;
revoke all on public.espaco_recebimentos from public,anon,authenticated;
grant select on public.espaco_recebimentos to authenticated;
grant all on public.espaco_recebimentos to service_role;
create policy recebimentos_superadmin on public.espaco_recebimentos for select to authenticated
 using(exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid()) and a.perfil='superadmin'));
create function public.espaco_concluir_atendimento(p_id uuid,p_ator uuid,p_profissional text,p_valor numeric,p_forma text,p_data date)
 returns void language plpgsql security invoker set search_path='' as $$
declare a public.espaco_agendamentos%rowtype; data_local date; hoje date;
begin
 if not exists(select 1 from public.espaco_admins x where x.user_id=p_ator and ((x.perfil='superadmin' and p_profissional is null) or (x.perfil='administrador' and p_profissional is not null))) then
 raise exception 'Acesso não autorizado.' using errcode='42501'; end if;
 select * into a from public.espaco_agendamentos where id=p_id for update;
 if not found or (p_profissional is not null and a.profissional<>p_profissional) then
 raise exception 'Agendamento não encontrado.' using errcode='42501'; end if;
 if a.status not in ('pendente','confirmado') then raise exception 'Agendamento cancelado ou já concluído.' using errcode='23514'; end if;
 if a.inicio>now() then raise exception 'O atendimento ainda não ocorreu.' using errcode='23514'; end if;
 data_local := (a.inicio at time zone 'America/Sao_Paulo')::date;
 hoje := (now() at time zone 'America/Sao_Paulo')::date;
 if p_data is null or p_data < data_local or p_data > hoje then raise exception 'A data do recebimento deve estar entre o atendimento e hoje.' using errcode='23514'; end if;
 if p_valor is null or p_valor<0 or p_valor>99999999.99 or p_valor<>round(p_valor,2) then raise exception 'Informe um valor válido.' using errcode='23514'; end if;
 insert into public.espaco_recebimentos(agendamento_id,profissional,valor,forma_pagamento,recebido_em,registrado_por)
 values(a.id,a.profissional,p_valor,p_forma,(p_data::timestamp+interval '12 hours') at time zone 'America/Sao_Paulo',p_ator);
 update public.espaco_agendamentos set status='concluido' where id=a.id;
end $$;
revoke all on function public.espaco_concluir_atendimento(uuid,uuid,text,numeric,text,date) from public,anon,authenticated;
grant execute on function public.espaco_concluir_atendimento(uuid,uuid,text,numeric,text,date) to service_role;

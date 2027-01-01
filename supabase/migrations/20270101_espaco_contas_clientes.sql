-- Contas individuais e histórico vinculado ao UUID autenticado (não por telefone).
create table public.espaco_perfis_clientes(
 user_id uuid primary key references auth.users(id) on delete cascade,
 nome text not null check(length(trim(nome)) between 3 and 90),
 telefone text not null check(telefone ~ '^[0-9]{10,13}$'),
 email text not null default (auth.jwt()->>'email'),
 criado_em timestamptz not null default now()
);
alter table public.espaco_perfis_clientes enable row level security;
revoke all on public.espaco_perfis_clientes from public,anon,authenticated;
grant select on public.espaco_perfis_clientes to authenticated;
grant insert(user_id,nome,telefone) on public.espaco_perfis_clientes to authenticated;
grant update(nome,telefone) on public.espaco_perfis_clientes to authenticated;
grant all on public.espaco_perfis_clientes to service_role;
create policy perfis_cliente_read on public.espaco_perfis_clientes for select to authenticated
 using(user_id=(select auth.uid()) or exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid()) and a.perfil='superadmin'));
create policy perfis_cliente_insert on public.espaco_perfis_clientes for insert to authenticated
 with check(user_id=(select auth.uid()) and email=(select auth.jwt()->>'email') and not exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid())));
create policy perfis_cliente_update on public.espaco_perfis_clientes for update to authenticated
 using(user_id=(select auth.uid()) and not exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid())))
 with check(user_id=(select auth.uid()) and not exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid())));
alter table public.espaco_agendamentos add column cliente_usuario_id uuid references auth.users(id) on delete set null;
alter table public.espaco_agendamentos add column valor_previsto numeric(10,2) check(valor_previsto>=0);
alter table public.espaco_agendamentos add column whatsapp_autorizado boolean not null default false;
create index espaco_agendamentos_usuario_idx on public.espaco_agendamentos(cliente_usuario_id,inicio desc);
create policy espaco_cliente_agendamentos_read on public.espaco_agendamentos for select to authenticated
 using(cliente_usuario_id=(select auth.uid()));
-- Notificação transacional: a confirmação não se perde quando a integração está indisponível.
create table public.espaco_notificacoes(
 id uuid primary key default gen_random_uuid(),
 agendamento_id uuid not null references public.espaco_agendamentos(id) on delete restrict,
 profissional text not null check(profissional in ('Vanessa Figueiredo','Fabiana dos Santos')),
 inicio timestamptz not null,
 estado text not null default 'pendente' check(estado in ('pendente','aguardando_configuracao','enviando','aceito','falhou','verificar','obsoleto')),
 mensagem_id text,
 atualizado_em timestamptz not null default now(),
 unique(agendamento_id,inicio)
);
alter table public.espaco_notificacoes enable row level security;
revoke all on public.espaco_notificacoes from public,anon,authenticated;
grant select on public.espaco_notificacoes to authenticated;
grant all on public.espaco_notificacoes to service_role;
create policy notificacoes_equipe_read on public.espaco_notificacoes for select to authenticated
 using(public.espaco_pode_acessar(profissional));
create index espaco_notificacoes_agenda_idx on public.espaco_notificacoes(agendamento_id,inicio);
create function vf_privado.confirmacao_whatsapp() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.status='confirmado' and (tg_op='INSERT' or old.status<>'confirmado') then
  if current_user in ('authenticated','anon') then
   raise exception 'Atualize o aplicativo para confirmar e registrar a notificação.' using errcode='42501';
  end if;
  if new.whatsapp_autorizado then
   insert into public.espaco_notificacoes(agendamento_id,profissional,inicio)
   values(new.id,new.profissional,new.inicio) on conflict(agendamento_id,inicio) do nothing;
  end if;
 end if;
 return new;
end $$;
create trigger espaco_confirmacao_whatsapp after insert or update of status on public.espaco_agendamentos
 for each row execute function vf_privado.confirmacao_whatsapp();

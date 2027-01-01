-- Informações do estabelecimento utilizadas na confirmação do WhatsApp.
create table public.espaco_configuracoes (
 id smallint primary key default 1 check (id=1),
 endereco text not null default '' check (char_length(endereco)<=300),
 mapa_url text not null default '' check (char_length(mapa_url)<=1000 and (mapa_url='' or mapa_url ~ '^https://(maps[.]app[.]goo[.]gl/|goo[.]gl/maps/|maps[.]google[.]com([.]br)?/|(www[.])?google[.]com([.]br)?/maps([/?#]|$))'))
);
insert into public.espaco_configuracoes(id) values(1);
alter table public.espaco_configuracoes enable row level security;
revoke all on public.espaco_configuracoes from public,anon,authenticated;
grant select on public.espaco_configuracoes to authenticated;
grant update(endereco,mapa_url) on public.espaco_configuracoes to authenticated;
grant all on public.espaco_configuracoes to service_role;
create policy espaco_config_equipe_read on public.espaco_configuracoes for select to authenticated
 using (exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid())));
create policy espaco_config_superadmin_update on public.espaco_configuracoes for update to authenticated
 using (exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid()) and a.perfil='superadmin'))
 with check (exists(select 1 from public.espaco_admins a where a.user_id=(select auth.uid()) and a.perfil='superadmin'));

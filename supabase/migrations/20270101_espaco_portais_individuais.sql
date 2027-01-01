-- Cada profissional passa a consultar exclusivamente os próprios recebimentos.
-- O superadministrador mantém acesso integral. O público não recebe permissão.
alter policy recebimentos_superadmin on public.espaco_recebimentos
 using (public.espaco_pode_acessar(profissional));
alter policy recebimentos_superadmin on public.espaco_recebimentos
 rename to recebimentos_por_profissional;

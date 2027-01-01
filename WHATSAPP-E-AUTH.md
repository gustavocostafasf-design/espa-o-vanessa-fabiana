# Espaço VF — configuração de autenticação e confirmação por WhatsApp

## Um link para todos
https://gustavocostafasf-design.github.io/espa-o-vanessa-fabiana/

Os perfis existentes continuam vinculados ao Supabase Auth; clientes usam e-mail e senha, nome e telefone. Não associe agendamentos anteriores a uma conta apenas por coincidência de telefone.

## E-mail de confirmação e recuperação
1. No painel do Supabase, configure Authentication > URL Configuration: use o link principal como Site URL e adicione os caminhos de entrada/recovery existentes à lista Redirect URLs, inclusive /agenda.html.
2. Em Authentication > Email / SMTP Settings, configure um provedor SMTP transacional (por exemplo, Resend ou Brevo), com remetente verificado, host, porta, usuário e senha SMTP.
3. Mantenha Confirm email ativado. Envie o teste para uma caixa de e-mail externa que você controle; verifique a confirmação e a recuperação. O SMTP padrão do Supabase não é adequado a clientes externas.
4. Nunca coloque a senha SMTP em JavaScript público.

## WhatsApp: confirmação por link, sem API
1. Vanessa ou Fabiana entra com sua própria conta no aplicativo em um aparelho conectado ao seu WhatsApp.
2. Abre a agenda, escolhe o atendimento e toca em **Confirmar e abrir WhatsApp**.
3. O aplicativo confirma o agendamento no Supabase e abre a conversa da cliente com a mensagem já preenchida (nome, profissional, serviço, dia da semana, horário, duração, valor, endereço e rota).
4. A profissional confere o número remetente e toca em **Enviar** no WhatsApp. Se precisar, retorna à agenda e usa **Abrir mensagem no WhatsApp**.
5. O painel de Gustavo também permite **Confirmar e abrir WhatsApp** ou **Só confirmar**. O WhatsApp abre com a conta conectada no dispositivo; use o aparelho ou sessão da profissional quando quiser enviar do número dela.
Não há integração com a API da Meta nem disparo automático de mensagens no fluxo v12. O sistema não consegue verificar se a profissional tocou em Enviar. O endereço e o link opcional do Google Maps são gerenciados por Gustavo em Minha conta > Endereço do espaço. Se o endereço não estiver cadastrado, a mensagem orienta a solicitar a localização à profissional, sem inventar endereço. A abertura da mensagem exige autorização da cliente registrada no agendamento ou confirmada pela equipe se a recebeu por outro meio. Se o navegador bloquear o redirecionamento, use o botão Abrir mensagem no WhatsApp na agenda.
A mensagem inclui os emojis U+2705, U+1F485 e U+1F4CD. O redirecionamento de wa.me foi testado e substituiu os três por U+FFFD; o fluxo de confirmação agora usa diretamente https://api.whatsapp.com/send com telefone e texto em UTF-8 codificado uma única vez. O botão Copiar mensagem oferece uma alternativa se o dispositivo alterar o texto. O link curto /l/ abre uma página leve sem imagens, com botão Abrir no Google Maps; o endereço e a rota são carregados da configuração atual do espaço pelo endpoint público somente de leitura espaco-local-v1. O WhatsApp decide se exibe uma prévia textual de links e não permite suprimi-la de forma garantida pelo fluxo de conversa em um clique.
Teste o fluxo com um número próprio e confira o remetente em cada aparelho.
 
Enquanto o SMTP ainda precisa ser confirmado, a reserva sem conta está disponível como opção. Ela aparece para a equipe, mas não é vinculada a um histórico pessoal autenticado. Após validar o e-mail de cadastro em produção, configure o segredo `VF_REQUIRE_CUSTOMER_ACCOUNT=true` para exigir conta no fluxo v7; desative também o endpoint de reservas legadas v4 ou bloqueie novas inserções sem conta por migração após verificar que nenhum cliente utiliza o fluxo antigo.

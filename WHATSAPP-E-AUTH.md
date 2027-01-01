# Espaço VF — configuração de autenticação e confirmação por WhatsApp

## Um link para todos
https://gustavocostafasf-design.github.io/espa-o-vanessa-fabiana/

Os perfis existentes continuam vinculados ao Supabase Auth; clientes usam e-mail e senha, nome e telefone. Não associe agendamentos anteriores a uma conta apenas por coincidência de telefone.

## E-mail de confirmação e recuperação
1. No painel do Supabase, configure Authentication > URL Configuration: use o link principal como Site URL e adicione os caminhos de entrada/recovery existentes à lista Redirect URLs, inclusive /agenda.html.
2. Em Authentication > Email / SMTP Settings, configure um provedor SMTP transacional (por exemplo, Resend ou Brevo), com remetente verificado, host, porta, usuário e senha SMTP.
3. Mantenha Confirm email ativado. Envie o teste para uma caixa de e-mail externa que você controle; verifique a confirmação e a recuperação. O SMTP padrão do Supabase não é adequado a clientes externas.
4. Nunca coloque a senha SMTP em JavaScript público.

## WhatsApp: cada profissional com seu número
Use a WhatsApp Business Platform (Cloud API oficial). As profissionais podem migrar do WhatsApp comum para o WhatsApp Business, preservando os dados conforme as orientações oficiais; verifique disponibilidade do recurso de coexistência para utilizar o app e a API no mesmo número. Não exclua uma conta nem remova um número antes de verificar as opções de migração.
1. Crie/acesse um portfólio de negócios no Meta Business Suite e um aplicativo empresarial em https://developers.facebook.com/.
2. Adicione o produto WhatsApp e conecte/verifique individualmente os números de Vanessa e Fabiana. No WhatsApp Manager, obtenha os respectivos Phone Number IDs.
3. Gere credencial de acesso apropriada para envio de mensagens, com permissão whatsapp_business_messaging e acesso aos ativos corretos.
4. Crie e aprove um modelo utilitário em português (Brasil), com seis parâmetros posicionais, sem cabeçalho de mídia:
   Olá, {{1}}! Seu atendimento no Espaço Vanessa & Fabiana foi confirmado.
   Serviço: {{2}}
   Profissional: {{3}}
   Data: {{4}}
   Horário: {{5}}
   Valor: {{6}}
   Até lá!
5. No Supabase > Edge Functions > Secrets, salve os seguintes segredos, sem expor credenciais no repositório ou frontend:
   - VF_WA_GRAPH_VERSION: versão ativa da Graph API para o aplicativo Meta (formato vNN.0).
   - VF_WA_VANESSA_PHONE_ID, VF_WA_VANESSA_TOKEN, VF_WA_VANESSA_TEMPLATE
   - VF_WA_FABIANA_PHONE_ID, VF_WA_FABIANA_TOKEN, VF_WA_FABIANA_TEMPLATE
6. Faça um agendamento autorizado de teste para um telefone sob seu controle e confirme pela profissional correta. Verifique a mensagem recebida e o número remetente. Repita com a outra profissional.

A notificação automática não é considerada enviada se a Meta não aceitar a solicitação. O painel registra estado de configuração, aceitação ou falha; aceitação de API não é garantia de entrega (não há webhook de entrega neste estágio). O envio manual fica disponível no telefone da própria profissional enquanto a API não estiver conectada. As clientes que não autorizarem WhatsApp acompanham a confirmação pelo histórico.

Enquanto o SMTP ainda precisa ser confirmado, a reserva sem conta está disponível como opção. Ela aparece para a equipe, mas não é vinculada a um histórico pessoal autenticado. Após validar o e-mail de cadastro em produção, configure o segredo `VF_REQUIRE_CUSTOMER_ACCOUNT=true` para exigir conta no fluxo v7; desative também o endpoint de reservas legadas v4 ou bloqueie novas inserções sem conta por migração após verificar que nenhum cliente utiliza o fluxo antigo.

# Nexa IA — SaaS de inteligência artificial

Plataforma completa: landing page, cadastro/login (Supabase Auth), chat de IA com histórico e streaming, planos
(Gratuito, Pro, Premium), pagamentos por assinatura (Mercado Pago), painel do usuário e painel administrativo.

**Arquitetura (por que a chave da IA fica segura):** o GitHub Pages só serve arquivos estáticos. Tudo que é secreto
(chave do OpenRouter, token do Mercado Pago, service_role) fica nas **Edge Functions do Supabase**, como *secrets*.
O navegador só conversa com o Supabase; ele nunca vê a chave da IA.

```
Navegador (GitHub Pages)  ──►  Supabase Edge Functions  ──►  OpenRouter / Mercado Pago
        │                              │
        └──────► Supabase Auth + Postgres (RLS) ◄──────┘
```

> ⚠️ **Sobre a chave do OpenRouter:** como ela foi colada em uma conversa, trate-a como exposta. Gere uma **nova**
> em https://openrouter.ai/keys, apague a antiga e use só a nova nos passos abaixo. Nunca coloque a chave em
> arquivos do repositório, no `.env` do frontend nem em *secrets* do GitHub com prefixo `VITE_` (tudo que tem
> `VITE_` vai para o navegador).

## Estrutura

```
src/                  Frontend React + TypeScript (páginas, componentes, contexts, services, lib, types, config)
supabase/migrations/  001_schema.sql (tabelas, índices, RLS, funções)
supabase/functions/   chat · billing · mp-webhook · admin · _shared
.github/workflows/    deploy.yml (build + deploy automático no GitHub Pages)
```


## MODO SIMPLES — site pronto, sem GitHub Actions (recomendado se deu tela branca)

Use o arquivo **`nexa-ia-site.zip`** (site já compilado):

1. Extraia o zip. Abra o arquivo **`config.js`** e preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY`
   (são dados públicos; a chave da IA continua só no Supabase).
2. Crie um repositório no GitHub e envie **o conteúdo extraído** (`index.html`, `config.js`, `assets/`, `.nojekyll`)
   para a **raiz** do repositório. `index.html` tem que aparecer na primeira tela do repositório.
3. **Settings → Pages → Source: Deploy from a branch → Branch: main → pasta: / (root) → Save.**
4. Espere 1 a 2 minutos e abra `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Para mudar a configuração depois, edite só o `config.js` no GitHub (ícone de lápis) — não precisa recompilar.

> Se aparecer erro em vez de tela branca, a mensagem na tela diz o que faltou. Se o código-fonte (`nexa-ia.zip`)
> for enviado com *Source: Deploy from a branch*, o site NÃO funciona: nesse caso use *GitHub Actions* ou o site pronto.

## Passo 1 — Criar o banco no Supabase (grátis)

1. Crie uma conta em https://supabase.com e clique em **New project** (plano **Free**). Anote a senha do banco.
2. Em **SQL Editor → New query**, cole todo o conteúdo de `supabase/migrations/001_schema.sql` e clique em **Run**.
3. Em **Project Settings → API**, copie a **Project URL** e a **anon public key**.
4. Em **Authentication → URL Configuration**:
   - **Site URL:** `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`
   - **Redirect URLs:** adicione `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/**` e `http://localhost:5173/**`
5. Em **Authentication → Providers → Email**, mantenha **Confirm email** ligado.
   (Os e-mails gratuitos do Supabase têm limite por hora; para produção configure um SMTP próprio em *Authentication → SMTP*.)

> O plano Free do Supabase pausa projetos sem atividade por 7 dias. Basta reativar no painel.

## Passo 2 — Publicar as Edge Functions e guardar as chaves

No seu computador (precisa de Node 20+):

```bash
npm install
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF      # o ref é o trecho da URL: https://REF.supabase.co

# Segredos (ficam só no Supabase, nunca no GitHub):
npx supabase secrets set OPENROUTER_API_KEY=COLE_AQUI_A_NOVA_CHAVE
npx supabase secrets set SITE_URL=https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO
npx supabase secrets set ALLOWED_ORIGINS=https://SEU-USUARIO.github.io
# (os de pagamento você define no Passo 5)

npx supabase functions deploy chat
npx supabase functions deploy billing
npx supabase functions deploy admin
npx supabase functions deploy mp-webhook --no-verify-jwt
```

Também dá para ver/editar os segredos em **Edge Functions → Secrets** no painel do Supabase.
Para trocar de modelo depois, use o **painel admin** (sem rebuild e sem novo deploy).

## Passo 3 — Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie o projeto:
   ```bash
   git init && git add . && git commit -m "Nexa IA"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/NOME-DO-REPOSITORIO.git
   git push -u origin main
   ```
2. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → New repository secret**, crie:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key
   (Essas duas são públicas por natureza; a proteção dos dados vem do RLS.)
4. Faça um push na `main` (ou rode o workflow em **Actions**). O site ficará em
   `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Teste local: copie `.env.example` para `.env`, preencha e rode `npm run dev`.

## Passo 4 — Criar o administrador

1. Crie sua conta pelo site e confirme o e-mail.
2. No **SQL Editor** do Supabase rode (trocando o e-mail):
   ```sql
   update public.profiles set role = 'admin' where email = 'seu@email.com';
   ```
3. Faça login: aparecerá o botão **Admin** no painel. Ninguém consegue virar admin pelo navegador (o RLS bloqueia
   a coluna `role` e a Edge Function `admin` confere o papel no banco).

## Passo 5 — Mercado Pago (assinaturas)

1. Crie uma aplicação em https://www.mercadopago.com.br/developers/panel/app (produto: **Assinaturas / Pagamentos recorrentes**).
2. Copie o **Access Token** (use o de **testes** primeiro) e rode:
   ```bash
   npx supabase secrets set MP_ACCESS_TOKEN=SEU_ACCESS_TOKEN
   ```
3. Em **Webhooks** da aplicação, configure a URL
   `https://SEU_PROJECT_REF.supabase.co/functions/v1/mp-webhook` e marque os eventos
   **Planos e assinaturas** (`subscription_preapproval`) e **Pagamentos recorrentes** (`subscription_authorized_payment`).
4. Copie a **assinatura secreta** do webhook e rode:
   ```bash
   npx supabase secrets set MP_WEBHOOK_SECRET=SUA_ASSINATURA_SECRETA
   ```
5. **Modo de testes:** use credenciais de teste e *contas de teste* (vendedor e comprador) conforme a documentação do
   Mercado Pago. O e-mail do pagador precisa ser o da conta de teste compradora.
6. Para produção, troque pelo Access Token e pela assinatura secreta de **produção** e refaça os `secrets set`.

**Como a compra é confirmada:** ao voltar do checkout, o site **não** libera nada. O Mercado Pago avisa o webhook; a
função valida a assinatura HMAC, consulta o estado real da assinatura na API do Mercado Pago e só então atualiza o
plano. Pagamento vencido/cancelado volta o usuário ao plano gratuito automaticamente (com 3 dias de tolerância).

## Passo 6 — Checklist de testes

- [ ] Cadastro → e-mail de confirmação → login
- [ ] Recuperar senha (o link volta para `#/redefinir-senha`)
- [ ] Enviar mensagem no chat (resposta chega em streaming)
- [ ] Gastar as 10 mensagens do plano gratuito e ver o bloqueio
- [ ] Criar/renomear/excluir conversas
- [ ] Painel admin: usuários, limites, modelo padrão
- [ ] Assinar um plano em modo de testes e conferir o painel

## Segurança — resumo

- Chave da IA, token do Mercado Pago e `service_role`: apenas como *secrets* das Edge Functions.
- RLS em todas as tabelas; `profiles.role` e `is_active` não podem ser alterados pelo usuário.
- Mensagens só são gravadas pelo backend; limite diário aplicado de forma atômica no banco.
- Anti-flood (1 mensagem a cada 3 s), validação de entradas, CORS restrito por `ALLOWED_ORIGINS`.
- Webhook com validação HMAC e consulta direta à API do Mercado Pago.

## Limitações conhecidas

- O modelo `openrouter/free` é gratuito e pode ter filas, lentidão ou limites do próprio OpenRouter.
- Se o usuário interromper a geração, a resposta parcial não é salva no histórico.
- Textos de Termos e Privacidade são modelos: revise com um advogado.
- Pagamentos só podem ser validados de ponta a ponta com suas credenciais; o código segue a documentação oficial
  de assinaturas (`/preapproval`), mas teste em modo sandbox antes de ir para produção.

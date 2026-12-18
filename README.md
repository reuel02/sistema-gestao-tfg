# Sistema de Gestão TFG Imports

Aplicação web operacional para controle de estoque e vendas de motos elétricas (**Mercado Livre** e **Venda direta**), controle de peças por SKU, ordens de serviço da oficina com fotos privadas, finalização com montagem assistida de mensagem para WhatsApp e portal de acompanhamento para o cliente.

---

## Pré-requisitos

- **Node.js** 22+ e **npm** 10+
- **Docker** (necessário para rodar o Supabase CLI localmente)
- Conta no **Supabase** para ambiente de produção/homologação (ou execução local via `npx supabase start`)

---

## Instalação e variáveis de ambiente

1. Instale as dependências:

```bash
npm install
```

2. Crie `.env.local` a partir do arquivo de exemplo:

```bash
cp .env.example .env.local
```

Variáveis em `.env.example`:

- `VITE_SUPABASE_URL`: URL do projeto Supabase (ex.: `http://127.0.0.1:54321` no ambiente local).
- `VITE_SUPABASE_ANON_KEY`: chave pública `anon` / publishable do projeto.

> **Segurança:** nunca utilize prefixo `VITE_` para `service_role`, segredos de banco ou tokens administrativos. A chave `service_role` permanece exclusivamente no ambiente de servidor das Edge Functions.

---

## Comandos disponíveis

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento Vite (`http://localhost:5173`) |
| `npm run build` | Executa checagem TypeScript estrita (`tsc -b`) e gera build em `dist/` |
| `npm run preview` | Serve o build de produção localmente |
| `npm run lint` | Executa ESLint estrito em todo o projeto |
| `npm run typecheck` | Valida TypeScript em modo estrito (`--noEmit`) |
| `npm run test` / `npm run test:unit` | Executa testes unitários (formatadores, fuso, telefone/WhatsApp, polling do portal) |
| `npm run test:integration` | Executa testes de integração contra o Supabase local (RLS, Storage privado, concorrência e Edge Function) |
| `npm run db:types` | Regenera `src/lib/supabase/database.types.ts` a partir do schema `tfg` local |
| `npm run impeccable:detect` | Executa o detector do Impeccable sobre `src/` |

---

## Configuração do backend Supabase e schema `tfg`

### 1. Migrações SQL e exposição do schema `tfg`

Todas as tabelas, sequências, políticas RLS e funções de negócio vivem isoladas no schema **`tfg`**, preservando `auth`, `storage` e `public`.

- **Localmente:** `supabase/config.toml` já inclui `tfg` em `[api].schemas` e desabilita cadastro público (`enable_signup = false`) e seed automático (`[db.seed] enabled = false`). Execute:

```bash
npx supabase start
npx supabase status -o env
```

- **Em um projeto Supabase Cloud (também compatível 100% pelo painel web, sem Docker):**
  1. Execute as migrações versionadas em `supabase/migrations/` na ordem cronológica (`0001` até `202612180006_part_auto_sku_and_fixed_un.sql`), via `npx supabase db push` ou colando cada arquivo em **SQL Editor → New query**.
     - A migração `202612180006` configura geração automática de SKU único sequencial para peças (`TFG-P-0001`, `TFG-P-0002`, ...) e unidade de medida fixa em `UN`.
  2. No painel do Supabase, acesse **Project Settings → Data API → Exposed schemas** e adicione **`tfg`**.
  3. Confirme os privilégios mínimos definidos em `202612180004_rls_and_storage.sql`, `202612180005_rpcs_and_metrics.sql` e `202612180006_part_auto_sku_and_fixed_un.sql`:
     - `anon` e `PUBLIC` não possuem `USAGE` no schema `tfg` nem `SELECT`/`EXECUTE` nas tabelas e RPCs internas.
     - Usuários `authenticated` possuem apenas `SELECT` protegido por RLS (`tfg.is_active_staff()`) e `EXECUTE` nas RPCs transacionais `SECURITY DEFINER` (`SET search_path = ''`), que validam `tfg.require_staff()`.
     - A tabela `tfg.portal_rate_limits` e as funções `tfg.check_portal_rate_limit` / `tfg.get_public_service_order_by_token_hash` são restritas exclusivamente a `service_role`.

### 2. Autenticação interna e provisionamento da primeira conta

O cadastro público está desativado (**Authentication → Sign In / Providers → Allow new users to sign up = OFF** no Cloud). Estar autenticado no Supabase Auth **não** garante acesso: o usuário precisa de um registro ativo em `tfg.staff_members`.

1. Crie o usuário no painel do Supabase (**Authentication → Users → Add user**) ou via API Admin e copie o `UUID` gerado.
2. Cadastre-o como membro ativo da equipe no banco:

```sql
INSERT INTO tfg.staff_members (user_id, display_name, email, role, is_active)
VALUES ('<UUID_DO_USUARIO>', 'Nome do Responsável', 'equipe@tfgimports.com.br', 'admin', true);
```

### 3. Storage privado (`os-entry-photos`) e limpeza de órfãos

- O bucket `os-entry-photos` é criado com `public = false`, limite de **8 MB por arquivo** e tipos permitidos **JPEG, PNG e WebP** (`image/jpeg`, `image/png`, `image/webp`).
- Cada abertura de OS exige entre **1 e 8 fotos**. O frontend envia primeiro para `staging/<uid>/<lote>/<uuid>.<ext>` e só grava a OS após confirmação de todos os uploads; se algum arquivo falhar, o usuário pode reenviar ou remover individualmente sem criar OS incompleta.
- Para limpar arquivos órfãos de envios abortados após 24 horas, utilize `tfg.list_orphan_staging_photos(24)` e remova os caminhos retornados via API de Storage (`supabase.storage.from('os-entry-photos').remove(paths)`).

### 4. Edge Function `portal-status` e portal público

O portal de acompanhamento (`/acompanhar#<token>` ou `/acompanhar#token=<token>`) consulta a Edge Function `supabase/functions/portal-status/index.ts` (escrita sem dependências externas para facilitar o deploy direto pelo **Edge Functions → Editor** do painel web), que:

- Responde preflight `OPTIONS` com status `200` e cabeçalhos CORS dinâmicos (`Access-Control-Allow-Origin` e fusão de `Access-Control-Request-Headers`), replicados também em todas as respostas HTTP (`200`, `400`, `404`, `405`, `429`, `500`, `503`).
- Lê o token enviado no corpo `POST` (nunca em query string), calcula o hash SHA-256 e valida expiração (padrão de **30 dias**, renovável e revogável pela equipe) e revogação via RPCs no schema `tfg` usando `service_role`.
- Aplica limite de requisições por janela (`60 req / 60s` por IP hash) via `tfg.portal_rate_limits`.
- Retorna exclusivamente os campos públicos autorizados (`order_number`, `bike_model`, `bike_color`, `status`, `opened_at`, `completed_at`, `last_updated_at`, `timeline` com observações públicas em texto simples), sem expor nome completo, telefone, fotos, orçamento, prioridade, peças ou notas internas.
- Emite cabeçalhos `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow, noarchive` e `Referrer-Policy: no-referrer`.

Deploy pela CLI (opcional) ou pelo painel (**Edge Functions → portal-status → Details → Enforce JWT verification = OFF**):

```bash
npx supabase functions deploy portal-status --no-verify-jwt
```

---

## Publicação da SPA (fallback de rotas)

Como o roteamento usa `BrowserRouter` (`/motos`, `/pecas`, `/oficina`, `/acompanhar`), o servidor estático deve redirecionar rotas desconhecidas para `/index.html`:

- **Vercel:** configurado em `vercel.json`.
- **Netlify / Cloudflare Pages:** configurado em `public/_redirects`.
- **Nginx:** `try_files $uri $uri/ /index.html;`.

---

## Seed opcional de desenvolvimento

O arquivo `supabase/seed.dev.sql` contém dados fictícios de exemplo (modelos, cores, motos, movimentações de peças) para validação visual local. **Ele nunca é aplicado automaticamente** (`[db.seed] enabled = false` em `supabase/config.toml`). Caso queira popular dados de teste localmente após criar sua primeira conta em `tfg.staff_members`, execute manualmente via `psql`:

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/seed.dev.sql
```

---

## Documentação complementar e limitações conhecidas

- Paleta extraída da marca e tokens WCAG AA: [docs/brand-tokens.md](docs/brand-tokens.md)
- Auditoria técnica e visual (Impeccable + inspeção responsiva): [docs/ui-audit.md](docs/ui-audit.md)
- **Limitações intencionais do escopo inicial:** não inclui módulo financeiro, emissão fiscal, cobrança/pagamentos, integração automática com API do Mercado Livre, envio automático de WhatsApp nem rastreamento logístico/GPS. O portal atualiza automaticamente a cada 15 segundos enquanto a aba está visível (não utiliza Realtime anônimo sobre tabelas internas).

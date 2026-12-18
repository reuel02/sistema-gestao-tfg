# Auditoria Técnica e Visual de Interface — TFG Imports

Este documento registra as verificações de qualidade visual, responsividade operacional em celulares/tablets/desktops, acessibilidade básica, contraste, dropdowns customizados e segurança do frontend compilado (**Impeccable** + **Playwright** + verificações de build/bundle) sobre a preview de produção (`vite preview`) conectada ao Supabase local.

---

## 1. Escopo, larguras e telas auditadas

- **Ferramentas utilizadas:** `impeccable@4.13.16` (análise estática de `src/`, inspeção por URL e varredura via Chrome DevTools Protocol `--cdp 9222`), Playwright + Chromium headless, TypeScript (`tsc -b --noEmit`), ESLint e Vitest.
- **Larguras de viewport verificadas:** `320 px`, `390 px`, `768 px`, `820 px`, `1024 px` e `1440 px`.
- **Rotas e estados inspecionados (`61` checagens de largura + inspeção de dropdowns e modais):**
  - Pública — Login (`/login`): `320, 390, 768, 820, 1024, 1440 px` + análise direta por URL.
  - Privada — Visão geral (`/`): `320, 390, 768, 820, 1024, 1440 px` + varreduras CDP em `768 px` e `1440 px`.
  - Privada — Motos (`/motos`): `320, 390, 768, 820, 1024, 1440 px`, varreduras CDP em `768 px` e `1440 px`, abertura do `DropdownSelect` de **Modelo** nos filtros (`768 px`) e dentro do modal **Cadastrar moto** (`390 px`, validando ajuste dentro da viewport e fechamento isolado via `Escape` sem fechar o modal).
  - Privada — Detalhe da moto (`/motos/:id`): `320, 390, 768, 820, 1024, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Peças (`/pecas`): `320, 390, 768, 820, 1024, 1440 px`, varreduras CDP em `768 px` e `1440 px` + conferência do modal **Cadastrar peça** (`390 px`) exibindo SKU automático (`Gerado automaticamente`) e unidade fixa `UN (fixa)`.
  - Privada — Detalhe da peça (`/pecas/:id`): `320, 390, 768, 820, 1024, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Oficina (`/oficina`): `320, 390, 768, 820, 1024, 1440 px` + varreduras CDP em `768 px` e `1440 px`.
  - Privada — Abrir OS (`/oficina/nova`): `320, 390, 768, 820, 1024, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Detalhe da OS (`/oficina/:id`): `320, 390, 768, 820, 1024, 1440 px` + varredura CDP (`1440 px`).
  - Pública — Portal de acompanhamento com token válido (`/acompanhar#token=<TOKEN>`): `320, 390, 768, 820, 1024, 1440 px` + análise direta por URL (requisição cross-origin real de `127.0.0.1:4173` para `127.0.0.1:54321`).
  - Pública — Portal de acompanhamento com token inválido (`/acompanhar#token=token_invalido_123456789012345`): verificação em `390 px` confirmando resposta HTTP `404` controlada pela Edge Function `portal-status` com cabeçalhos CORS válidos e tela neutra (*Link indisponível*).

---

## 2. Histórico de achados e correções aplicadas

### Primeira bateria (contraste inicial, semântica e mobile)

| Categoria / Código | Local afetado | Correção aplicada |
| --- | --- | --- |
| `[low-contrast]` | `FormFields.tsx`, `MotosListPage.tsx`, `PecasListPage.tsx`, `OficinaListPage.tsx` | Placeholders alterados para `placeholder:text-muted` (contraste `>= 6.5:1` sobre `--surface-raised`). |
| `[hover-layout-shift]` | `src/app/AppShell.tsx` | Link *Pular para o conteúdo* alterado para `fixed top-3 left-3 ... -translate-y-24 focus:translate-y-0 transition-transform`. |
| `[nested-cards]` | `src/features/oficina/CreateServiceOrderPage.tsx` | Estado vazio da galeria de fotos simplificado para separador superior limpo (`border-t border-outline`). |
| `[straggler]` | `src/index.css` | Regra global `p { text-wrap: pretty; }`. |
| Visual mobile (`390 px`) | `src/features/pecas/PartMetricsSection.tsx` | Adicionada listagem mobile dedicada (`md:hidden`) para evitar compressão em colunas estreitas. |
| Visual mobile (`390 px`) | `src/features/portal/PortalPage.tsx` | Subtítulo do cabeçalho encurtado para `"Portal da oficina"` para não truncar em `390 px`. |

### Segunda bateria (CORS do portal, dropdowns customizados, peças UN/SKU automático e ajuste fino tablet/mobile)

| Categoria / Origem | Local afetado | Melhoria / Correção aplicada |
| --- | --- | --- |
| CORS no portal público | `supabase/functions/portal-status/index.ts`, `src/lib/supabase/client.ts`, `src/features/portal/usePortalPolling.ts` | Edge Function reescrita sem imports externos; resposta explícita de preflight `OPTIONS` (`HTTP 200` com `Access-Control-Allow-Origin` dinâmico e fusão de `Access-Control-Request-Headers`); cabeçalhos CORS em todas as respostas; remoção de `cache: 'no-store'` no `fetch` e envio de `Authorization: Bearer` quando `VITE_SUPABASE_ANON_KEY` for JWT legado. |
| Dropdowns do sistema | `src/components/ui/DropdownSelect.tsx`, `FormFields.tsx`, `Dialog.tsx`, `MotosListPage`, `BikeDialogs`, `BikeMetricsSection`, `OficinaListPage`, `CreateServiceOrderPage`, `ServiceOrderDialogs`, `PartDialogs` | Substituídos todos os `<select>` nativos (0 restantes em `src/`) por componente acessível via Portal (`z-[70]`), busca integrada em listas maiores, feedback visual de seleção/foco/badge, proteção de bordas da viewport e coordenação de `Escape` com `<Dialog>`. |
| SKU automático e `UN` fixo | `202612180006_part_auto_sku_and_fixed_un.sql`, `seed.dev.sql`, `pecas.repository.ts`, `PartDialogs.tsx`, `PecasListPage.tsx` | Geração transacional automática de SKU sequencial (`TFG-P-XXXX`), unidade normalizada/fixa em `UN` e exibição somente leitura no cadastro/edição de peças. |
| Tablet `768 px` (`shots-v2`) | `src/app/AppShell.tsx` | Adicionada barra superior dedicada para tablets (`768–1023 px`), preservando largura total de tela. Na inspeção visual de `768 px`, corrigido o encolhimento de `BrandLogo` (`shrink-0`) que truncava `"TFG Imports"` para `"T"`, ocultando o nome do colaborador abaixo de `900 px`. |
| Layout mobile/tablet operacional | `MotosListPage`, `PecasListPage`, `OficinaListPage`, `DashboardPage`, `BikeMetricsSection`, `PeriodFilter`, `Pagination`, `Button`, `Dialog`, `ServiceOrderDetailPage`, `PortalPage` | Botões em `Motos` alinhados lado a lado em tablet (`md:flex-nowrap`); listas operacionais em grade de 2 colunas no tablet sem cartões aninhados; remoção de cartões órfãos no Dashboard (`sm:col-span-2 lg:col-span-1`); alvos táteis `>= 40–44 px` e `max-h-[90dvh]` com `safe-area-inset` em modais. |
| `[repeated-container-text]` CDP (`/oficina/nova`) | `src/components/ui/FormFields.tsx`, `CreateServiceOrderPage.tsx`, `PartDialogs.tsx` | Aviso identificado pelo Impeccable (`"(opcional)"` repetido 4× no card de campos opcionais da abertura de OS). Consolidada a marcação `(opcional)` no título da seção com prop `hideOptionalLabel` nos campos internos. |

---

## 3. Verificação final pós-ajustes (comandos e resultados reais)

Todos os comandos e varreduras abaixo foram executados após a última alteração em `src/`:

| Verificação | Comando executado | Resultado observado |
| --- | --- | --- |
| Tipagem estrita | `npm run typecheck` (`tsc -b --noEmit`) | Passou (**0 erros**). |
| Lint estrito | `npm run lint` (`eslint .`) | Passou (**0 erros, 0 avisos**). |
| Testes unitários | `npm run test:unit` (`vitest run src/`) | Passou (**15/15** testes em 2 arquivos: `format.test.ts` e `usePortalPolling.test.ts`). |
| Testes de integração | `npm run test:integration` (`vitest run tests/integration/`) | Passou (**5/5** testes em `supabase.integration.test.ts`, incluindo criação concorrente de peças com SKU `TFG-P-` e `UN`, imutabilidade na edição e preflight/respostas CORS de `portal-status`). |
| Build de produção | `npm run build` (`tsc -b && vite build`) | Passou em **1,24s** (`dist/index.html` 0,65 kB; CSS `46.29 kB` / `8.56 kB` gzip; JS `713.50 kB` / `195.56 kB` gzip). |
| Impeccable estático (`src/`) | `npx impeccable detect src/` | 51 arquivos verificados, código de saída **0**. |
| `<select>` nativos restantes | `rg -n "<select\|tfg-part-units\|COMMON_UNITS" src/` | Nenhuma ocorrência (`ZERO_NATIVE_SELECTS_CONFIRMED`). |
| Impeccable URL pública | `npx impeccable detect --json` em `/login` e `/acompanhar#token=<TOKEN>` | Retorno `[]` em ambas as URLs, código de saída **0**. |
| Impeccable CDP (tablet + desktop) | `npx impeccable detect --cdp 9222 --target <rota> --json` | **`count: 0`, `findings: []`, código de saída `0` em todas as 12 varreduras**: `visao-geral-768`, `visao-geral-1440`, `motos-list-768`, `motos-list-1440`, `moto-detalhe-1440`, `pecas-list-768`, `pecas-list-1440`, `peca-detalhe-1440`, `oficina-list-768`, `oficina-list-1440`, `oficina-nova-1440`, `oficina-detalhe-1440`. |
| Responsividade e dropdowns | Script Playwright em `320, 390, 768, 820, 1024, 1440 px` | **`results_count: 61`, `overflows: []`**, **`page_errors: []`**, dropdowns encaixam integralmente na viewport (`fitsViewport: true`), `Escape` fecha apenas o dropdown mantendo o modal aberto e modal de peças exibe SKU automático e `UN (fixa)`. Único `console_error` registrado foi o `404 (Not Found)` intencional ao testar `/acompanhar#token=token_invalido_123456789012345`. |
| Varredura de segredos em `dist/` | `rg -n "SERVICE_ROLE_KEY\|sb_secret_N7UND\|EGIM96RA" dist/` | Nenhuma ocorrência encontrada (`ZERO_SECRETS_IN_DIST`). |

---

## 4. Observações e pendências conhecidas

1. **Aviso de tamanho do bundle (`index-*.js` = 713,50 kB / 195,56 kB gzip):** o `vite build` continua emitindo o aviso padrão para chunk único acima de `500 kB`; lazy-loading por rota com `React.lazy()` pode reduzir o payload inicial em futuras iterações.
2. **Testes em aparelhos físicos:** toda a validação foi realizada em Chromium headless no Linux. Recomenda-se validar em iPad/tablet Android físicos o comportamento do `<input type="date">` nativo e da captura via câmera nativa ao abrir OS.
3. **Ambiente Supabase Cloud (painel web):** ao atualizar um projeto já existente no painel do Supabase Cloud sem Docker, é necessário aplicar a migração `202612180006_part_auto_sku_and_fixed_un.sql` no **SQL Editor** e atualizar o código da Edge Function `portal-status` em **Edge Functions**.

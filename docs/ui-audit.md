# Auditoria Técnica e Visual de Interface — TFG Imports

Este documento registra a verificação de qualidade visual, responsividade, acessibilidade básica, contraste e segurança do frontend compilado (**Impeccable** + **Playwright** + verificações de build/bundle), executada sobre o ambiente de produção (`vite preview`) conectado ao Supabase local.

---

## 1. Escopo, larguras e telas auditadas

- **Ferramentas utilizadas:** `impeccable@4.13.16` (análise estática de `src/`, inspeção por URL e inspeção via Chrome DevTools Protocol `--cdp 9222`), Playwright + Chromium headless, TypeScript (`tsc -b --noEmit`), ESLint e Vitest.
- **Larguras de viewport verificadas:** `320 px`, `390 px`, `768 px` e `1440 px`.
- **Rotas e estados inspecionados:**
  - Pública — Login (`/login`): `320, 390, 768, 1440 px` + análise direta por URL.
  - Privada — Visão geral (`/`): `320, 390, 768, 1440 px` + varredura CDP (`1440 px`) + captura em `390 px`.
  - Privada — Motos (`/motos`): `320, 390, 768, 1440 px`, varredura CDP (`1440 px`) e modal **Registrar venda** (`320, 390, 1440 px`).
  - Privada — Detalhe da moto (`/motos/:id`): `320, 390, 768, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Peças (`/pecas`): `320, 390, 768, 1440 px`, varredura CDP (`1440 px`) e modal **Registrar saída** (`320, 390, 1440 px`).
  - Privada — Detalhe da peça (`/pecas/:id`): `320, 390, 768, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Oficina (`/oficina`): `320, 390, 768, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Abrir OS (`/oficina/nova`): `320, 390, 768, 1440 px` + varredura CDP (`1440 px`).
  - Privada — Detalhe da OS (`/oficina/:id`): `320, 390, 768, 1440 px` + varredura CDP (`1440 px`).
  - Pública — Portal de acompanhamento com token válido (`/acompanhar#token=<TOKEN>`): `320, 390, 768, 1440 px` + análise direta por URL + captura em `390 px`.
  - Pública — Portal de acompanhamento com token inválido (`/acompanhar#token=token_invalido_123456789012345`): verificação em `390 px` confirmando resposta HTTP `404` controlada pela Edge Function `portal-status` e exibição da tela de erro neutra (*Link indisponível*).

---

## 2. Achados da primeira passagem e correções aplicadas

Na primeira bateria de inspeção visual + detector Impeccable sobre a preview compilada, foram identificados 6 pontos de ajuste (sem nenhum erro de runtime ou estouro horizontal):

| Categoria / Código | Local afetado | Diagnóstico inicial | Correção aplicada |
| --- | --- | --- | --- |
| `[low-contrast]` | `FormFields.tsx`, `MotosListPage.tsx`, `PecasListPage.tsx`, `OficinaListPage.tsx` | Placeholders com `text-muted/75` apresentavam contraste aproximado de `4.4:1` sobre `#1E2126`. | Alterado para `placeholder:text-muted`, atingindo contraste `>= 6.5:1` com `--surface-raised`. |
| `[hover-layout-shift]` | `src/app/AppShell.tsx` | O link de acessibilidade *Pular para o conteúdo* usava `sr-only focus:not-sr-only`, podendo deslocar o fluxo ao receber foco. | Substituído por posicionamento fixo com transição (`fixed top-3 left-3 z-50 ... -translate-y-24 focus:translate-y-0 transition-transform`). |
| `[nested-cards]` | `src/features/oficina/CreateServiceOrderPage.tsx` | O estado vazio da galeria de fotos usava caixa fechada dentro de outra superfície elevada. | Simplificado para separador superior discreto (`border-t border-outline pt-5 pb-2`). |
| `[straggler]` | `src/index.css` | Aviso preventivo sobre quebra de última linha em parágrafos. | Adicionada regra global `p { text-wrap: pretty; }`. |
| Visual mobile (`390 px`) | `src/features/pecas/PartMetricsSection.tsx` | A tabela de ranking de peças (`top_parts`) apertava quantidades decimais com unidade (ex.: `2,5 m`) em telas estreitas. | Adicionada listagem mobile dedicada (`divide-y divide-outline md:hidden`), mantendo a tabela apenas a partir de `md`. |
| Visual mobile (`390 px`) | `src/features/portal/PortalPage.tsx` | O subtítulo do cabeçalho truncava em `"Acompanhamento de m..."` em `390 px`. | Ajustado para `"Portal da oficina"`, legível integralmente sem reticências em `320 px` e `390 px`. |

---

## 3. Verificação pós-correções (comandos e resultados reais)

Todos os comandos abaixo foram executados após as 6 correções listadas na seção anterior:

| Verificação | Comando executado | Resultado observado |
| --- | --- | --- |
| Tipagem estrita | `npm run typecheck` (`tsc -b --noEmit`) | Passou (0 erros). |
| Lint estrito | `npm run lint` (`eslint .`) | Passou (0 erros, 0 avisos). |
| Testes unitários | `npm run test:unit` (`vitest run src/`) | Passou (**14/14** testes em 2 arquivos: `format.test.ts` e `usePortalPolling.test.ts`). |
| Testes de integração | `npm run test:integration` (`vitest run tests/integration/`) | Passou (**5/5** testes em `tests/integration/supabase.integration.test.ts` contra Supabase local em 6,50s). |
| Build de produção | `npm run build` (`tsc -b && vite build`) | Passou em 1,30s (`dist/index.html` 0,65 kB; CSS `49.31 kB` / `8.87 kB` gzip; JS `702.44 kB` / `192.44 kB` gzip). |
| Impeccable estático (`src/`) | `npx impeccable detect src/` | 50 arquivos verificados, código de saída `0`. |
| Impeccable URL pública | `npx impeccable detect --json http://127.0.0.1:4173/login` e `/acompanhar#token=<TOKEN>` | Retorno `[]` em ambas as URLs, código de saída `0`. |
| Impeccable CDP autenticado | `npx impeccable detect --cdp 9222 --target <rota> --json` | `count: 0`, `findings: []`, código de saída `0` nas **8 telas** (`visao-geral-1440`, `motos-list-1440`, `moto-detalhe-1440`, `pecas-list-1440`, `peca-detalhe-1440`, `oficina-list-1440`, `oficina-nova-1440`, `oficina-detalhe-1440`). |
| Responsividade e runtime | Script Playwright em `320, 390, 768, 1440 px` + captura extra `/` em `390 px` | `results_count: 47`, `overflows: []` (`scrollWidth === innerWidth` em todas as verificações), `page_errors: []`. Único `console_error` registrado corresponde ao `404 (Not Found)` intencional ao testar `/acompanhar#token=token_invalido_123456789012345`. |
| Varredura de segredos em `dist/` | `rg -n "SERVICE_ROLE_KEY\|sb_secret_N7UND\|EGIM96RA" dist/` | Nenhuma ocorrência encontrada (`ZERO_SECRETS_IN_DIST`). |

### Conferência visual das capturas pós-correção

- **`login-390.png`:** logotipo oficial (`public/brand/tfg-logo.jpg`) em moldura escura sobre grafite `#0D0E10`, botão dourado com alto contraste e nota explícita de que não há cadastro público.
- **`dashboard-390.png` (`390 px`):** seção **Peças com mais saídas no período** renderizando cartões empilhados por item (`Controlador 60V · 6 un`, `Cabo silicone · 2,5 m`, etc.) sem compressão de colunas.
- **`portal-390.png` (`390 px`) e `portal-invalido-390.png` (`390 px`):** cabeçalho com subtítulo completo `"Portal da oficina"` sem truncamento, linha de etapas (`1. Novo`, `2. Em atendimento`, `3. Finalizado`) destacada com clareza e tela neutra para tokens inválidos.
- **`oficina-1440.png` e `os-detalhe-1440.png` (`1440 px`):** grade desktop e cartões de detalhe da OS bem espaçados, com blocos claros entre informações de entrada, fotos privadas, peças vinculadas, link privado e auditoria.

---

## 4. Avaliação crítica de UX, limitações e melhorias futuras

- **Pontuação prática pós-auditoria (checklist técnico-visual):**
  - Contraste e legibilidade WCAG AA sobre tema escuro grafite + dourado: **atendido** (0 achados no detector Impeccable nas 8 rotas internas e 2 públicas).
  - Responsividade sem rolagem horizontal (`320 px` a `1440 px`): **atendido** (0 overflows em 47 verificações).
  - Higiene de dados públicos no portal: **atendido** (confirmado visualmente e por teste de integração da Edge Function `portal-status`).
- **Pendências / limitações conhecidas documentadas com honestidade:**
  1. **Aviso de tamanho do bundle (`index-*.js` = 702,44 kB / 192,44 kB gzip):** o `vite build` emite aviso padrão por chunk único acima de `500 kB`. Não impactou funcionalidade, mas **code-splitting por rota (`React.lazy`)** é recomendável como otimização futura (especialmente para deixar o portal público `/acompanhar` ainda mais leve).
  2. **Modal "Finalizar ordem de serviço" na segunda execução automatizada:** após a execução da suíte de integração, a primeira OS listada em `/oficina` (`OS-2026-1003`) já estava no status `Finalizado`, de forma que o botão *Finalizar ordem de serviço* não estava presente nesse registro específico durante a segunda passagem do script (o fluxo transacional de finalização e montagem de link `wa.me` continuou coberto pelos testes automatizados de integração e unitários).
  3. **Testes em dispositivos físicos e câmera móvel:** toda a validação foi realizada em Chromium headless no Linux. O comportamento de `<input type="date">` (que segue o locale do sistema operacional do navegador) e a captura de fotos via câmera nativa em Android/iOS devem ser validados em aparelhos físicos em homologação.
  4. **Storage privado em registros sem arquivo físico:** quando uma OS possui referência de foto cujo objeto não está acessível no bucket ou expirou (caso de metadado criado em teste automatizado sem upload de arquivo binário correspondente), o painel exibe o fallback `"URL expirada"` sem quebra visual.

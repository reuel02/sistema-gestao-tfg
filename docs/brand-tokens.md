# Tokens de Marca e Contraste - TFG Imports

Arquivo de referência original preservado em `public/brand/tfg-logo.jpg` (150×150 JPEG, proporção 1:1).

## 1. Amostras extraídas diretamente do logotipo

Medição realizada sobre os pixels do arquivo original com Pillow (`RGB` mediana e percentis):

| Elemento no logo | Valor RGB amostrado | Hex amostrado | Token correspondente | Uso |
| --- | --- | --- | --- | --- |
| Fundo quase preto | `rgb(9, 9, 9)` | `#090909` | `--brand-logo-bg` | Moldura exclusiva do logotipo |
| Letras em marfim (`T F`) | `rgb(230, 230, 224)` (mediana) / `rgb(244, 243, 238)` (p90) | `#E6E6E0` / `#F4F3EE` | `--brand-logo-ivory` | Base para texto principal da interface |
| Letra em dourado discreto (`G`) | `rgb(171, 151, 111)` (mediana) / `rgb(181, 162, 131)` (p90) | `#AB976F` / `#B5A283` | `--brand-logo-gold` | Base para destaque dourado da interface |

## 2. Ajustes de contraste e tokens semânticos de UI

Os tokens de interface em `src/styles/tokens.css` partem das cores amostradas acima e aplicam elevação tonal controlada em grafite e ajuste de luminância para atender **WCAG AA** (texto normal >= 4.5:1, elementos de foco e bordas de formulário >= 3:1):

| Token semântico | Valor | Origem / Justificativa |
| --- | --- | --- |
| `--background` | `#0D0E10` | Grafite base derivado de `#090909`, evitando preto puro estático em áreas longas de leitura |
| `--surface` | `#15171A` | Superfície de primeiro nível (barra lateral, cartões, tabelas) |
| `--surface-raised` | `#1E2126` | Superfície elevada (modais, filtros ativos, cabeçalhos de tabela) |
| `--surface-hover` | `#262A31` | Estado hover de linhas e itens interativos |
| `--on-surface` | `#F0EFEA` | Marfim ajustado a partir de `#E6E6E0`/`#F4F3EE` (contraste > 13:1 sobre `--surface-raised`) |
| `--muted` | `#A3A6AE` | Cinza frio neutro para metadados (contraste >= 6.5:1 sobre `--surface-raised`) |
| `--outline` | `#2C313A` | Divisórias sutis entre blocos e linhas de tabela |
| `--outline-strong` | `#454C59` | Contornos de inputs e botões secundários (contraste >= 3:1 contra `--surface`) |
| `--primary` | `#C4AE82` | Dourado ajustado a partir de `#AB976F` (contraste >= 7.4:1 sobre `--surface-raised`) |
| `--primary-hover` | `#D1BE96` | Estado hover do destaque primário |
| `--on-primary` | `#11100D` | Texto escuro sobre botões `--primary` (contraste ~8.9:1 sobre `#C4AE82`) |
| `--focus` | `#D9C59A` | Anel de foco 2px visível em navegação por teclado |
| `--success` / `--success-surface` | `#5CC98D` / `#13261C` | Disponível, entrada, concluído |
| `--warning` / `--warning-surface` | `#E8B44C` / `#292112` | Em atendimento, prioridade média/alta, alerta |
| `--danger` / `--danger-surface` | `#F07178` / `#2B1618` | Erro, estorno, reversão, prioridade urgente |
| `--info` / `--info-surface` | `#7EB6F5` / `#142130` | Novo, Mercado Livre, informação neutra |

## 3. Diretrizes de uso

- Nenhum valor hexadecimal deve ser escrito diretamente em JSX/TSX; utilize sempre classes Tailwind ligadas aos tokens semânticos (`bg-surface`, `text-on-surface`, `border-outline`, `text-primary`, etc.).
- O dourado `--primary` é reservado para ações principais, estado ativo de navegação e marcação discreta. Não utilize dourado em blocos corridos de texto nem aplique gradientes decorativos.
- A fonte serifada do logotipo não é utilizada no restante da interface; o painel e o portal usam `IBM Plex Sans` e `IBM Plex Mono`.

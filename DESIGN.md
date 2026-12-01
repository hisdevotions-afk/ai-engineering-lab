---
name: AI Engineering Lab
description: Aprenda AI Engineering em PT-BR com um agente pedagógico e laboratórios que rodam no navegador.
colors:
  bg: '#fafafa'
  surface: '#ffffff'
  surface-2: '#f1f1f4'
  surface-3: '#e8e8ed'
  border: '#e3e3e8'
  border-strong: '#cdcdd6'
  fg: '#111113'
  fg-muted: '#5f5f6e'
  accent: '#5b47e0'
  accent-hover: '#4c39cc'
  accent-fg: '#ffffff'
  accent-soft: '#efecff'
  accent-text: '#5b47e0'
  ok: '#137333'
  ok-bg: '#e8f6ec'
  warn: '#a16207'
  warn-bg: '#fdf5de'
  danger: '#c02626'
  danger-bg: '#fdecec'
  bg-dark: '#0e0e11'
  surface-dark: '#16161a'
  surface-2-dark: '#1e1e24'
  surface-3-dark: '#27272f'
  border-dark: '#26262d'
  border-strong-dark: '#36363f'
  fg-dark: '#ececf1'
  fg-muted-dark: '#9e9eab'
  accent-dark: '#6e5bf0'
  accent-hover-dark: '#7f6ef5'
  accent-soft-dark: '#221d44'
  accent-text-dark: '#a99cff'
  ok-dark: '#4ade80'
  ok-bg-dark: '#10261a'
  warn-dark: '#facc15'
  warn-bg-dark: '#2a2410'
  danger-dark: '#f87171'
  danger-bg-dark: '#2c1414'
  viz-1: '#0072b2'
  viz-2: '#e69f00'
  viz-3: '#009e73'
  viz-4: '#cc79a7'
  viz-5: '#d55e00'
  viz-6: '#56b4e9'
typography:
  display:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '32px'
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: '-0.025em'
    fontFeature: "'cv11', 'ss01'"
  headline:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '24px'
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: '-0.025em'
  title:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: '-0.015em'
  body:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '16px'
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "'cv11', 'ss01'"
  ui:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '15px'
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '14px'
    fontWeight: 500
    lineHeight: 1.43
  caption:
    fontFamily: 'Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif'
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.33
  mono:
    fontFamily: 'JetBrains Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace'
    fontSize: '12px'
    fontWeight: 400
    fontFeature: "'tnum'"
rounded:
  xs: '4px'
  sm: '8px'
  md: '10px'
  lg: '14px'
  xl: '20px'
  full: '9999px'
spacing:
  '1': '4px'
  '1.5': '6px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '20px'
  '6': '24px'
  '10': '40px'
components:
  button-primary:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.accent-fg}'
    typography: '{typography.ui}'
    rounded: '{rounded.md}'
    padding: '8px 16px'
    height: '40px'
  button-primary-hover:
    backgroundColor: '{colors.accent-hover}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.fg}'
    typography: '{typography.ui}'
    rounded: '{rounded.md}'
    padding: '8px 16px'
    height: '40px'
  button-secondary-hover:
    backgroundColor: '{colors.surface-2}'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.fg}'
    rounded: '{rounded.md}'
    padding: '0 16px'
    height: '40px'
  button-ghost-hover:
    backgroundColor: '{colors.surface-2}'
  composer:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.fg}'
    rounded: '{rounded.xl}'
    padding: '12px'
    width: '720px'
  composer-send:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.accent-fg}'
    rounded: '{rounded.full}'
    size: '36px'
  composer-send-disabled:
    backgroundColor: '{colors.surface-3}'
    textColor: '{colors.fg-muted}'
  chip:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.fg-muted}'
    typography: '{typography.label}'
    rounded: '{rounded.full}'
    padding: '6px 12px'
  chip-hover:
    backgroundColor: '{colors.surface-2}'
    textColor: '{colors.fg}'
  nav-item:
    backgroundColor: 'transparent'
    textColor: '{colors.fg-muted}'
    typography: '{typography.ui}'
    rounded: '{rounded.md}'
    padding: '8px 12px'
  nav-item-active:
    backgroundColor: '{colors.surface-3}'
    textColor: '{colors.fg}'
  segmented-track:
    backgroundColor: '{colors.surface-2}'
    rounded: '{rounded.md}'
    padding: '4px'
  segmented-selected:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.fg}'
    typography: '{typography.label}'
  option-row:
    backgroundColor: 'transparent'
    textColor: '{colors.fg}'
    padding: '12px 16px'
  option-row-checked:
    backgroundColor: '{colors.accent-soft}'
  field:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.fg}'
    rounded: '{rounded.md}'
    padding: '8px 12px'
  badge-ok:
    backgroundColor: '{colors.ok-bg}'
    textColor: '{colors.ok}'
    rounded: '{rounded.full}'
    padding: '2px 8px'
  callout-neutral:
    backgroundColor: '{colors.surface-2}'
    textColor: '{colors.fg}'
    rounded: '{rounded.md}'
    padding: '14px'
---

# Design System: AI Engineering Lab

## Overview

**Creative North Star: "O Composer Calmo"**

O AI Engineering Lab é o padrão da categoria de apps de IA executado com capricho, na régua de Claude.ai e ChatGPT: uma barra lateral de 264px, um composer no centro óptico e telas internas que leem como uma conversa calma, não como um painel de cartões. A convenção é escolhida de propósito e levada a sério, sem ironia e sem enfeite. O que diferencia é o acabamento: neutros quase pretos e quase brancos, superfícies que sobem um tom por vez, bordas de 1px, um único violeta que só aparece onde o aluno age ou escolhe.

A densidade é de ferramenta de estudo: texto de corpo em 16px com entrelinha 1.6, interface em 15px, rótulos em 14px. Telas de aprendizado (Medir, Plano, Lição, Prática, Meu grafo) se organizam em seções separadas por um fio no topo, com listas divididas por linhas. Cartões com borda e sombra ficam para o que é objeto ou instrumento: o composer, o painel de controles dos labs, o menu móvel.

Claro e escuro têm a mesma qualidade e os mesmos papéis; nada é pensado para um tema e "convertido" para o outro. Tudo funciona offline: Inter Variable e JetBrains Mono Variable são self-hosted, os ícones são Lucide em SVG.

**Key Characteristics:**

- Barra lateral + composer central como forma da casa.
- Superfícies em degraus de um tom (bg → surface → surface-2 → surface-3), bordas de 1px.
- Um acento violeta, raro, reservado a ação primária, seleção, objetivo atual e foco.
- Seções com fio superior e listas divididas nas telas internas, não grades de cartões.
- Inter para tudo que é interface; JetBrains Mono só para dados e código.
- Ícones Lucide com traço 1.75.

## Colors

Neutros frios de baixíssima saturação com um violeta azulado como única voz de cor; verde, âmbar e vermelho só como semântica de estado.

### Primary

- **Violeta de Ação** (accent; escuro: accent-dark): botão primário, envio do composer, nó do objetivo atual no mapa de conceitos, aba ativa, contorno de foco, cursor de texto, `accent-color` de controles nativos. Hover escurece no claro e clareia no escuro (accent-hover).
- **Violeta Suave** (accent-soft): fundo da alternativa marcada numa lista de opções. É seleção, não decoração.
- **Violeta de Texto** (accent-text): links e rótulos ativos. No escuro vira um lilás claro (accent-text-dark) para manter AA sobre o fundo quase preto.

### Neutral

- **Papel** (bg / bg-dark): fundo da página e do `html`.
- **Folha** (surface / surface-dark): composer, campos, botão secundário, chips, item selecionado de segmented.
- **Degrau** (surface-2): hover de linhas e itens de navegação, trilhos de segmented, callout neutro, fundo da barra lateral (a 60%).
- **Degrau Fundo** (surface-3): item de navegação ativo, envio desabilitado.
- **Fio** (border) e **Fio Firme** (border-strong): divisórias de 1px, bordas de campos e cartões; o firme aparece no hover e no foco interno do composer, e nas arestas do mapa de conceitos.
- **Tinta** (fg) e **Tinta Calma** (fg-muted): texto principal e secundário; a Tinta Calma também é a cor de ícones em repouso.

### Semântica

- **Certo** (ok / ok-bg), **Atenção** (warn / warn-bg), **Erro** (danger / danger-bg): selos, feedback de resposta, callouts de dica e atenção, nó dominado no mapa. Sempre acompanhados de ícone e texto.
- **Paleta de dados** (viz-1 a viz-6): Okabe-Ito adaptada, segura para daltonismo, usada só nos gráficos dos labs.

### Named Rules

**The One Violet Rule.** O violeta marca só ação primária, seleção, objetivo atual e foco. Marca, ícones de seção, callouts e títulos ficam neutros.

**The One Step Rule.** Profundidade é um tom de superfície por vez. Um elemento nunca pula de bg para surface-3 sem razão de estado.

**The Never Color Alone Rule.** Estado sempre vem com ícone e rótulo em texto; a cor nunca é o único sinal.

## Typography

**Display Font:** Inter Variable (com system-ui, -apple-system, Segoe UI)
**Body Font:** Inter Variable
**Label/Mono Font:** JetBrains Mono Variable (com ui-monospace, SFMono-Regular, Menlo), só para dados e código

**Character:** Uma sans neutra e precisa com as alternativas `cv11` e `ss01` ligadas, títulos levemente apertados e balanceados; a mono entra como instrumento, nunca como estilo.

### Hierarchy

- **Display** (600, 32px; 28px no mobile, 1.25): a pergunta do Início, centralizada acima do composer. Uma por tela, só no Início.
- **Headline** (600, 24px): título da página nas telas internas e nos labs.
- **Title** (600, 18–20px): títulos de seção e de cartão; enunciado de questão em 18px/500.
- **Body** (400, 16px, 1.6): lição, explicações, campo do composer. Parágrafos de apoio limitados a 52–60ch.
- **UI** (500, 15px): botões e itens de navegação.
- **Label** (500, 14px): legendas de campos, chips, segmented, selos de grupo da barra lateral.
- **Caption** (400, 12px): dicas de campo, "Modelo: …", notas de avaliação aproximada.
- **Mono** (12px, tabular): rótulos de nós no mapa de conceitos, dados e código dos labs.

### Named Rules

**The Sans For Interface Rule.** Inter carrega toda a interface. JetBrains Mono aparece só onde há dado, código ou identificador.

**The Tight Heading Rule.** Títulos h1–h3 usam `text-wrap: balance` e tracking negativo (-0.015em a -0.025em); corpo fica no espaçamento natural.

## Layout

Shell em duas colunas no desktop: barra lateral fixa de 264px (sticky, altura da tela, borda direita de 1px, surface-2 a 60%) e área principal com padding de 40px. O conteúdo principal tem largura máxima de 896px; o composer do Início, 720px; o mapa de conceitos, 576px; textos de apoio, 52–60ch.

Abaixo de 768px (md) a barra lateral vira gaveta: um cabeçalho sticky com botão de menu de 40px e fundo bg a 90% com blur, gaveta de 288px sobre um véu preto a 40%, que fecha com Esc. Padding principal no mobile: 16px lateral, 24px vertical. Chips de sugestão viram uma linha com rolagem horizontal no mobile e quebram centralizados no desktop.

O ritmo segue a escala de 4px: 4/8 dentro de controles, 12/16 entre elementos irmãos, 24 entre seções (fio superior + 24px de respiro), 40 de margem do conteúdo no desktop. O Início centraliza verticalmente o bloco mapa + saudação + composer.

## Elevation & Depth

Híbrido, predominantemente tonal. A profundidade vem dos degraus de superfície e dos fios de 1px; sombra existe em só dois níveis, sempre suave e sem deslocamento duro. No escuro as sombras ficam mais densas e curtas, porque o contraste tonal faz a maior parte do trabalho.

### Shadow Vocabulary

- **Repouso** (`shadow-card`, claro: `0 1px 2px rgb(16 16 24 / 0.04), 0 2px 8px rgb(16 16 24 / 0.04)`; escuro: `0 1px 2px rgb(0 0 0 / 0.3)`): botão primário, Novo objetivo, item selecionado de segmented, cartões de instrumento dos labs.
- **Flutuante** (`shadow-pop`, claro: `0 2px 6px rgb(16 16 24 / 0.06), 0 12px 32px rgb(16 16 24 / 0.08)`; escuro: `0 2px 6px rgb(0 0 0 / 0.3), 0 16px 40px rgb(0 0 0 / 0.45)`): o composer e a gaveta móvel. Só o que flutua sobre a página.

### Named Rules

**The Two Heights Rule.** Há repouso e flutuante, nada além. Seções de telas internas não têm sombra; são separadas por fio.

## Shapes

Curvas suaves e consistentes: 10px em botões, campos, itens de navegação e callouts; 14px em listas de opções, cartões de instrumento e no ícone da marca; 20px no composer; pílula completa em chips, selos, envio e no seletor Ensinar/Praticar; 4px em código inline e itens internos de segmented. O contorno de foco é de 2px no violeta, deslocado 2px, com raio de 6px. Bordas são sempre de 1px; listas divididas usam linhas de 1px entre itens, com a borda externa recortando o conteúdo (`overflow: hidden`).

## Components

### Buttons

Contidos e firmes, com 40px de altura mínima.

- **Shape:** curva suave (10px).
- **Primary:** fundo Violeta de Ação, texto branco, 15px/500, padding 8px 16px, sombra de repouso. Um primário por grupo de ações.
- **Hover / Focus:** troca de cor em 150ms; foco pelo contorno violeta global de 2px.
- **Secondary:** fundo surface, borda de 1px, texto fg; hover sobe para surface-2 e borda firme. É a ação alternativa ("Não sei", voltar).
- **Ghost:** transparente, hover em surface-2; para ações terciárias em barras.
- **Danger:** fundo danger-bg, texto danger; só para ações destrutivas.
- **Disabled:** 50% de opacidade e cursor bloqueado.

### Chips

- **Style:** pílula, fundo surface, borda de 1px, texto fg-muted em 14px, padding 6px 12px.
- **State:** hover sobe para surface-2 com texto fg e borda firme; o chip do objetivo atual ganha borda violeta a 60%; um conceito dominado leva um check verde com rótulo para leitor de tela. Sugestões de desambiguação usam borda violeta a 40%.

### Cards / Containers

- **Seção (telas de aprendizado):** sem fundo nem borda própria; fio de 1px no topo e 24px de respiro. É o contêiner padrão do conteúdo interno.
- **Cartão de instrumento (labs):** 14px, surface, borda de 1px, sombra de repouso, padding 20px, título em 18px/600. Reservado a painéis de controles e resultados dos labs.
- **Callout:** 10px, padding 14–16px, ícone Lucide 16–18px com rótulo em texto. O neutro (info/conceito) é surface-2 com borda; dica usa ok-bg, atenção usa warn-bg.

### Inputs / Fields

- **Style:** surface, borda de 1px, 10px, padding 8px 12px, texto 16px, placeholder em fg-muted, rótulo visível acima em 14px/500, dica abaixo em 12px.
- **Focus:** contorno violeta global de 2px; cursor de texto violeta.
- **Composer:** cartão de 20px, surface, padding 12px, sombra flutuante; no foco a borda passa para firme e o contorno violeta envolve o contêiner inteiro, não o textarea. Embaixo: seletor Ensinar/Praticar (pílula surface-2 com item ativo em surface + sombra), atalho de modelo em pílula ghost e envio circular de 36px em violeta, que vira surface-3 quando vazio. Enter envia, Shift+Enter quebra linha.

### Navigation

- **Barra lateral:** marca neutra (quadrado de 28px em fg com "AI" em bg, 14px de raio), botão Novo objetivo (surface, borda, sombra de repouso), links com ícone de 18px e texto 15px. Repouso em fg-muted; hover em surface-2 com fg; ativo em surface-3, fg e 500. Grupo "Em andamento" com rótulo de 12px e o objetivo atual. Rodapé separado por fio: Configurações com o modelo em legenda e o alternador de tema, que nomeia o destino ("Usar tema escuro").
- **Mobile:** cabeçalho com menu e nome; gaveta de 288px com sombra flutuante e botão de fechar com foco automático.
- **Abas:** sublinhado de 2px em violeta e texto accent-text na ativa; demais em fg-muted.

### Lista de opções (signature)

Alternativas de questão em uma única lista dividida: borda de 1px, 14px de raio, linhas de 1px entre itens, cada linha com padding 12px 16px e rádio nativo violeta. Hover em surface-2; a marcada fica em Violeta Suave. O mesmo padrão de lista dividida serve à lista de labs (linhas com ícone em quadrado neutro de 40px, título, descrição e seta que desliza 2px no hover).

### Escala de confiança (signature)

Segmented de cinco colunas iguais (1 a 5 com rótulo) sobre trilho surface-2 de 14px e padding 4px; a escolhida sobe para surface com sombra de repouso e texto 500. Sem violeta: confiança é autoavaliação, não ação.

### Mapa de conceitos (signature)

Grafo SVG discreto acima da saudação: arestas de 1px em border-strong com setas em fg-muted, nós de 5px. Não visitado: vazio com contorno fg-muted; dominado: verde ok; objetivo atual: violeta com anel de 11px. O nome do nó aparece em mono 12px só no hover ou foco.

## Do's and Don'ts

### Do:

- **Do** reservar o Violeta de Ação para ação primária, seleção, objetivo atual e foco (The One Violet Rule).
- **Do** organizar telas internas em seções com fio superior de 1px e listas divididas.
- **Do** subir um degrau de superfície por estado: repouso, hover em surface-2, ativo em surface-3.
- **Do** acompanhar toda cor de estado com ícone Lucide e rótulo em texto.
- **Do** usar ícones Lucide com traço 1.75 em 16–18px.
- **Do** desenhar cada tela nos dois temas e conferir contraste AA em ambos.
- **Do** manter fontes, ícones e imagens locais; nada de CDN.
- **Do** levar o contorno de foco ao contêiner quando o campo vive dentro de um cartão (composer).

### Don't:

- **Don't** montar telas internas como grade de cartões com borda e sombra; cartão é para instrumento e objeto flutuante.
- **Don't** colocar rótulos-sobretítulo (eyebrows/kickers) acima de títulos.
- **Don't** pintar marca, ícones de seção ou callouts informativos de violeta.
- **Don't** usar sombra fora dos dois níveis (repouso e flutuante), nem sombra com deslocamento duro.
- **Don't** usar JetBrains Mono como voz de título ou de interface.
- **Don't** usar a cor como único sinal de estado.

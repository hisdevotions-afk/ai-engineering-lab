---
version: 1
slug: 'src-app-layout-tsx'
primary_target: 'src/app/Layout.tsx'
related_targets: ['src/features/learn/HomePage.tsx']
---

# App shell e telas de aprendizado

Escopo: shell do app (barra lateral, tema), Início, telas do agente (Medir, Plano, Lição, Prática, Meu grafo), Labs e Configurações. Modo: operate.

Público e tarefa: dev migrando para AI Engineering; escreve o que quer aprender, faz diagnóstico, segue lição e prática em sessões curtas.

Restrições: offline (fontes self-hosted), claro e escuro, WCAG AA, PT-BR, rotas e comportamento atuais preservados.

## Direction contract

THESIS: o padrão de app de IA (Claude.ai/ChatGPT) executado com capricho: barra lateral, composer central, conversa calma. Recusa o painel de cartões genérico como estrutura de toda tela.

OWN-WORLD: fundo quase preto neutro (#0E0E11) ou quase branco (#FAFAFA), superfícies em degraus de 1 tom, bordas de 1px, um acento violeta (#5B47E0 claro / #6E5BF0 escuro, texto #A99CFF no escuro) só para ação primária, seleção, objetivo atual e foco; Inter Variable para UI, JetBrains Mono só para dados e código; ícones Lucide em traço 1.75.

STORY: o aluno entende em um olhar onde pedir, o que já domina e o próximo passo; confia que nada custa nada; age escrevendo o objetivo.

FIRST VIEWPORT: barra lateral de 264px à esquerda (marca neutra, Novo objetivo, Início, Aprender, Meu grafo, Labs, Em andamento; rodapé com Configurações + modelo e alternador de tema). Área principal com o mapa de conceitos discreto, saudação em 32px centralizada, composer de 720px no centro óptico com Ensinar/Praticar e envio, chips de sugestão abaixo.

FORM: canon (padrão da categoria), escolhido pelo usuário; roll key 83a98d2b; seed: none (unavailable).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

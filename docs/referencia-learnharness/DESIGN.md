# DESIGN.md — Referência: LearnHarness → AI Engineering Lab

> **Escopo.** Este documento registra o que a análise do front-end e do design do [LearnHarness](https://learnharness.ai) (v0.8.0, AGPL-3.0, Next.js 16 + Electron) ensina ao AI Engineering Lab (AEL), e propõe uma nova direção de interface.
> **Não substitui** o `DESIGN.md` da raiz (o sistema vigente, "O Composer Calmo"). Aqui está a *proposta* e a evidência; o que for aprovado entra na raiz por PR separado.
> **Artefato:** [`mockup/index.html`](./mockup/index.html) — protótipo navegável, um arquivo só, sem rede, que abre direto no navegador (`?tema=escuro&tela=grafo` escolhe tema e tela).
> **Licença.** Nada do código ou das imagens do LearnHarness foi copiado. Reaproveitamos *ideias de interação e princípios visuais* (não protegidos); os tokens, o texto e o mockup são originais do AEL.

## 1. Método

Rodei o LearnHarness localmente como usuário (servidor de desenvolvimento): página inicial, grafo, configurações, provedores e aparência/temas. Sem um modelo local (Ollama) disponível, **não executei uma sessão de ensino ao vivo**; essa parte vem da documentação oficial (`docs/`), das capturas oficiais e dos comentários de cabeçalho dos componentes. O que está marcado *(fonte)* vem do código/documentação, o que está marcado *(visto)* foi observado rodando.

## 2. O que o LearnHarness faz

**Ideia central.** Um tutor que não dá nota. O ciclo é *Sondar → Planejar → Ensinar (prever → explicar → verificar) → Praticar*, e o que o aluno constrói fica num **grafo persistente de proposições e cadeias de raciocínio**, sem escore de domínio.

### 2.1 Estrutura da tela *(visto + fonte)*

| Região | Comportamento |
|---|---|
| Barra lateral | Lista de sessões com **linha de status** ("aguardando sua resposta", "concluída"), busca, filtros; recolhe com `Mod+B` |
| Início | O **grafo em tela cheia** é o fundo; o compositor flutua por cima, no rodapé. A primeira coisa que o usuário vê é o *seu conhecimento*, não um menu |
| Sessão | Transcrição como **documento**, não como chat: prosa do agente sem balão; falas do usuário em faixas na cor de cartão; o raciocínio do usuário em itálico a 50% |
| Dock de pergunta | O compositor **vira** a pergunta: alternativas, "Não sei", trilho de confiança em %, campo "Seu raciocínio", `Enter` envia |
| Plano | Grafo do plano (DAG) como **nota de margem**, ao lado do texto, sem roubar a leitura |
| Fases | Chip de fase no topo + divisores pontilhados na transcrição |
| Rodapé | Barra de estatísticas (contexto, custo) e faixa de agentes em segundo plano |
| Configurações | Modal; provedores, aparência, 11 temas + importação/exportação JSON |
| Teclado | `Mod+K/B/G/N`, `?` abre a folha de atalhos *(fonte: docs/keyboard.md)* |

### 2.2 Linguagem visual *(visto + fonte: globals.css, docs/themes.md)*

- **Escuro primeiro, monocromático.** Fundo `#141414`, superfície `#1c1c1c`, borda `#434343`, texto `#e6e6e6`, suave `#8d8d8d`. Cor só para semântica: vermelho/verde/âmbar.
- **Tipografia em três vozes:** título em serifa negrito (CMU), prosa em Source Sans 3, interface em JetBrains Mono a 12,5px. Escala curta, 11–32px.
- **Raios** 4/8/12/16. **Movimento** mínimo: cartões entram em ~120ms; spinner em braille.
- **Temas como dado:** 11 predefinições, cada cor sobrescrevível, importação/exportação em JSON.

### 2.3 O que é bom (e vale levar)

1. **Documento, não chat.** Lição lida como texto; resposta do aluno como parte do texto.
2. **A pergunta substitui o compositor.** Um único ponto de entrada, que muda de papel.
3. **Prever antes de ouvir, com confiança declarada.** A calibração (o que acho que sei × o que sei) é o produto.
4. **Raciocínio é cidadão de primeira classe**, não só a resposta.
5. **Grafo como casa**, sem notas; mostra construção, não pontuação.
6. **Plano como marginália**; fases discretas; status de sessão em uma linha.
7. **Teclado primeiro** e **temas como dado**.

### 2.4 O que não levar

| Do LearnHarness | Problema para o AEL | Decisão |
|---|---|---|
| Tudo em mono 12,5px | Contraste/legibilidade; PT-BR com acentos longos fica cansativo; mono vira fantasia (proibido pela nossa regra "mono como fantasia") | Mono só para código, números e `kbd` |
| Cinza `#8d8d8d` sobre `#141414` para texto de apoio | Passa ~5:1, mas texto de 11–12px nesse tom é frágil | Mínimo 12px e `--muted` calibrado ≥ 4,5:1 nos 4 temas |
| Grafo em Canvas 2D | Não é acessível a leitor de tela | SVG com nós focáveis (`role=button`, `aria-label`) e cartão `aria-live` |
| Cor como único sinal (nós, estado) | Quebra nossa regra "Nunca só cor" | Forma + texto + cor (conceito ● / afirmação • / não visto ◌) |
| Dependência de LLM (Ollama/nuvem) | O AEL roda 100% no navegador, sem backend | Avaliação por **rubrica local**; LLM opcional |
| Inglês, desktop (Electron) | Produto em PT-BR, web | PT-BR, responsivo, sem instalação |

## 3. Direção proposta para o AEL — "Laboratório-Documento"

Manter a alma do AEL (calmo, preciso, um violeta) e adotar a **arquitetura de interação** do LearnHarness.

### 3.1 Princípios

1. **A lição é um documento** com um laboratório *dentro* dele, não ao lado.
2. **Um ponto de entrada.** A pergunta, o raciocínio e a confiança vivem no mesmo dock.
3. **O grafo é o mapa do aluno**, não um ranking.
4. **Um violeta só** (ação primária, seleção, objetivo atual, foco). Verde/âmbar/vermelho só para estado, sempre com ícone e texto.
5. **Teclado e leitor de tela em condição de igualdade com o mouse.**
6. **Movimento 150–250ms**, sem animar layout; respeita `prefers-reduced-motion`.

### 3.2 Mapa das telas

```
┌ Barra lateral ──┬ Topo: título (serifa) · fase · plano · tema ─────────┐
│ Aprender        │                                                       │
│ Praticar        │  Documento da lição        │ Plano (marginália)       │
│ Laboratórios    │   • prosa                  │  ○ Tokens ✓             │
│ Meu grafo       │   • conceito (callout)     │  ○ Embeddings ✓         │
│ ─ Lições ─      │   • seu raciocínio antigo  │  ● Busca vetorial       │
│  ● Busca vet.   │   • [laboratório embutido] │  ○ Chunking             │
│  ✓ Embeddings   ├────────────────────────────┴──────────────────────────┤
│ ─ Config ─      │  DOCK: pergunta · alternativas · confiança · raciocínio│
└─────────────────┴───────────────────────────────────────────────────────┘
```

| Tela | Modo (Impeccable) | Nota |
|---|---|---|
| Aprender (lição) | Read + Operate | prosa ≤ 68ch; dock embaixo |
| Praticar | Operate | problema sem rótulo de conceito; "pedir dica" mínima |
| Laboratórios | Operate | controles à esquerda, visualização à direita, **resultado em texto** abaixo |
| Meu grafo | Experience | grafo ocupa a tela; compositor flutua |
| Aparência | Operate | 4 temas + JSON |

### 3.3 Mapeamento: o que já temos → o que muda

| Hoje no AEL | Proposta |
|---|---|
| Navegação em abas no topo | Barra lateral com lições e status em uma linha; recolhível (`Ctrl+B`) |
| `Question` + `Feedback` como cartões na página | Dock de pergunta fixo ao fim do documento; feedback entra no texto e recebe foco |
| `GraphPage` em camadas | Grafo como home; nós focáveis; cartão de detalhe `aria-live` |
| `LabShell` | Laboratório embutido no documento; resultado também em texto |
| Tema claro/escuro | 4 temas por tokens + JSON; troca com um clique |
| Sem atalhos | `Ctrl+B/G/L/N`, `?` |
| Confiança (já existe como campo) | Trilho com 5 marcas (0–100 em passos de 25) |

## 4. Sistema visual proposto

### 4.1 Cor (por tema; valores exatos em `mockup/index.html`)

| Token | Claro | Escuro | Papel | Grafite |
|---|---|---|---|---|
| `--bg` | `#fafafa` | `#0e0e11` | `#f7f3ea` | `#141414` |
| `--surface` | `#ffffff` | `#16161a` | `#fcfaf5` | `#1c1c1c` |
| `--line` | `#e3e3e8` | `#26262d` | `#ddd4bf` | `#434343` |
| `--fg` | `#111113` | `#ececf1` | `#2a251c` | `#f0f0f0` |
| `--muted` | `#5f5f6e` | `#9e9eab` | `#6a604c` | `#a8a8a8` |
| `--accent` | `#5b47e0` | `#7d6cf2` | `#a0430a` | `#e6e6e6` |

- **Violeta só em:** botão primário, opção selecionada, objetivo atual do plano, foco, estrela da consulta. Papel usa terracota e Grafite usa o próprio texto (herança direta do LearnHarness: monocromático).
- **Estado:** `--ok`, `--warn`, `--danger` com fundo suave; **sempre** ícone + palavra.
- **Séries de dados (labs/grafo):** paleta daltônico-segura (Okabe-Ito) + **forma** distinta por série (quadrado/círculo/triângulo).

### 4.2 Tipografia

| Papel | Fonte | Tamanho |
|---|---|---|
| Título de tela e de seção | **Source Serif 4** (adição nova; fallback Georgia) | 26 / 20px |
| Prosa e UI | Inter | 16 / 14 / 12,5px |
| Código, números, `kbd` | JetBrains Mono | 12–13px |

Prosa a 16px, linha 1,6, medida ≤ 68ch. A serifa entra **só** em títulos: é a "voz de livro" do LearnHarness com a nossa legibilidade. *(O detector do Impeccable sinaliza a serifa como "fora do DESIGN.md": é a única adição intencional de fonte desta proposta.)*

### 4.3 Forma, espaço, movimento

- Raios **6 / 10 / 14 / 20**; cartão e dock usam 14–20, controles 6–10.
- Uma borda de 1px (`--line`) separa; sombra só em elementos flutuantes (dock, cartão do grafo).
- Movimento: entrada de cartão 180ms `cubic-bezier(.22,1,.36,1)`, transform/opacity apenas; `prefers-reduced-motion` desliga tudo.
- Proibidos (piso do Impeccable): eyebrows, cartões aninhados, tarja lateral em caixa arredondada, texto com gradiente, emoji como ícone, sombra rígida, mono como fantasia.

## 5. Componentes

| Componente | Anatomia | Acessibilidade |
|---|---|---|
| **Sidebar de lições** | título + status em 1 linha; ponto violeta = "aguardando você" | `aria-current`, o ponto tem `title` e o status está em texto |
| **Dock de pergunta** | cabeçalho de fase · enunciado · alternativas (radio) · "Não sei" · confiança · raciocínio · enviar | `fieldset/legend`, `label`s reais, `Enter` envia, `Shift+Enter` quebra linha, foco vai ao feedback |
| **Trilho de confiança** | `range` 0–100, passo 25, marcas | `output` associado ao `label` |
| **Faixa "seu raciocínio"** | fundo `--surface-2`, itálico, metadados (confiança, revisão) | contraste ≥ 4,5:1 |
| **Callout de conceito** | borda 1px, ícone + título + texto | ícone decorativo (`aria-hidden`) |
| **Feedback** | `ok`/`warn` com ícone + palavra + explicação | `role=status`, recebe foco |
| **Plano (marginália)** | SVG: concluído (verde) / agora (violeta, borda 2px) / a seguir (neutro) + legenda | `role=img` com descrição textual da trilha |
| **Laboratório** | cabeçalho · controles · visualização · **resultado em texto** | resultado em `aria-live`; forma + cor |
| **Grafo** | nós: conceito ● / afirmação • / não visto ◌ tracejado; grupos como halos | nós `tabindex=0`, `role=button`, `aria-label`; cartão `aria-live` |
| **Temas** | 4 cartões de pré-visualização + JSON | `aria-pressed` |
| **Atalhos** | `<dialog>` nativo, `?` abre | foco preso, `Esc` fecha |

## 6. Responsivo

- ≥ 1180px: documento + marginália do plano.
- 860–1180px: plano some (o chip "Plano · 4 de 7" abre).
- < 860px: barra lateral vira gaveta (botão no topo); dica de teclado some; botão de enviar ocupa a largura.

## 7. Acessibilidade (metas)

WCAG 2.2 AA: contraste ≥ 4,5:1 em texto e 3:1 em componentes nos quatro temas; foco visível 2px em todos os controles; alvo ≥ 32px (mobile: 40px nos botões principais); *skip link*; nada depende só de cor; labs têm resultado textual.

## 8. Plano de adoção sugerido

1. **Tokens e temas** (`src/ui/tokens.css`): 4 temas + exportar/importar JSON. Baixo risco.
2. **Casca**: barra lateral + topo + atalhos (`Ctrl+B/G/L/N`, `?`).
3. **Dock de pergunta** no lugar de `Question`/`Feedback` (mantém a lógica de rubrica do `engine`).
4. **Laboratório embutido** no documento (reuso de `LabShell`).
5. **Grafo como home** com compositor flutuante.
6. Atualizar o `DESIGN.md` da raiz com o que for aprovado.

Os passos 1–2 são do Da Vinci (UI); o 3 toca `features/learn` e o contrato com `engine`, então precisa alinhar com o Developer.

## 9. Limites desta análise

- Nenhuma sessão de ensino ao vivo foi executada (sem LLM local); o fluxo de ensino vem da documentação e do código.
- Os tokens do LearnHarness citados vêm do CSS/documentação do repositório da v0.8.0; podem mudar.
- O mockup é estático (dados de exemplo, rubrica simulada): não está ligado ao `engine`, ao `store` nem ao conteúdo real.
- Fontes (Inter, Source Serif 4, JetBrains Mono) não vão embutidas no mockup; o protótipo usa as do sistema quando ausentes, então a métrica real pode diferir.

# AI Engineering Lab — Arquitetura (ADR-001)

Autor: Architect · 2026-11-30 · Repo: github.com/hisdevotions-afk/ai-engineering-lab

## Objetivo

Plataforma open-source, 100% em PT-BR, que ensina AI Engineering de forma didática e visual. Ela combina duas peças:

1. **Agente de aprendizagem.** É a inteligência pedagógica e segue o ciclo **Medir → Planejar → Ensinar → Praticar**:
   - descobre o que o aluno já sabe;
   - monta uma trilha só com as lacunas;
   - ensina pedindo **previsões** antes de explicar e confere a compreensão;
   - propõe problemas em contextos diferentes;
   - avalia o **raciocínio**, não só a resposta;
   - mantém um **grafo de conhecimento persistente** do aluno.
2. **Laboratórios interativos.** São os ambientes práticos e visuais: embeddings, busca vetorial, chunking, construtor de RAG, agentes e avaliação.

A integração é o que diferencia o projeto: o agente **usa os labs como exercícios**. Por exemplo: "ajuste o chunking até a pergunta X recuperar o trecho Y". O lab expõe o estado e o agente verifica.

Referências: inspirado na estrutura pedagógica do LearnHarness. Nenhum código foi copiado (o LearnHarness é AGPL; este projeto é MIT). A ideia de labs visuais segue a linha do LearnRAG. Não use XP nem badges como mecânica central.

## Restrições

- **O núcleo roda sem backend e sem chave de API.** `npm install && npm run dev` entrega a experiência completa offline para os conceitos verificados. O **modo aberto** (temas livres gerados por LLM) é a única exceção: exige o servidor local e um provedor configurado, e está especificado no ADR-002 (`docs/MODO-ABERTO.md`).
- O LLM é **opcional** (BYO key): melhora a avaliação de respostas livres e o tutor conversacional. Sem chave, o projeto cai em avaliação por rubrica determinística.
- Dados do aluno ficam só no navegador (localStorage). Não há telemetria.
- Todo o texto visível está em PT-BR. O código (identificadores) fica em inglês.

## Stack

| Camada                                   | Escolha                                                                               | Por quê                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------- |
| Build                                    | Vite 6 + TypeScript (strict)                                                          | Rápido e padrão                       |
| UI                                       | React 19 + React Router                                                               | SPA simples                           |
| Estilo                                   | Tailwind CSS v4 + design tokens próprios                                              | Visual consistente                    |
| Estado                                   | Zustand com `persist` (localStorage, versionado com `migrate`)                        | Pouco boilerplate, persistência fácil |
| Grafos (conhecimento, pipeline RAG)      | `@xyflow/react`                                                                       | Nós e arestas interativos             |
| Visualizações (scatter, barras, heatmap) | `d3-scale`, `d3-shape`, SVG próprio                                                   | Controle total, leve                  |
| Matemática de vetores                    | TS puro em `src/labs/core/`                                                           | Didático: o aluno pode ler o código   |
| LLM opcional                             | Adapter `fetch` OpenAI-compatível (OpenAI, Ollama, LM Studio, OpenRouter) + Anthropic | Sem SDK pesado                        |
| Testes                                   | Vitest (lógica) + Playwright (e2e)                                                    |                                       |
| Qualidade                                | ESLint + Prettier, `tsc --noEmit`                                                     |                                       |
| CI                                       | GitHub Actions: lint, typecheck, test, build, e2e                                     |                                       |
| Licença                                  | MIT                                                                                   |                                       |

## Estrutura

```
src/
  app/            # rotas, layout, shell, provider de tema
  ui/             # design system: Button, Card, Callout, Stepper, Tooltip, CodeBlock, ... (Da Vinci)
  engine/         # agente pedagógico, TS puro, sem React (Developer)
    types.ts      # contratos abaixo — fonte da verdade
    curriculum.ts # carrega e valida o grafo de conceitos
    measure.ts    # diagnóstico adaptativo
    mastery.ts    # estimativa de domínio (BKT simplificado)
    plan.ts       # trilha mínima: fecho de pré-requisitos do objetivo − dominados, em ordem topológica
    teach.ts      # máquina de estados de uma lição: predict → explain → check
    practice.ts   # seleção intercalada + repetição espaçada
    evaluate.ts   # avaliação de raciocínio: rubrica determinística | LLM
    knowledge.ts  # grafo de conhecimento do aluno (afirmações + ligações)
  content/        # currículo em PT-BR, tipado (Developer)
    concepts/*.ts
  llm/            # adapters opcionais + tela de configuração (Developer)
  features/
    learn/        # telas do agente: Medir, Plano, Lição, Prática, Meu Grafo (Developer; visual do Da Vinci)
  labs/           # laboratórios (Da Vinci)
    core/         # vetores, similaridade, PCA, chunkers, BM25, métricas — TS puro, testado
    embeddings/  vector-search/  chunking/  rag-builder/  agents-eval/  context-budget/
  store/          # zustand: learner, knowledge, settings
e2e/
docs/
```

Fronteiras: `engine/` e `labs/core/` não importam React. `labs/*` não importam `engine/`. A ligação entre os dois é o contrato `LabTask`.

## Contratos (resumo de `src/engine/types.ts`)

```ts
type ConceptId = string & { __brand: 'ConceptId' };
interface Concept {
  id: ConceptId;
  title: string;
  summary: string;
  prerequisites: ConceptId[]; // DAG; validado em teste (sem ciclos, ids existentes)
  diagnostic: DiagnosticItem[]; // Medir
  lesson: LessonStep[]; // Ensinar
  practice: PracticeItem[]; // Praticar (≥1 em contexto diferente da lição)
  labId?: LabId; // lab ligado ao conceito
}
type DiagnosticItem =
  | { id: string; prompt: string; kind: 'choice'; options: Option[]; correct: string }
  | { id: string; prompt: string; kind: 'free'; rubric: Rubric };
// toda resposta do diagnóstico vem com confiança 1–5 e, opcionalmente, justificativa
type LessonStep =
  | { kind: 'predict'; prompt: string; options?: Option[]; reveal: string } // aluno prevê antes
  | { kind: 'explain'; markdown: string; visual?: VisualRef }
  | { kind: 'check'; item: DiagnosticItem } // verificação
  | { kind: 'lab'; task: LabTask };
interface Rubric {
  criteria: { id: string; description: string; keywords: string[][]; weight: number }[];
  misconceptions?: { pattern: string[]; feedback: string }[];
}
interface Evaluation {
  score: number;
  met: string[];
  missed: string[];
  feedback: string;
  misconception?: string;
  source: 'rubric' | 'llm';
}
interface LabTask {
  labId: LabId;
  instruction: string;
  initialState?: unknown;
  check: (state: unknown) => { ok: boolean; hint?: string };
}
interface MasteryState {
  conceptId: ConceptId;
  pKnown: number;
  attempts: number;
  lastSeen: number;
  nextReview: number;
}
interface KnowledgeNode {
  id: string;
  kind: 'concept' | 'claim';
  label: string;
  conceptId?: ConceptId;
  createdAt: number;
  sessionId: string;
}
interface KnowledgeEdge {
  from: string;
  to: string;
  kind: 'prerequisite' | 'supports' | 'contrasts' | 'applies';
  reasoning?: string;
}
interface Plan {
  goal: ConceptId;
  steps: ConceptId[];
  rationale: Record<ConceptId, string>;
  acceptedAt?: number;
}
```

Regras do motor:

- **Medir:** começa pelos pré-requisitos do objetivo e desce na DAG quando o aluno erra. Uma resposta certa dada com baixa confiança vale como "frágil" (pKnown moderado), não como domínio.
- **Planejar:** `steps` contém só os conceitos não dominados (pKnown < 0,8) do fecho de pré-requisitos do objetivo, em ordem topológica. Cada passo traz uma justificativa legível. O plano é **mostrado e aceito** pelo aluno, e é recalculado quando uma verificação revela uma lacuna nova.
- **Ensinar:** toda lição começa com `predict`. Não dá para avançar sem passar no `check`. Se errar, o aluno recebe feedback e o passo `explain` aparece de novo, com outro ângulo quando houver.
- **Praticar:** intercala conceitos, não diz qual conceito o problema usa e agenda revisões (intervalos 1, 3, 7, 14 dias).
- **Grafo de conhecimento:** ao fim de cada lição, as afirmações-chave e o raciocínio do aluno viram nós `claim` ligados aos conceitos. O grafo mostra **o que foi construído**, não notas. Ele persiste entre sessões.

## Currículo inicial (MVP) — 11 conceitos

tokens-e-contexto → engenharia-de-contexto (prompt caching, janela efetiva, compactação) → embeddings → similaridade-vetorial → busca-vetorial (k-NN, ANN/IVF) → chunking → rag-basico → rerank-e-busca-hibrida → avaliacao-de-rag (precision@k, recall@k, fidelidade) → agentes-e-ferramentas (loop ReAct) → avaliacao-de-agentes

Nível: o currículo é para quem já programa e usa LLMs. Tokens, janela de contexto e embeddings entram no nível de decisão de engenharia (contagem por provedor, orçamento de entrada e saída, custo de armazenamento, calibração de limiar), não de definição.

Diagnóstico: cada item tem `level` (1 reconhecer, 2 aplicar, 3 diagnosticar), definido em `src/content/levels.ts`. O motor começa pelo item mais difícil de cada conceito; acerto sobe, erro desce (busca binária pelo limite do aluno, como o prober do LearnHarness). Item sem nível quebra o carregamento.

Lição: cada passo de explicação termina em uma verificação aplicada (um passo de raciocínio, uma checagem).

Cada conceito tem no mínimo: 3 itens de diagnóstico, uma lição com predict/explain/check (+ lab quando houver), 2 práticas e a rubrica dos itens livres.

## Labs (MVP)

- **Embeddings:** um corpus pequeno em PT-BR com vetores pré-computados (JSON versionado), projetado em 2D por PCA calculada no navegador. Também tem um embedding didático (hashing de n-gramas) para o aluno digitar qualquer frase e ver onde ela cai. A comparação deixa claro que o embedding didático é inferior ao real.
- **Busca vetorial:** consulta, top-k e métrica (cosseno, produto interno, euclidiana). Brute-force contra IVF, com os clusters visíveis e o número de comparações. Vizinhos destacados no scatter.
- **Chunking:** fixo, por sentença, recursivo e com overlap. Mostra os trechos coloridos sobre o texto, o tamanho em tokens aproximados e como cada estratégia muda a recuperação de uma pergunta.
- **Construtor de RAG:** pipeline visual com os nós documentos → chunker → embedder → retriever (vetorial/BM25/híbrido) → reranker → montagem do prompt → gerador. O gerador é um mock determinístico sem chave e usa o LLM com chave. Cada nó mostra entrada e saída.
- **Agentes e avaliação:** loop ReAct passo a passo, com ferramentas simuladas (calculadora, busca no corpus) e um trace visível. Uma bancada de avaliação de RAG mostra precision@k, recall@k e fidelidade num conjunto de perguntas com gabarito.

Cada lab exporta: `LabComponent({ task?, onStateChange })` e funções puras em `labs/core`, com testes.

## Definição de pronto

- `npm ci && npm run dev`: a experiência completa funciona sem chave. `npm run build` passa sem erros.
- Lint, typecheck, Vitest e Playwright passam no CI.
- O e2e cobre: diagnóstico → aceitar plano → lição com previsão e verificação → prática que usa um lab → o grafo mostra os novos nós depois de recarregar a página.
- Os 11 conceitos e os 5 labs funcionam, todos em PT-BR. O layout é responsivo e acessível (teclado, contraste AA).
- README em PT-BR com o propósito, como rodar e como contribuir com conteúdo (CONTRIBUTING.md).

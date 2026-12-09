# ADR-003 — Prática e ensino: comparação com o LearnHarness e melhorias

Autor: Roberto Quirino · 2026-12-08 · Status: proposto

Escopo fixo: só AI Engineering (os 11 conceitos atuais e o modo aberto restrito ao domínio). Nada aqui amplia o currículo para fora da área.

## 1. Lado a lado

| Aspecto                 | LearnHarness (referência)                                     | AI Engineering Lab (hoje)                                                         | Lacuna                                  |
| ----------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------- |
| Ciclo                   | Medir → Planejar → Ensinar → Praticar, tudo conduzido por LLM | Mesmo ciclo, motor determinístico + LLM opcional                                  | —                                       |
| Prática: modos          | Recall → Discriminação → Composição, em ordem por alvo        | `PracticeItem` sem modo; só `context` livre                                       | Alta                                    |
| Prática: enunciado      | Nunca nomeia o conceito-alvo                                  | Muitos enunciados citam o conceito                                                | Alta                                    |
| Prática: nova tentativa | Sempre em superfície nova (item quente não conta)             | Repete o mesmo item                                                               | Média                                   |
| Prática: dificuldade    | Sobe/segura/desce por resultado; troca de alvo após 2 erros   | Fixa                                                                              | Média                                   |
| Dicas                   | Diagnosticadas pelo raciocínio do aluno, um degrau por pedido | Escada fixa por item                                                              | Média                                   |
| Correção                | Solução-modelo fixada antes de mostrar; veredito honesto      | Rubrica por palavras-chave (falha em paráfrase, aprova palavras soltas)           | Alta                                    |
| Labs como prática       | Demonstrações interativas criadas pelo agente                 | 6 labs visuais com `LabTask.check`, 1 tarefa por conceito, estado fixo            | **Vantagem nossa**, mas pouco explorada |
| Ensino                  | Um passo de raciocínio → uma verificação                      | `predict → explain → check`, com algumas explicações longas antes do check        | Média                                   |
| Grafo                   | Proposições + cadeias de raciocínio                           | Proposições + ligações (`propositions.ts`)                                        | —                                       |
| Persistência            | Arquivos locais, escrita atômica                              | `localStorage` via zustand; tentativa gravada só ao avançar, abas se sobrescrevem | Alta (bugs do RELATORIO)                |
| Escopo                  | Qualquer tema                                                 | Só AI Engineering                                                                 | **Vantagem nossa** (manter)             |

Conclusão: o diferencial do Lab é ter labs verificáveis e funcionar offline. O que falta é a **teoria de prática** do LearnHarness aplicada a esses labs, e uma correção mais confiável.

## 2. Decisões

### D1. Prática com modo e alvo explícitos

```ts
type PracticeMode = 'recall' | 'discrimination' | 'composition';
interface PracticeItem {
  id: string;
  mode: PracticeMode;
  targets: PropositionId[]; // o que precisa vir à mente
  confusableWith?: ConceptId; // obrigatório em 'discrimination'
  difficulty: 1 | 2 | 3;
  context: string;
  item: DiagnosticItem | LabPracticeItem;
  modelSolution: string; // fixada antes de mostrar; base da correção e das dicas
  hints?: string[];
}
```

`pickPractice` passa a escolher, para o conceito mais fraco/vencido, **o modo mais barato ainda não demonstrado** (recall antes de discriminação antes de composição), ajusta a dificuldade pelo último resultado e nunca dá dois itens seguidos do mesmo conceito. Função pura, testável em `engine/practice.ts`.

Pares confundíveis do próprio domínio (exemplos): BM25 × busca densa; chunk pequeno × chunk grande; similaridade cosseno × produto interno sem normalizar; métricas de recuperação × de fidelidade da resposta; janela de contexto × `max_tokens`; avaliação de agente por resultado × por trajetória.

### D2. Labs paramétricos como prática principal

```ts
interface LabPracticeItem {
  kind: 'lab';
  labId: LabId;
  generate: (seed: number) => { instruction: string; initialState: unknown };
  check: (state: unknown, seed: number) => { ok: boolean; hint?: string };
}
```

Cada nova tentativa usa outra `seed` (outro corpus, outra pergunta, outro orçamento de tokens). Assim o lab vira fonte infinita de superfícies novas sem LLM. Meta: ≥2 tarefas paramétricas por lab, cobrindo pelo menos um item de discriminação ou composição (ex.: "ajuste chunking **e** top-k até a resposta citar a seção certa").

Lab candidato: **ciclo de RAG agêntico** (lacuna atual do currículo). Fluxo: guardrail de escopo → decidir se busca → recuperar → avaliar relevância dos trechos → se irrelevantes, reescrever a consulta e tentar de novo até um limite de tentativas → responder ou cair no fallback. A `seed` gera pergunta e corpus; o aluno decide em cada nó ("o trecho é relevante?", "reescrever ou responder?", "estourou o limite, e agora?"). Determinístico, sem LLM. Referência de desenho (MIT, só como inspiração): `src/services/agents/nodes/` de [jamwithai/production-agentic-rag-course](https://github.com/jamwithai/production-agentic-rag-course), que usa `max_retrieval_attempts=2`.

### D3. Correção em camadas

1. Escolha e lab: determinístico (como hoje).
2. Texto livre sem LLM: rubrica exige **critério + justificativa** (conectivo causal ou relação entre dois termos), não palavras soltas; resposta com menos de N palavras de conteúdo não pontua. Rubricas ganham sinônimos/paráfrases testados.
3. Texto livre com LLM: juiz recebe `modelSolution` + rubrica e devolve `met/missed` estruturado (schema validado). Divergência rubrica × juiz fica registrada para revisar a rubrica.

### D4. Dicas a partir do raciocínio

O campo "pensando em voz alta" alimenta a dica. Sem LLM: dica do degrau seguinte. Com LLM: identifica a primeira etapa travada e responde só a ela. Um degrau por pedido; dica aberta e rascunho persistidos.

### D5. Ensino: um passo, uma verificação

Regra de conteúdo testada em `doctrine.test.ts`: todo `explain` é seguido de `check` ou `lab` antes do próximo `explain`; `explain` com teto de tamanho. Erro na verificação mostra a alternativa errada marcada antes de "Outro ângulo".

### D6. Lint de conteúdo

Teste que falha quando: enunciado de prática cita o título do próprio conceito; item `discrimination` sem `confusableWith`; conceito sem os três modos; prática sem `modelSolution`.

### D7. Persistência por eventos

Tentativas viram log append-only (`attempt`, `hint`, `draft`) gravado **no momento da resposta**, não ao avançar. Estado é derivado do log; abas sincronizam pelo evento `storage` e mesclam por id de evento (sem sobrescrever). Corrige os dois bugs "Alta" de persistência do RELATORIO.

### D8. Guarda de domínio no modo aberto

Classificador de escopo antes da geração: aceita só AI Engineering; fora disso recusa com mensagem clara (o caso "bolo de cenoura" e "Terraform" hoje não são recusados de forma consistente).

## 3. Ordem sugerida (unidades verificáveis)

1. D7 persistência (bugs altos) → 2. D6 lint + D1 tipos (quebra o conteúdo que não cumpre) → 3. Migrar conteúdo dos 11 conceitos para os três modos → 4. D2 labs paramétricos (começar por Chunking e RAG Builder) → 5. D3 correção → 6. D4/D5 → 7. D8.

Fronteiras do ADR-001 mantidas: `engine/` e `labs/core/` sem React; labs não importam `engine/`; contrato continua sendo a tarefa de lab.

## 4. Fora de escopo

Novos temas fora de AI Engineering, gamificação (XP, badges), backend obrigatório, cópia de código do LearnHarness (AGPL — só ideias).

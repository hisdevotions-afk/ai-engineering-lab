# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Desenvolvedores de software migrando para AI Engineering. Já programam e querem aprender tokens, embeddings, busca vetorial, chunking, RAG e agentes para aplicar no trabalho. Estudam em sessões curtas, principalmente no desktop.

## Product Purpose

Ensinar AI Engineering em PT-BR com um agente pedagógico (Medir → Planejar → Ensinar → Praticar) que usa laboratórios interativos como exercícios verificáveis. Sucesso: o aluno sai entendendo por que as coisas funcionam, não só decorando, e consegue aplicar no trabalho.

## Positioning

O harness não custa nada: é open-source (MIT), roda no navegador, sem conta e sem servidor próprio na nuvem. Para temas livres (modo aberto), roda também um servidor local na máquina do aluno, que chama o provedor com a chave dele. O único custo possível é o do provedor de IA que o aluno já usa, conectado com a própria chave ou um modelo local, e só para melhorar a avaliação das respostas. Sem LLM, tudo continua funcionando com rubrica determinística. A pedagogia segue a linha do LearnHarness (referência de ideias, sem código copiado).

## Operating Context

- Fluxo: pedido em texto livre ou escolha de um conceito → diagnóstico com confiança 1–5 e "Não sei" → plano pelos pré-requisitos → lição (prever → explicar → verificar) → prática intercalada com revisão espaçada → grafo de conhecimento do aluno.
- Cinco labs: embeddings, busca vetorial, chunking, construtor de RAG, agentes e avaliação.
- Configuração opcional de LLM: Ollama, LM Studio, endpoint OpenAI-compatível, OpenRouter, OpenAI, Anthropic.

## Capabilities and Constraints

- SPA Vite + React 19 + Tailwind v4; dados no localStorage, com backup em JSON. Servidor local Node opcional (`server/`) só para o modo aberto, escutando em 127.0.0.1.
- Todo texto visível em PT-BR.
- Leve e offline: sem fontes, imagens ou scripts de CDN; bundle enxuto.
- Não há histórico de sessões nem tutor conversacional ainda.

## Brand Commitments

- Nome: **AI Engineering Lab**. Ainda sem logo.
- Temas claro e escuro com a mesma qualidade.
- Visual: padrão da categoria (app de IA com composer central, cartões, acento violeta), escolhido de propósito. Régua de acabamento: Claude.ai e ChatGPT. Convenção executada a sério, sem ironia nem enfeite.

## Evidence on Hand

- Currículo real de 11 conceitos em `src/content/concepts/`.
- Corpus com vetores reais pré-computados em `src/labs/core/data/corpus.json`.
- Não há depoimentos, números de uso nem clientes: não inventar.

## Product Principles

1. Custo zero de harness: nunca exigir conta, servidor na nuvem ou chave para o núcleo. O modo aberto é opt-in e usa só a chave do próprio aluno.
2. Ensinar o porquê: raciocínio acima de acerto.
3. Prática verificável: o lab prova, não o aluno se autodeclara.
4. Honestidade sobre limites: avaliação aproximada é sinalizada como aproximada.

## Accessibility & Inclusion

WCAG 2.1 AA: navegação completa por teclado, foco visível, contraste AA nos dois temas, axe sem violações.

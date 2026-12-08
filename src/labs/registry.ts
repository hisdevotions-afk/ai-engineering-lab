import { lazy, Suspense, createElement } from 'react';
import type { LabId } from '@/engine/types';
import type { LabComponent, LabEntry, LabProps } from './types';

/** Carrega cada lab sob demanda (o @xyflow/react só vem junto do lab de RAG). */
function lazyLab(load: () => Promise<LabComponent>): LabComponent {
  const Lazy = lazy(async () => ({ default: await load() }));
  return function LazyLab(props: LabProps) {
    return createElement(
      Suspense,
      {
        fallback: createElement(
          'p',
          { role: 'status', className: 'text-fg-muted' },
          'Carregando laboratório…',
        ),
      },
      createElement(Lazy, props),
    );
  };
}

export const LABS: Record<LabId, LabEntry> = {
  embeddings: {
    id: 'embeddings',
    title: 'Embeddings',
    description: 'Veja frases virarem vetores e se agruparem por sentido.',
    Component: lazyLab(async () => (await import('./embeddings/EmbeddingsLab')).EmbeddingsLab),
  },
  'vector-search': {
    id: 'vector-search',
    title: 'Busca vetorial',
    description: 'Top-k, métricas e brute-force contra IVF.',
    Component: lazyLab(
      async () => (await import('./vector-search/VectorSearchLab')).VectorSearchLab,
    ),
  },
  chunking: {
    id: 'chunking',
    title: 'Chunking',
    description: 'Compare estratégias de divisão de texto.',
    Component: lazyLab(async () => (await import('./chunking/ChunkingLab')).ChunkingLab),
  },
  'rag-builder': {
    id: 'rag-builder',
    title: 'Construtor de RAG',
    description: 'Monte o pipeline de RAG nó a nó.',
    Component: lazyLab(async () => (await import('./rag-builder/RagBuilderLab')).RagBuilderLab),
  },
  'agents-eval': {
    id: 'agents-eval',
    title: 'Agentes e avaliação',
    description: 'Loop ReAct e bancada de avaliação.',
    Component: lazyLab(async () => (await import('./agents-eval/AgentsEvalLab')).AgentsEvalLab),
  },
  'context-budget': {
    id: 'context-budget',
    title: 'Orçamento de contexto',
    description: 'Janela, max_tokens, histórico e custo acumulado.',
    Component: lazyLab(
      async () => (await import('./context-budget/ContextBudgetLab')).ContextBudgetLab,
    ),
  },
};
export const LAB_LIST = Object.values(LABS);

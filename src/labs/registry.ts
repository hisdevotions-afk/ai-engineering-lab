import type { LabId } from '@/engine/types';
import { makePlaceholder } from './Placeholder';
import type { LabEntry } from './types';

// Da Vinci: troque o Component de cada entrada pelo lab real (ex.: lazy import de ./embeddings).
export const LABS: Record<LabId, LabEntry> = {
  embeddings: {
    id: 'embeddings',
    title: 'Embeddings',
    description: 'Veja frases virarem vetores e se agruparem por sentido.',
    Component: makePlaceholder('Embeddings'),
  },
  'vector-search': {
    id: 'vector-search',
    title: 'Busca vetorial',
    description: 'Top-k, métricas e brute-force contra IVF.',
    Component: makePlaceholder('Busca vetorial'),
  },
  chunking: {
    id: 'chunking',
    title: 'Chunking',
    description: 'Compare estratégias de divisão de texto.',
    Component: makePlaceholder('Chunking'),
  },
  'rag-builder': {
    id: 'rag-builder',
    title: 'Construtor de RAG',
    description: 'Monte o pipeline de RAG nó a nó.',
    Component: makePlaceholder('Construtor de RAG'),
  },
  'agents-eval': {
    id: 'agents-eval',
    title: 'Agentes e avaliação',
    description: 'Loop ReAct e bancada de avaliação.',
    Component: makePlaceholder('Agentes e avaliação'),
  },
};
export const LAB_LIST = Object.values(LABS);

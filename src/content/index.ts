import { buildCurriculum } from '@/engine/curriculum';
import { agentesEFerramentas } from './concepts/agentes-e-ferramentas';
import { avaliacaoDeAgentes } from './concepts/avaliacao-de-agentes';
import { avaliacaoDeRag } from './concepts/avaliacao-de-rag';
import { buscaVetorial } from './concepts/busca-vetorial';
import { chunking } from './concepts/chunking';
import { embeddings } from './concepts/embeddings';
import { ragBasico } from './concepts/rag-basico';
import { rerankEBuscaHibrida } from './concepts/rerank-e-busca-hibrida';
import { similaridadeVetorial } from './concepts/similaridade-vetorial';
import { tokensEContexto } from './concepts/tokens-e-contexto';

export const CONCEPTS = [
  tokensEContexto,
  embeddings,
  similaridadeVetorial,
  buscaVetorial,
  chunking,
  ragBasico,
  rerankEBuscaHibrida,
  avaliacaoDeRag,
  agentesEFerramentas,
  avaliacaoDeAgentes,
];

export const curriculum = buildCurriculum(CONCEPTS);

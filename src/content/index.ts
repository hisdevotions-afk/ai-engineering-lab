import { buildCurriculum } from '@/engine/curriculum';
import { agentesEFerramentas } from './concepts/agentes-e-ferramentas';
import { avaliacaoDeAgentes } from './concepts/avaliacao-de-agentes';
import { avaliacaoDeRag } from './concepts/avaliacao-de-rag';
import { buscaVetorial } from './concepts/busca-vetorial';
import { chunking } from './concepts/chunking';
import { embeddings } from './concepts/embeddings';
import { engenhariaDeContexto } from './concepts/engenharia-de-contexto';
import { ragBasico } from './concepts/rag-basico';
import { rerankEBuscaHibrida } from './concepts/rerank-e-busca-hibrida';
import { similaridadeVetorial } from './concepts/similaridade-vetorial';
import { tokensEContexto } from './concepts/tokens-e-contexto';

import { withLevels } from './levels';
import { withPropositions } from './propositions';

export const CONCEPTS = [
  tokensEContexto,
  engenhariaDeContexto,
  embeddings,
  similaridadeVetorial,
  buscaVetorial,
  chunking,
  ragBasico,
  rerankEBuscaHibrida,
  avaliacaoDeRag,
  agentesEFerramentas,
  avaliacaoDeAgentes,
]
  .map(withLevels)
  .map(withPropositions);

export const curriculum = buildCurriculum(CONCEPTS);

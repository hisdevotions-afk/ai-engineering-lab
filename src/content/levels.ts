import type { Concept, Level } from '@/engine/types';

/**
 * Escada de dificuldade dos itens de diagnóstico (1 reconhecer, 2 aplicar, 3 diagnosticar).
 * O motor começa pelo nível mais alto de cada conceito: quem acerta com confiança não responde o básico.
 */
const LEVEL: Record<string, Level> = {
  'tok-d1': 2,
  'tok-d2': 2,
  'tok-d3': 3,
  'tok-d4': 2,
  'ctx-d1': 2,
  'ctx-d2': 3,
  'ctx-d3': 3,
  'ctx-d4': 2,
  'emb-d1': 3,
  'emb-d2': 2,
  'emb-d3': 2,
  'emb-d4': 2,
  'sim-d1': 2,
  'sim-d2': 3,
  'sim-d3': 3,
  'sim-d4': 2,
  'bv-d1': 1,
  'bv-d2': 2,
  'bv-d3': 2,
  'bv-d4': 3,
  'ch-d1': 1,
  'ch-d2': 2,
  'ch-d3': 2,
  'ch-d4': 3,
  'rag-d1': 1,
  'rag-d2': 1,
  'rag-d3': 2,
  'rag-d4': 2,
  'rr-d1': 2,
  'rr-d2': 1,
  'rr-d3': 1,
  'rr-d4': 3,
  'ar-d1': 2,
  'ar-d2': 2,
  'ar-d3': 2,
  'ar-d4': 3,
  'ag-d1': 1,
  'ag-d2': 1,
  'ag-d3': 2,
  'ag-d4': 2,
  'aa-d1': 2,
  'aa-d2': 3,
  'aa-d3': 2,
  'aa-d4': 2,
};

/** Aplica os níveis ao diagnóstico; item sem nível é erro de conteúdo, não um padrão silencioso. */
export function withLevels(c: Concept): Concept {
  return {
    ...c,
    diagnostic: c.diagnostic.map((d) => {
      const level = LEVEL[d.id];
      if (!level) throw new Error(`Item de diagnóstico sem nível: ${d.id}`);
      return { ...d, level };
    }),
  };
}

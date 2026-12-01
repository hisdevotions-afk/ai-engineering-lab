import { describe, expect, it } from 'vitest';
import { matchConcepts } from './HomePage';

const top = (q: string) => matchConcepts(q)[0]?.id;

describe('pedido em texto livre → conceito', () => {
  it('acha o conceito por palavras do título ou do resumo, com plural e acento', () => {
    expect(top('como dividir documentos para um RAG')).toBe('chunking');
    expect(top('quero entender embeddings')).toBe('embeddings');
    expect(top('o que é um token')).toBe('tokens-e-contexto');
    expect(top('como avaliar meu agente')).toBe('avaliacao-de-agentes');
  });
  it('tema fora do currículo não casa', () => {
    expect(matchConcepts('receita de bolo de cenoura')).toEqual([]);
  });
});

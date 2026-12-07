import { describe, expect, it } from 'vitest';
import { CONCEPTS } from '@/content';
import { matchConcepts } from './HomePage';
import { routeQuestion } from './route';

const top = (q: string) => matchConcepts(q)[0]?.id;

describe('pedido em texto livre → conceito', () => {
  it('acha o conceito por palavras do título ou do resumo, com plural e acento', () => {
    expect(top('como dividir documentos para um RAG')).toBe('chunking');
    expect(top('quero entender embeddings')).toBe('embeddings');
    expect(top('o que é um token')).toBe('tokens-e-contexto');
    expect(top('como avaliar meu agente')).toBe('avaliacao-de-agentes');
  });
  it('reconhece a pergunta sem as palavras do título', () => {
    expect(top('o que é function calling')).toBe('agentes-e-ferramentas');
    expect(top('como o modelo decide qual tool usar')).toBe('agentes-e-ferramentas');
    expect(top('qual banco de dados vetorial usar')).toBe('busca-vetorial');
    expect(top('cosine similarity entre frases')).toBe('similaridade-vetorial');
    expect(top('usar llm as a judge para testar respostas')).toBe('avaliacao-de-agentes');
    expect(top('meu chatbot inventa respostas sobre os documentos')).toBe('rag-basico');
    expect(top('prompt caching para gastar menos')).toBe('engenharia-de-contexto');
    expect(top('combinar BM25 com vetores')).toBe('rerank-e-busca-hibrida');
  });
  it('tema fora do currículo não casa', () => {
    expect(matchConcepts('receita de bolo de cenoura')).toEqual([]);
    expect(matchConcepts('previsão do tempo para amanhã')).toEqual([]);
  });
});

describe('routeQuestion: o modelo encaminha o que a busca local não decide', () => {
  const answer = (text: string) => async () => text;
  const ask = (text: string) => routeQuestion('qualquer', CONCEPTS, answer(text));

  it('aceita só ids do catálogo', async () => {
    expect(await ask('{"conceptId":"rag-basico","inScope":true}')).toEqual({
      kind: 'concept',
      id: 'rag-basico',
    });
    expect(await ask('{"conceptId":"inventado","inScope":true}')).toEqual({ kind: 'open' });
  });
  it('separa tema de IA sem conceito de assunto fora do domínio', async () => {
    expect(await ask('{"conceptId":null,"inScope":false,"reason":"culinária"}')).toEqual({
      kind: 'off',
      reason: 'culinária',
    });
  });
  it('falha do modelo ou formato inválido devolve undefined', async () => {
    expect(await ask('não sei')).toBeUndefined();
    expect(
      await routeQuestion('x', CONCEPTS, async () => {
        throw new Error('rede');
      }),
    ).toBeUndefined();
  });
});

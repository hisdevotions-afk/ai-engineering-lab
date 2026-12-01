import { describe, expect, it } from 'vitest';
import { cosine, dot, euclidean, normalize, topK, similarity } from './vec';
import { pca2d } from './pca';
import { hashEmbed } from './hashing';
import { buildIvf, ivfSearch } from './ivf';
import { bm25Search, buildBm25 } from './bm25';
import { chunkFixed, chunkRecursive, chunkSentence } from './chunkers';
import { faithfulness, precisionAtK, recallAtK, reciprocalRank } from './metrics';
import { CORPUS } from './corpus';
import { CHUNKING_TEXT, CHUNK_QUESTIONS, KB_DOCS, KB_QUESTIONS } from './kb';
import { DEFAULT_RAG, makeChunks, rrf, runRag } from './rag';
import { AGENT_TASKS, calculate, runAgent } from './agent';
import { splitSentences, tokenize } from './text';

describe('vec', () => {
  it('calcula cosseno, produto interno e euclidiana', () => {
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([1, 2], [2, 4])).toBeCloseTo(1);
    expect(dot([1, 2, 3], [4, 5, 6])).toBe(32);
    expect(euclidean([0, 0], [3, 4])).toBe(5);
    expect(normalize([3, 4])).toEqual([0.6, 0.8]);
  });
  it('euclidiana: menor distância = maior pontuação', () => {
    expect(similarity('euclidean', [0, 0], [1, 0])).toBeGreaterThan(
      similarity('euclidean', [0, 0], [5, 0]),
    );
  });
  it('topK ordena e limita', () => {
    const items = [
      { id: 'a', vector: [1, 0] },
      { id: 'b', vector: [0.9, 0.1] },
      { id: 'c', vector: [0, 1] },
    ];
    expect(topK(items, [1, 0], 'cosine', 2).map((r) => r.id)).toEqual(['a', 'b']);
  });
  it('produto interno favorece vetores longos; cosseno ignora o tamanho', () => {
    const items = [
      { id: 'curto', vector: [1, 0] },
      { id: 'longo', vector: [5, 5] },
    ];
    expect(topK(items, [1, 0], 'dot', 1)[0]!.id).toBe('longo');
    expect(topK(items, [1, 0], 'cosine', 1)[0]!.id).toBe('curto');
  });
});

describe('pca', () => {
  it('é determinística e projeta em 2D separando os tópicos do corpus', () => {
    const vecs = CORPUS.items.map((i) => i.vector);
    const a = pca2d(vecs);
    const b = pca2d(vecs);
    expect(a.points).toEqual(b.points);
    const centroid = (topic: string) => {
      const pts = a.points.filter((_, i) => CORPUS.items[i]!.topic === topic);
      return [
        pts.reduce((s, p) => s + p[0], 0) / pts.length,
        pts.reduce((s, p) => s + p[1], 0) / pts.length,
      ] as const;
    };
    const topics = Object.keys(CORPUS.topics);
    const spread = (t: string) => {
      const c = centroid(t);
      const pts = a.points.filter((_, i) => CORPUS.items[i]!.topic === t);
      return pts.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / pts.length;
    };
    const between = topics.flatMap((x, i) =>
      topics
        .slice(i + 1)
        .map((y) => Math.hypot(centroid(x)[0] - centroid(y)[0], centroid(x)[1] - centroid(y)[1])),
    );
    const avgSpread = topics.reduce((s, t) => s + spread(t), 0) / topics.length;
    expect(Math.min(...between)).toBeGreaterThan(avgSpread * 0.5);
  });
  it('projeta um ponto novo', () => {
    const p = pca2d([
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 0],
    ]);
    expect(p.project([1, 0, 0])).toHaveLength(2);
  });
});

describe('corpus pré-computado', () => {
  it('tem 60 frases em 6 tópicos com 384 dimensões e vetores normalizados', () => {
    expect(CORPUS.items).toHaveLength(60);
    expect(Object.keys(CORPUS.topics)).toHaveLength(6);
    for (const it of CORPUS.items) {
      expect(it.vector).toHaveLength(384);
      expect(Math.hypot(...it.vector)).toBeCloseTo(1, 1);
    }
  });
  it('cada consulta pronta recupera o tópico certo com o modelo real', () => {
    const expected: Record<string, string> = {
      'q-receita': 'culinaria',
      'q-gol': 'futebol',
      'q-bug': 'programacao',
      'q-dor': 'saude',
      'q-invest': 'financas',
      'q-pet': 'animais',
      'q-ave': 'animais',
      'q-juros': 'financas',
    };
    for (const q of CORPUS.queries) {
      const top = topK(CORPUS.items, q.vector, 'cosine', 1)[0]!;
      expect(CORPUS.items.find((i) => i.id === top.id)!.topic, q.id).toBe(expected[q.id]);
    }
  });
});

describe('embedding didático por hashing', () => {
  it('é determinístico e normalizado', () => {
    expect(hashEmbed('olá mundo')).toEqual(hashEmbed('olá mundo'));
    expect(Math.hypot(...hashEmbed('olá mundo'))).toBeCloseTo(1);
  });
  it('frases com palavras em comum ficam mais próximas', () => {
    const a = hashEmbed('o gato dorme no sofá');
    expect(cosine(a, hashEmbed('o gato dorme na cama'))).toBeGreaterThan(
      cosine(a, hashEmbed('imposto de renda trimestral')),
    );
  });
  it('não entende sinônimos (limitação didática)', () => {
    const sim = cosine(hashEmbed('carro'), hashEmbed('automóvel'));
    expect(sim).toBeLessThan(0.3);
  });
});

describe('ivf', () => {
  const items = CORPUS.items.map((i) => ({ id: i.id, vector: i.vector }));
  const index = buildIvf(items, 6);
  it('particiona todos os vetores exatamente uma vez', () => {
    expect(index.lists.flat().sort((a, b) => a - b)).toEqual(items.map((_, i) => i));
  });
  it('faz menos comparações que brute-force e com nprobe = nlist é exata', () => {
    const q = CORPUS.queries[0]!.vector;
    const few = ivfSearch(index, q, 'cosine', 5, 1);
    expect(few.comparisons).toBeLessThan(items.length);
    const all = ivfSearch(index, q, 'cosine', 5, 6);
    expect(all.results.map((r) => r.id)).toEqual(topK(items, q, 'cosine', 5).map((r) => r.id));
  });
  it('é determinístico', () => {
    expect(buildIvf(items, 6).lists).toEqual(index.lists);
  });
});

describe('bm25', () => {
  const idx = buildBm25(KB_DOCS);
  it('acha o documento certo por termos exatos', () => {
    expect(bm25Search(idx, 'prazo para trocar produto', 1)[0]!.id).toBe('troca');
    expect(bm25Search(idx, 'desconto no Pix', 1)[0]!.id).toBe('pagamento');
  });
  it('ignora acentos e stopwords', () => {
    expect(tokenize('Você já não é o garantia')).toEqual(['garantia']);
  });
});

describe('chunkers', () => {
  const t = CHUNKING_TEXT;
  it('fixo: cobre o texto todo e respeita o tamanho', () => {
    const cs = chunkFixed(t, 200, 0);
    expect(cs.every((c) => c.text.length <= 200)).toBe(true);
    expect(cs.map((c) => c.text).join('')).toBe(t);
  });
  it('fixo com overlap repete o final do pedaço anterior', () => {
    const cs = chunkFixed('abcdefghijklmnopqrstuvwxyz'.repeat(2), 20, 5);
    expect(cs[1]!.text.slice(0, 5)).toBe(cs[0]!.text.slice(-5));
  });
  it('sentença nunca corta no meio de uma sentença', () => {
    const sents = splitSentences(t);
    const starts = new Set(sents.map((s) => s.start));
    const ends = new Set(sents.map((s) => s.end));
    for (const c of chunkSentence(t, 220, 0)) {
      expect(
        starts.has(c.start) || starts.has(c.start + (c.text.length - c.text.trimStart().length)),
      ).toBe(true);
      expect(ends.has(c.end) || ends.has(c.end - (c.text.length - c.text.trimEnd().length))).toBe(
        true,
      );
    }
  });
  it('número com ponto (R$ 1.000,00; 3.5) não encerra sentença', () => {
    const txt = 'Custa R$ 1.000,00 hoje. A versão 3.5 é nova! Ok?';
    expect(splitSentences(txt).map((x) => x.text)).toEqual([
      'Custa R$ 1.000,00 hoje.',
      'A versão 3.5 é nova!',
      'Ok?',
    ]);
  });
  it('recursivo: respeita o limite e mantém parágrafos juntos quando cabem', () => {
    const cs = chunkRecursive(t, 260, 0);
    expect(cs.every((c) => c.text.length <= 260)).toBe(true);
    expect(cs.length).toBeGreaterThan(3);
  });
  it('overlap amplia os pedaços sem perder cobertura', () => {
    const a = chunkRecursive(t, 260, 0);
    const b = chunkRecursive(t, 260, 40);
    expect(b[1]!.start).toBeLessThan(a[1]!.start);
    expect(b[1]!.end).toBe(a[1]!.end);
  });
  it('estratégia fixa pequena parte a frase-chave; recursiva a preserva', () => {
    const q = CHUNK_QUESTIONS[0]!;
    const has = (cs: { text: string }[]) => cs.some((c) => c.text.includes(q.mustContain));
    expect(has(chunkFixed(t, 100, 0))).toBe(false);
    expect(has(chunkRecursive(t, 300, 0))).toBe(true);
  });
});

describe('métricas', () => {
  it('precision@k, recall@k e MRR', () => {
    expect(precisionAtK(['a', 'b', 'c'], ['a', 'c'], 3)).toBeCloseTo(2 / 3);
    expect(precisionAtK(['a', 'b', 'c'], ['a', 'c'], 1)).toBe(1);
    // devolver menos de k itens não infla a precisão: 1 acerto em k = 5 é 0,2
    expect(precisionAtK(['a'], ['a'], 5)).toBeCloseTo(0.2);
    expect(precisionAtK([], ['a'], 5)).toBe(0);
    expect(recallAtK(['a', 'b', 'c'], ['a', 'd'], 3)).toBe(0.5);
    expect(recallAtK([], ['a'], 3)).toBe(0);
    expect(reciprocalRank(['x', 'a'], ['a'])).toBe(0.5);
  });
  it('fidelidade: resposta apoiada no contexto vs inventada', () => {
    const ctx = 'O prazo de troca é de 30 dias corridos após o recebimento.';
    expect(faithfulness('O prazo de troca é de 30 dias.', ctx)).toBe(1);
    expect(faithfulness('A loja tem 500 filiais na Europa.', ctx)).toBe(0);
  });
});

describe('rag', () => {
  it('rrf combina rankings', () => {
    const r = rrf([
      [
        { id: 'a', score: 1 },
        { id: 'b', score: 0.5 },
      ],
      [
        { id: 'b', score: 9 },
        { id: 'c', score: 1 },
      ],
    ]);
    expect(r[0]!.id).toBe('b');
  });
  it('responde de forma determinística e fiel ao contexto', () => {
    const run = (q: string) =>
      runRag(KB_DOCS, q, { ...DEFAULT_RAG, retriever: 'hybrid', reranker: true });
    const a = run('Qual o prazo para trocar um produto?');
    expect(a.answer).toBe(run('Qual o prazo para trocar um produto?').answer);
    expect(a.answer).toContain('30 dias');
    expect(a.finalIds.some((id) => id.startsWith('troca#'))).toBe(true);
  });
  it('diz que não sabe quando nada combina', () => {
    expect(runRag(KB_DOCS, 'zzz qqq', DEFAULT_RAG).answer).toContain('Não encontrei');
  });
  it('gera chunks com id doc#n', () => {
    expect(makeChunks(KB_DOCS, DEFAULT_RAG)[0]!.id).toBe('troca#0');
  });
  it('os três recuperadores têm recall@3 ≥ 0,75 na bancada', () => {
    const score = (retriever: 'vector' | 'bm25' | 'hybrid') =>
      KB_QUESTIONS.reduce((s, q) => {
        const ids = runRag(KB_DOCS, q.question, {
          ...DEFAULT_RAG,
          retriever,
          topK: 3,
        }).finalIds.map((i) => i.split('#')[0]!);
        return s + recallAtK(ids, q.relevant, 3);
      }, 0) / KB_QUESTIONS.length;
    for (const r of ['vector', 'bm25', 'hybrid'] as const)
      expect(score(r), r).toBeGreaterThanOrEqual(0.75);
  });
});

describe('agente', () => {
  it('calculadora segura', () => {
    expect(calculate('3*49,90*(1-5%)')).toBeCloseTo(142.215, 3);
    expect(calculate('250/100*5')).toBe(12.5);
    expect(() => calculate('process.exit()')).toThrow();
    expect(() => calculate('1/0')).toThrow();
  });
  it('roda os roteiros com ferramentas reais e chega à resposta certa', () => {
    const r1 = runAgent(AGENT_TASKS[0]!);
    expect(r1.done).toBe(true);
    expect(r1.steps.filter((s) => s.action).map((s) => s.action!.tool)).toEqual([
      'buscar',
      'calculadora',
      'buscar',
    ]);
    expect(r1.finalAnswer).toContain('142,22');
    expect(r1.finalAnswer).toContain('não é grátis');
    expect(runAgent(AGENT_TASKS[1]!).finalAnswer).toContain('12,50');
    expect(runAgent(AGENT_TASKS[2]!).finalAnswer).toContain('9h às 13h');
  });
  it('passo parcial não finaliza', () => {
    const r = runAgent(AGENT_TASKS[0]!, 1);
    expect(r.done).toBe(false);
    expect(r.finalAnswer).toBe('');
  });
  it('a busca vaga falha e a reformulada acha (exemplo de ReAct)', () => {
    const r = runAgent(AGENT_TASKS[2]!);
    expect(r.steps[0]!.observation).toBe('Nenhum documento encontrado.');
    expect(r.steps[1]!.observation).toContain('9h às 13h');
  });
});

import { embedText, getSpace, nearestInCorpus } from './spaces';
describe('spaces', () => {
  it('modelo real só aceita frases prontas; didático aceita qualquer texto', () => {
    expect(embedText('real', 'texto qualquer que não existe')).toBeNull();
    expect(embedText('real', CORPUS.queries[0]!.text)).toHaveLength(384);
    expect(embedText('didatico', 'texto qualquer')).toHaveLength(256);
    expect(embedText('didatico', '   ')).toBeNull();
  });
  it('real encontra o tópico por sentido; didático falha sem palavras em comum', () => {
    const q = 'Como preparar uma massa de bolo?';
    const topic = (m: 'real' | 'didatico') =>
      CORPUS.items.find((i) => i.id === nearestInCorpus(m, q, 1)[0]!.id)!.topic;
    expect(topic('real')).toBe('culinaria');
    const q2 = 'Aves em risco de desaparecer';
    expect(CORPUS.items.find((i) => i.id === nearestInCorpus('real', q2, 1)[0]!.id)!.topic).toBe(
      'animais',
    );
    expect(getSpace('didatico').pca.points).toHaveLength(60);
  });
});

import { corpusVectors, search } from './vsearch';
describe('vsearch', () => {
  const q = CORPUS.queries[0]!.vector;
  const base = {
    queryVector: q,
    metric: 'cosine' as const,
    k: 5,
    normalized: true,
    nlist: 6,
    nprobe: 1,
  };
  it('brute-force compara com todos', () => {
    const r = search({ ...base, mode: 'brute' });
    expect(r.comparisons).toBe(60);
    expect(r.results).toHaveLength(5);
  });
  it('IVF com nprobe=1 compara menos; com nprobe=nlist acha o mesmo que o exato', () => {
    const few = search({ ...base, mode: 'ivf' });
    expect(few.comparisons).toBeLessThan(60);
    const all = search({ ...base, mode: 'ivf', nprobe: 6 });
    expect(all.recallVsExact).toBe(1);
    expect(all.results.map((x) => x.id)).toEqual(all.exact.map((x) => x.id));
  });
  it('sem normalizar, produto interno e cosseno divergem', () => {
    const cos = search({ ...base, mode: 'brute', normalized: false }).results.map((x) => x.id);
    const dp = search({ ...base, mode: 'brute', metric: 'dot', normalized: false }).results.map(
      (x) => x.id,
    );
    expect(dp).not.toEqual(cos);
  });
  it('normalizados, produto interno e cosseno concordam', () => {
    const cos = search({ ...base, mode: 'brute' }).results.map((x) => x.id);
    const dp = search({ ...base, mode: 'brute', metric: 'dot' }).results.map((x) => x.id);
    expect(dp).toEqual(cos);
  });
  it('corpusVectors é determinístico', () => {
    expect(corpusVectors(false)[3]!.vector).toEqual(corpusVectors(false)[3]!.vector);
  });
});

import { evalChunking, hitRate, segments } from './chunklab';
describe('chunklab', () => {
  it('segments reconstroem o texto e marcam overlap', () => {
    const cs = chunkFixed(CHUNKING_TEXT, 150, 30);
    const segs = segments(CHUNKING_TEXT, cs);
    expect(segs.map((s) => s.text).join('')).toBe(CHUNKING_TEXT);
    expect(segs.some((s) => s.covers.length > 1)).toBe(true);
  });
  it('configuração fina e fixa perde frases; recursiva razoável responde as 4 perguntas', () => {
    expect(hitRate('fixed', 80, 0).hits).toBeLessThan(hitRate('recursive', 300, 0).hits);
    expect(hitRate('recursive', 300, 0).hits).toBe(4);
  });
  it('avalia uma pergunta', () => {
    const e = evalChunking('recursive', 300, 0, CHUNK_QUESTIONS[1]!);
    expect(e.contains).toBe(true);
    expect(e.avgTokens).toBeGreaterThan(0);
  });
});

import { runBench } from './evalbench';
describe('evalbench', () => {
  const cfg = { ...DEFAULT_RAG, retriever: 'hybrid' as const, topK: 3 };
  it('mede precision@k, recall@k e fidelidade em 8 perguntas', () => {
    const b = runBench(cfg);
    expect(b.rows).toHaveLength(8);
    expect(b.recall).toBeGreaterThanOrEqual(0.75);
    expect(b.precision).toBeGreaterThan(0.2);
    expect(b.precision).toBeLessThan(b.recall);
    expect(b.faithfulness).toBeGreaterThan(0.9);
  });
  it('k=1 aumenta precisão e reduz revocação (trade-off)', () => {
    const a = runBench({ ...cfg, topK: 1 });
    const c = runBench({ ...cfg, topK: 6 });
    expect(a.precision).toBeGreaterThan(c.precision);
    expect(a.recall).toBeLessThanOrEqual(c.recall);
  });
  it('gerador que inventa derruba a fidelidade sem mudar a recuperação', () => {
    const fiel = runBench(cfg, 'fiel');
    const inv = runBench(cfg, 'inventa');
    expect(inv.faithfulness).toBeLessThan(fiel.faithfulness - 0.3);
    expect(inv.precision).toBe(fiel.precision);
  });
});

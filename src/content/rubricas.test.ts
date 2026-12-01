import { describe, expect, it } from 'vitest';
import { evaluateRubric, isPassing } from '@/engine/evaluate';
import type { DiagnosticItem } from '@/engine/types';
import { curriculum } from './index';

/** Todos os itens de resposta livre do currículo, por id. */
const livres = new Map<string, Extract<DiagnosticItem, { kind: 'free' }>>();
for (const c of curriculum.concepts) {
  const todos: DiagnosticItem[] = [
    ...c.diagnostic,
    ...c.lesson.flatMap((s) => (s.kind === 'check' ? [s.item] : [])),
    ...c.practice.flatMap((p) => (p.item.kind === 'lab' ? [] : [p.item])),
  ];
  for (const i of todos) if (i.kind === 'free') livres.set(i.id, i);
}

/**
 * Respostas escritas por uma pessoa: OK = correta (mesmo com palavras diferentes das keywords),
 * NO = errada ou só com a palavra-chave. A rubrica precisa acertar todas.
 */
const AMOSTRAS: [string, 'OK' | 'NO', string][] = [
  [
    'tok-d4',
    'OK',
    'Um token é um pedaço de texto, como parte de uma palavra, e nem sempre corresponde a uma palavra inteira.',
  ],
  [
    'tok-d4',
    'OK',
    'Token é a unidade básica que o modelo lê: pode ser uma sílaba, um símbolo ou uma palavra curta; palavras longas são divididas em vários.',
  ],
  ['tok-d4', 'OK', 'Não é igual a uma palavra: é um fragmento do texto definido pelo tokenizador.'],
  ['tok-d4', 'NO', 'Um token é sempre uma palavra inteira, igual a uma palavra.'],
  [
    'tok-d4',
    'NO',
    'Token é uma instrução que não tem nada a ver com texto; é o mesmo que palavra.',
  ],
  [
    'emb-d4',
    'OK',
    'Cada texto vira um vetor de números e textos com significado parecido ficam próximos, mesmo sem usar as mesmas palavras.',
  ],
  [
    'emb-d4',
    'OK',
    'Porque o embedding representa o sentido como coordenadas; frases com a mesma ideia ficam perto no espaço.',
  ],
  [
    'emb-d4',
    'OK',
    'Os textos são transformados em vetores e a proximidade reflete a semântica, não a grafia.',
  ],
  ['emb-d4', 'NO', 'Porque ela procura as mesmas palavras nos textos.'],
  [
    'emb-d4',
    'NO',
    'Embedding é um vetor que guarda o texto comprimido como um zip, por isso acha os parecidos.',
  ],
  [
    'sim-d4',
    'OK',
    'O cosseno compara só o ângulo entre os vetores e desconsidera o tamanho deles, então textos longos e curtos sobre o mesmo assunto continuam parecidos.',
  ],
  ['sim-d4', 'OK', 'Porque olha a direção dos vetores e não a magnitude.'],
  ['sim-d4', 'NO', 'Porque normalmente o cosseno é mais rápido e olha a direção.'],
  ['sim-d4', 'NO', 'Porque o cosseno é a distância em linha reta entre as pontas, o que é melhor.'],
  [
    'bv-d4',
    'OK',
    'O IVF agrupa os vetores em clusters e, na consulta, só procura nos clusters mais perto da consulta em vez de comparar com todos.',
  ],
  [
    'bv-d4',
    'OK',
    'Divide a base em partições com centroides; a busca visita apenas algumas partições.',
  ],
  [
    'bv-d4',
    'OK',
    'Ele separa os vetores em grupos e compara a consulta só com os vetores dos grupos mais próximos.',
  ],
  ['bv-d4', 'NO', 'O IVF compara a consulta com todos os vetores, um por um, sem pular nenhum.'],
  [
    'ch-d4',
    'OK',
    'Tamanho fixo é simples e dá chunks uniformes; por sentença nunca corta uma frase no meio e mantém a ideia completa.',
  ],
  [
    'ch-d4',
    'OK',
    'O fixo é fácil de implementar e previsível, já o por frase respeita os limites naturais do texto.',
  ],
  ['ch-d4', 'NO', 'Tamanho fixo e por sentença.'],
  ['ch-d4', 'NO', 'Os dois dividem o texto em chunks.'],
  [
    'rag-d4',
    'OK',
    'Porque o modelo responde com base em trechos recuperados dos documentos, em vez de depender só da memória do treino.',
  ],
  [
    'rag-d4',
    'OK',
    'O RAG coloca no prompt as informações reais da fonte, então a resposta se apoia nelas e o modelo inventa menos.',
  ],
  [
    'rag-d4',
    'NO',
    'O RAG treina o modelo de novo com os documentos (fine-tuning), por isso ele não alucina mais.',
  ],
  ['rag-d4', 'NO', 'Porque usa uma busca e uma base de dados.'],
  [
    'rag-c-naosei',
    'OK',
    'Sem essa saída, quando a busca não traz a resposta, o modelo inventa algo de memória em vez de admitir que o contexto recuperado não cobre a pergunta.',
  ],
  [
    'rag-c-naosei',
    'OK',
    'Para ele não alucinar: se os documentos recuperados não têm a informação, é melhor avisar do que chutar.',
  ],
  ['rag-c-naosei', 'NO', 'Para a resposta ficar mais educada e curta.'],
  ['rag-c-naosei', 'NO', 'Porque assim o modelo nunca erra.'],
  [
    'rag-p5',
    'OK',
    'Dividir os PDFs e gerar os embeddings é indexação: deve rodar uma vez, ou quando os documentos mudarem. Fazer isso a cada pergunta é lento e caro; na consulta basta o embedding da pergunta.',
  ],
  [
    'rag-p5',
    'OK',
    'Os vetores dos documentos deveriam ser calculados antes e guardados no banco; recalcular tudo por pergunta desperdiça tempo e custo.',
  ],
  ['rag-p5', 'NO', 'O problema é que ele usa PDF; deveria usar texto puro.'],
  ['rag-p5', 'NO', 'Está certo, sempre é bom ter os dados atualizados.'],
  [
    'rr-d4',
    'OK',
    'O reranker é mais caro e lento, então só roda nos poucos candidatos que a primeira busca trouxe.',
  ],
  [
    'rr-d4',
    'OK',
    'Rodar em toda a base seria pesado demais; a busca inicial reduz o conjunto e o reranker refina o topo.',
  ],
  ['rr-d4', 'NO', 'Porque o reranker é barato e rápido e roda em todos.'],
  [
    'ar-d4',
    'OK',
    'Se só olhar a resposta final não dá para saber se o erro veio da busca ou do modelo; separando dá para isolar a etapa com problema, e uma busca ruim limita a resposta.',
  ],
  [
    'ar-d4',
    'OK',
    'Porque assim descubro onde está a falha: se o trecho certo não chegou ao modelo, nenhum gerador acerta.',
  ],
  ['ar-d4', 'NO', 'Avaliar separadamente a recuperação é ruim.'],
  ['ag-d4', 'OK', 'Para evitar que o agente fique num laço infinito, gastando tokens e dinheiro.'],
  ['ag-d4', 'OK', 'Sem limite ele pode entrar em ciclo para sempre e o custo explode.'],
  ['ag-d4', 'NO', 'Porque o agente é rápido.'],
  [
    'aa-d4',
    'OK',
    'Ele pode acertar por sorte e ter usado ferramentas erradas ou gasto muito; é preciso olhar a trajetória.',
  ],
  [
    'aa-d4',
    'OK',
    'A resposta certa pode esconder um caminho ineficiente ou ações perigosas, então avalio também os passos.',
  ],
  ['aa-d4', 'NO', 'Porque a resposta final é suficiente, o agente é ferramenta.'],
  [
    'tok-p2',
    'OK',
    'O contrato excede a janela de 32 mil tokens, então divido em partes e busco só os trechos relevantes.',
  ],
  [
    'tok-p2',
    'OK',
    'Não cabe no contexto do modelo; é preciso resumir ou usar RAG para trazer só as passagens importantes.',
  ],
  ['tok-p2', 'NO', 'Cole o contrato inteiro mesmo e use um resumo do contexto.'],
  [
    'emb-p2',
    'OK',
    'As palavras são diferentes (prazo vs tempo limite), mas o sentido é o mesmo; os vetores ficam próximos, enquanto a busca exata não casa os termos.',
  ],
  [
    'emb-p2',
    'OK',
    'Embeddings colocam as duas frases perto no espaço vetorial porque significam a mesma coisa; busca literal não acharia sinônimos.',
  ],
  [
    'sim-p2',
    'OK',
    'O cosseno é 1: (6,8) é o dobro de (3,4), então são proporcionais e apontam na mesma direção.',
  ],
  ['sim-p2', 'OK', 'cos = (18+32)/(5*10) = 1, vetores paralelos, um é o dobro do outro.'],
  ['sim-p2', 'NO', 'O cosseno é 0, são perpendiculares.'],
  [
    'ar-p2',
    'OK',
    'A recuperação está boa (recall alto, 9 de 10), mas a fidelidade é baixa: o modelo contradiz o contexto. Eu ajustaria o prompt para responder somente com base nos trechos.',
  ],
  ['ar-p2', 'NO', 'A recuperação está ruim e o modelo é bom; trocaria o retriever.'],
  ['ar-p2', 'NO', 'Busca top-3 e modelo contradiz.'],
  [
    'aa-p2',
    'OK',
    'Mediria se escolheu a ferramenta certa com argumentos válidos antes de cancelar, e o custo em passos e tempo por execução.',
  ],
  ['aa-p2', 'NO', 'Mediria se respondeu rápido e se o texto está bonito.'],
  ['aa-p2', 'NO', 'Agente de suporte que pode cancelar entregas.'],
];

describe('rubricas do currículo', () => {
  it('cobrem todos os itens livres', () => {
    for (const [id] of AMOSTRAS) expect(livres.has(id), id).toBe(true);
    for (const id of livres.keys())
      expect(
        AMOSTRAS.some(([x]) => x === id),
        `sem amostra: ${id}`,
      ).toBe(true);
  });
  for (const [id, esperado, resposta] of AMOSTRAS) {
    it(`${id} ${esperado === 'OK' ? 'aceita' : 'recusa'}: ${resposta.slice(0, 60)}`, () => {
      const e = evaluateRubric(resposta, livres.get(id)!.rubric);
      expect(isPassing(e)).toBe(esperado === 'OK');
    });
  }
  it('repetir o enunciado não aprova (e quase não cumpre critério)', () => {
    for (const [id, item] of livres) {
      const e = evaluateRubric(item.prompt, item.rubric);
      expect(isPassing(e), `${id}: o enunciado aprova a si mesmo`).toBe(false);
      expect(
        e.met.length,
        `${id}: critérios cumpridos só com o enunciado: ${e.met.join(' | ')}`,
      ).toBeLessThanOrEqual(item.rubric.criteria.length >= 3 ? 1 : 0);
    }
  });
  it('texto vazio e "não sei" não pontuam', () => {
    for (const [id, item] of livres) {
      expect(evaluateRubric('', item.rubric).score, id).toBe(0);
      expect(isPassing(evaluateRubric('não sei', item.rubric)), id).toBe(false);
    }
  });
});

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
    'emb-d4',
    'OK',
    'Embeddings capturam o significado, não o termo exato, então um código de produto ou sigla rara pode ficar longe do que deveria. Combino com busca lexical (BM25) numa busca híbrida.',
  ],
  [
    'emb-d4',
    'OK',
    'O vetor representa o sentido aproximado do texto; um identificador exato como um SKU não tem sentido semântico para o modelo. Eu usaria também uma busca por palavras-chave e juntaria os resultados.',
  ],
  ['emb-d4', 'NO', 'Falha porque o modelo de embeddings é pequeno; basta usar um maior.'],
  [
    'emb-d4',
    'NO',
    'Embeddings comparam significado, então funcionam bem para qualquer termo exato.',
  ],
  [
    'sim-d4',
    'OK',
    'Cada modelo gera uma distribuição de scores diferente (alguns concentram tudo entre 0,7 e 0,9), então 0,8 muda de significado; escolho o limiar medindo precisão e recall num conjunto rotulado dos meus dados.',
  ],
  [
    'sim-d4',
    'OK',
    'A escala varia entre modelos, por causa da anisotropia do espaço; calibro o limiar com uma amostra avaliada dos meus próprios documentos.',
  ],
  ['sim-d4', 'NO', 'O limiar 0,8 vale para qualquer modelo porque o cosseno vai de -1 a 1.'],
  ['sim-d4', 'NO', 'Cada modelo é diferente, então escolho qualquer valor.'],
  [
    'ctx-d4',
    'OK',
    'O prefixo estável (instruções) vai primeiro para o cache reaproveitar; o conteúdo variável, como documentos e a pergunta, vai no final. Informação no meio do contexto é mais ignorada, então o que importa fica nas pontas.',
  ],
  [
    'ctx-d4',
    'OK',
    'Instruções fixas no começo para o cache de prefixo funcionar, depois os trechos recuperados e por último a pergunta do usuário. Posição importa: o modelo perde o que está no meio, então coloco o essencial no início e no fim.',
  ],
  ['ctx-d4', 'NO', 'A ordem não importa, o modelo lê tudo igual.'],
  ['ctx-d4', 'NO', 'Coloco a pergunta primeiro e depois os documentos, cache não importa.'],
  [
    'ctx-d4',
    'NO',
    'Só importa o tamanho total, não a ordem: o cache e a atenção tratam todos os tokens igual.',
  ],
  [
    'ctx-p2',
    'OK',
    'Resumo e compacto os resultados antigos de testes e leituras, mantendo as decisões, as restrições do usuário e o estado atual; o que for volumoso guardo em notas externas e recupero sob demanda.',
  ],
  [
    'ctx-p2',
    'OK',
    'Poda as saídas antigas do histórico (só deixo o essencial), preservo requisitos e erros em aberto, e delego investigações longas para um subagente que devolve só um resumo, consultável depois.',
  ],
  ['ctx-p2', 'NO', 'Uso um modelo com janela maior e deixo tudo no contexto.'],
  ['ctx-p2', 'NO', 'Apago o histórico todo a cada passo e recomeço do zero.'],
  [
    'tok-d4',
    'OK',
    'Cada modelo treina o seu próprio tokenizador, com vocabulário diferente, então o mesmo texto vira mais ou menos tokens. Na prática o custo e o limite de contexto mudam, e preciso contar com o tokenizador do modelo que vou usar.',
  ],
  [
    'tok-d4',
    'OK',
    'Os vocabulários BPE variam entre modelos; por isso a estimativa de custo precisa ser feita com o contador oficial de cada provedor, senão estoura o orçamento de contexto.',
  ],
  [
    'tok-d4',
    'OK',
    'Tokenizadores diferentes quebram o texto de jeitos distintos, então a mesma frase pode ocupar mais tokens num modelo, gastando mais dinheiro e janela; vale medir com a biblioteca do próprio modelo.',
  ],
  ['tok-d4', 'NO', 'Todos os modelos usam o mesmo tokenizador, então a contagem é igual.'],
  ['tok-d4', 'NO', 'O custo e o limite de contexto dependem do tamanho do arquivo em megabytes.'],
  [
    'tok-p2',
    'OK',
    'Não cabe: 120 mil excede a janela de 32 mil, e ainda preciso reservar parte da janela para a resposta de 4 mil. Divido em chunks e uso RAG para trazer só os trechos relevantes.',
  ],
  [
    'tok-p2',
    'OK',
    'O contrato estoura o limite; entrada e saída dividem a janela, então sobram ~28 mil para o contexto. Eu resumiria por partes ou buscaria só as passagens relevantes.',
  ],
  ['tok-p2', 'NO', 'Cole o contrato inteiro mesmo e peça uma resposta curta.'],
  ['tok-p2', 'NO', 'Basta aumentar o max_tokens para o contrato caber.'],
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

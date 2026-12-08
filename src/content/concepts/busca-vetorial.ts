import { choice, concept, free, hintsFor, labTask, practiceChoice, practiceLab } from '../helpers';

// Lab de objetivo: achar um IVF que devolve exatamente os mesmos vizinhos da busca exata
// gastando no máximo 1/3 das comparações. O padrão (6 clusters, visita 1) acerta com 21: é preciso
// entender como nlist e nprobe trocam recall por custo.
const MAX_COMP = 20;
const task = labTask(
  'vector-search',
  `Busca por “Como preparar uma massa de bolo?”. No modo aproximado (IVF), encontre os mesmos 3 vizinhos da busca exata (recall 100%) fazendo no máximo ${MAX_COMP} comparações, um terço da base.`,
  (s) => {
    if (s.mode !== 'ivf')
      return { ok: false, hint: 'Troque o algoritmo para o modo aproximado (IVF).' };
    if (s.k !== 3) return { ok: false, hint: 'Mantenha k = 3.' };
    const recall = typeof s.recallVsExact === 'number' ? s.recallVsExact : 0;
    const comps = typeof s.comparisons === 'number' ? s.comparisons : Infinity;
    if (recall < 1)
      return {
        ok: false,
        hint: `Recall de ${Math.round(recall * 100)}%: algum vizinho verdadeiro ficou num cluster que não foi visitado. Visitar mais clusters ajuda, mas custa comparações.`,
      };
    if (comps > MAX_COMP)
      return {
        ok: false,
        hint: `Recall 100%, mas com ${comps} comparações. Mude quantos clusters a base tem: clusters maiores ou menores mudam o custo de cada visita.`,
      };
    return { ok: true };
  },
  { query: 'Como preparar uma massa de bolo?', k: 3, mode: 'brute' },
  'No IVF, o número de clusters (nlist) e de clusters visitados (nprobe) decidem a troca: menos comparações arriscam perder vizinhos; dá para achar um ponto com recall total e bem menos custo.',
);

export const buscaVetorial = concept({
  id: 'busca-vetorial',
  title: 'Busca vetorial (k-NN e ANN)',
  summary:
    'Achar os k vizinhos mais próximos: exato (compara tudo) ou aproximado (compara menos, pode errar).',
  prerequisites: ['similaridade-vetorial'],
  labId: 'vector-search',
  diagnostic: [
    choice(
      'bv-d1',
      'O que faz uma busca k-NN (k vizinhos mais próximos)?',
      [
        'Devolve os k vetores mais próximos da consulta',
        ['Devolve todos os vetores acima de uma nota fixa', 'k-NN = limiar'],
        ['Treina um modelo com k exemplos', 'k-NN = treino'],
        ['Divide a base em k partes iguais', 'k = número de partes'],
      ],
      0,
      'k-NN ordena por proximidade e devolve os k melhores, sempre k resultados (se houver).',
    ),
    choice(
      'bv-d2',
      'Numa busca exata (brute-force) com N vetores, quantas comparações são feitas por consulta?',
      [
        'N: compara com todos os vetores',
        ['log N', 'busca binária'],
        ['k', 'só os k resultados'],
        ['1', 'uma só'],
      ],
      0,
      'Brute-force compara a consulta com cada vetor: custo proporcional a N (e à dimensão). Fica lento com milhões de vetores.',
    ),
    choice(
      'bv-d3',
      'Qual é a troca feita por um índice aproximado (ANN), como o IVF?',
      [
        'Ganha velocidade, mas pode perder alguns vizinhos verdadeiros (recall < 100%)',
        ['Ganha precisão e velocidade ao mesmo tempo, sem custo', 'ANN é grátis'],
        ['Fica mais lento, mas é exato', 'ANN = exato'],
        ['Só funciona com poucas dimensões', 'dimensão baixa'],
      ],
      0,
      'ANN evita comparar tudo e aceita errar um pouco. Parâmetros como nprobe ajustam velocidade versus recall.',
    ),
    free('bv-d4', 'Explique como o IVF reduz o número de comparações.', {
      criteria: [
        {
          id: 'clusters',
          description: 'cita agrupamento em clusters/partições',
          keywords: [['cluster', 'grupo', 'particao', 'particoes', 'agrup', 'centroide']],
          weight: 1,
        },
        {
          id: 'subset',
          description: 'diz que busca só em alguns clusters próximos',
          keywords: [
            [
              'alguns',
              'poucos',
              'mais proximo',
              'mais perto',
              'apenas',
              'so nos',
              'so nas',
              'so procura',
              'so busca',
              'so compara',
              'somente',
              'nprobe',
              'nem todos',
              'nao todos',
            ],
          ],
          weight: 1,
        },
      ],
    }),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Com 1 milhão de vetores, uma busca exata compara a consulta com todos. Se dividirmos os vetores em 1.000 clusters e buscarmos só nos 10 mais próximos da consulta, quantas comparações sobram, aproximadamente?',
      options: [
        { id: 'a', text: 'Cerca de 10 mil (mais 1.000 centroides)' },
        { id: 'b', text: 'Cerca de 1 milhão, igual' },
        { id: 'c', text: 'Só 10' },
      ],
      reveal:
        'Cada cluster tem ~1.000 vetores; 10 clusters dão ~10 mil comparações, mais 1.000 para achar os clusters certos. Cerca de 100× menos que 1 milhão.',
    },
    {
      kind: 'explain',
      markdown:
        '**k-NN exato** compara a consulta com todos os vetores: certo, mas custo proporcional a N.\n\n**ANN** (busca aproximada) cria um índice para olhar só uma fração. No **IVF**, os vetores são agrupados por **k-means** em clusters; na consulta, achamos os clusters cujos centroides estão mais perto (**nprobe**) e comparamos só ali.\n\nA troca: menos comparações, mas se o vizinho verdadeiro estiver num cluster que não visitamos, ele é perdido. Aumentar nprobe melhora o **recall** e aumenta o custo.',
      altMarkdown:
        'É como procurar um livro numa biblioteca gigante. A busca exata olha prateleira por prateleira, livro por livro. O IVF primeiro pergunta “de qual seção é esse assunto?” e só olha as 2 ou 3 seções mais prováveis. É bem mais rápido, mas se o livro estava numa seção que você não visitou, você não o encontra.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'bv-c1',
        'Você aumentou o nprobe do IVF de 1 para 10. O que esperar?',
        [
          'Mais comparações e, em geral, melhor recall',
          ['Menos comparações e melhor recall', 'tudo melhora'],
          ['Menos comparações e pior recall', 'tudo piora'],
          ['Nenhuma mudança', 'nprobe não faz nada'],
        ],
        0,
        'Visitar mais clusters custa mais comparações, mas aumenta a chance de achar os vizinhos verdadeiros.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceLab(
        'bv-p1',
        labTask(
          'vector-search',
          'Uma busca por “Quem fez o gol decisivo no jogo?” precisa trazer os mesmos 5 resultados da busca exata, gastando menos comparações que ela.',
          (s) => {
            if (s.k !== 5) return { ok: false, hint: 'São 5 resultados.' };
            if (s.mode !== 'ivf')
              return { ok: false, hint: 'A busca exata compara com todos. Existe outro jeito?' };
            if (s.recallVsExact !== 1)
              return { ok: false, hint: 'Ainda falta algum dos 5 vizinhos verdadeiros.' };
            return typeof s.comparisons === 'number' && s.comparisons < 60
              ? { ok: true }
              : {
                  ok: false,
                  hint: 'Visitando todos os clusters, você voltou ao custo da busca exata.',
                };
          },
          { query: 'Quem fez o gol decisivo no jogo?', k: 5, mode: 'brute' },
          'Com k maior, a busca aproximada precisa visitar mais da base para não perder vizinhos: recall e custo andam juntos.',
        ),
        'Busca em catálogo de produtos',
        false,
      ),
      practiceChoice(
        choice(
          'bv-p2',
          'Contexto: base de 200 vetores num app pequeno de notas pessoais. Qual índice faz mais sentido?',
          [
            'Brute-force: com 200 vetores é rápido e exato; ANN só traria complexidade',
            ['IVF com muitos clusters, para ficar mais rápido', 'ANN sempre vale a pena'],
            ['Nenhum índice, não dá para buscar', 'precisa de índice'],
            ['Um índice por palavra', 'indice por palavra'],
          ],
          0,
          'Para bases pequenas a busca exata é suficiente. ANN compensa quando N é grande a ponto de a busca exata ficar lenta.',
        ),
        'App pessoal pequeno',
        true,
      ),
      practiceChoice(
        choice(
          'bv-p3',
          'Contexto: o time trocou a busca exata por IVF com nprobe = 1. A latência caiu bastante, mas usuários dizem que documentos óbvios deixaram de aparecer. Qual é o primeiro passo?',
          [
            'Medir o recall contra a busca exata num conjunto de consultas e subir o nprobe até o recall ficar aceitável, observando o custo',
            [
              'Trocar o modelo de embedding, pois os vetores devem estar ruins',
              'o culpado é o embedding',
            ],
            ['Voltar para a busca exata sem medir nada', 'ANN nunca presta'],
            [
              'Mostrar mais resultados ao usuário e esperar que o certo apareça',
              'aumentar k resolve',
            ],
          ],
          0,
          'Os vetores continuam os mesmos: o índice aproximado perdeu vizinhos que estavam em clusters não visitados. A troca entre recall e custo se calibra medindo o recall contra a busca exata e ajustando o nprobe.',
        ),
        'Busca em produção após trocar o índice',
        true,
      ),
    ],
    {
      'bv-p1': [
        'O que a busca exata faz que faz o custo dela crescer com a base inteira?',
        'Este problema usa: índice aproximado (IVF) e o parâmetro nprobe.',
        'Agrupar em clusters e visitar só alguns reduz comparações; recall = 1 exige visitar clusters suficientes sem voltar ao custo da busca exata.',
      ],
      'bv-p2': [
        'Quantos vetores existem e o que a busca exata custaria nessa escala?',
        'Este problema usa: quando vale (ou não) um índice ANN.',
        'Com poucas centenas de vetores a busca exata já é rápida e exata; ANN só adiciona complexidade e perda de recall.',
      ],
      'bv-p3': [
        'Os vetores mudaram ou só a forma de procurar entre eles?',
        'Este problema usa: recall do ANN contra a busca exata.',
        'Meça o recall contra a busca exata e ajuste o nprobe: mais clusters visitados, mais recall e mais custo.',
      ],
    },
  ),
});

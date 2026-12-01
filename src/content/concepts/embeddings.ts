import { choice, concept, free, labTask, practiceFree, practiceLab } from '../helpers';

const task = labTask(
  'embeddings',
  'No lab, digite uma frase qualquer e veja quais textos do corpus ficam mais próximos dela.',
  (s) => {
    const nearest = Array.isArray(s.nearest) ? s.nearest : [];
    return typeof s.text === 'string' && s.text.trim().length > 0 && nearest.length > 0
      ? { ok: true }
      : {
          ok: false,
          hint: 'Digite uma frase para o lab calcular o embedding e listar os vizinhos.',
        };
  },
  undefined,
  'Cada frase vira um vetor, e os vizinhos mais próximos no espaço são os textos mais parecidos com ela.',
);

export const embeddings = concept({
  id: 'embeddings',
  title: 'Embeddings',
  summary:
    'Um embedding é um vetor numérico que representa o significado de um texto: textos parecidos ficam próximos.',
  prerequisites: ['tokens-e-contexto'],
  labId: 'embeddings',
  diagnostic: [
    choice(
      'emb-d1',
      'O que é um embedding de texto?',
      [
        'Uma lista de números (vetor) que representa o significado do texto',
        ['Uma versão comprimida do arquivo, como um .zip', 'embedding = compressão'],
        ['Um resumo do texto escrito pelo modelo', 'embedding = resumo'],
        ['A contagem de palavras do texto', 'embedding = contagem'],
      ],
      0,
      'Embedding é um vetor de números (centenas ou milhares de dimensões) gerado por um modelo, de modo que textos com sentido parecido tenham vetores próximos.',
    ),
    choice(
      'emb-d2',
      '“carro” e “automóvel” compartilham pouquíssimas letras. Com bons embeddings, os vetores deles ficam…',
      [
        'distantes, pois as palavras são diferentes',
        'próximos, pois o significado é parecido',
        ['idênticos', 'sinônimos têm vetores idênticos'],
        ['impossíveis de comparar', 'só dá para comparar palavras iguais'],
      ],
      1,
      'O embedding captura significado, não ortografia. Sinônimos ficam próximos, mas raramente idênticos.',
    ),
    choice(
      'emb-d3',
      'Posso comparar o embedding de um texto gerado pelo modelo A com o de outro texto gerado pelo modelo B?',
      [
        ['Sim, todo embedding usa o mesmo espaço', 'espaço universal'],
        'Não: cada modelo define seu próprio espaço; compare só vetores do mesmo modelo',
        ['Sim, se tiverem o mesmo número de dimensões', 'mesma dimensão basta'],
        'Só se forem em inglês',
      ],
      1,
      'Os eixos de cada modelo não têm correspondência entre si. Mesmo com a mesma dimensão, os números não são comparáveis entre modelos.',
    ),
    free(
      'emb-d4',
      'Explique por que busca por embeddings acha textos relacionados mesmo quando as palavras são diferentes.',
      {
        criteria: [
          {
            id: 'vetor',
            description: 'menciona que textos viram vetores/números',
            keywords: [['vetor', 'vetores', 'numeros', 'coordenadas']],
            weight: 1,
          },
          {
            id: 'sentido',
            description: 'liga proximidade ao significado/sentido',
            keywords: [
              [
                'significado',
                'sentido',
                'semant',
                'parecid',
                'signific',
                'mesma ideia',
                'mesmo assunto',
              ],
            ],
            weight: 1,
          },
        ],
        misconceptions: [
          {
            pattern: ['mesmas palavras'],
            feedback:
              'Essa é a ideia da busca por palavras-chave. Embeddings comparam significado, não palavras idênticas.',
          },
          {
            pattern: ['comprim'],
            feedback:
              'Embedding não é compressão do texto: é um vetor que representa o significado, e não dá para reconstruir o texto a partir dele.',
          },
        ],
      },
    ),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Se você desenhasse as frases “Como redefinir minha senha?” e “Esqueci a senha de acesso” num mapa 2D de embeddings, onde elas ficariam?',
      options: [
        { id: 'a', text: 'Bem longe, pois usam palavras diferentes' },
        { id: 'b', text: 'Próximas, pois pedem a mesma coisa' },
        { id: 'c', text: 'No mesmo ponto exato' },
      ],
      reveal:
        'Ficam próximas: o modelo aprendeu que as duas expressam o mesmo pedido. Exatamente no mesmo ponto é improvável.',
    },
    {
      kind: 'explain',
      markdown:
        'Um **modelo de embeddings** transforma um texto em um **vetor** (por exemplo, 384 ou 1536 números). Ele foi treinado para que textos com **significado parecido** gerem vetores **próximos** no espaço.\n\nÉ isso que permite buscar por sentido: “redefinir senha” e “esqueci minha senha” ficam vizinhas, mesmo sem palavras em comum.',
      altMarkdown:
        'Imagine um mapa de uma cidade onde cada frase recebe um endereço. Frases sobre o mesmo assunto moram no mesmo bairro. O embedding é o endereço; “estar perto” significa “falar de coisa parecida”. Cada modelo desenha o seu próprio mapa, por isso endereços de mapas diferentes não se misturam.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'emb-c1',
        'Você trocou o modelo de embeddings da sua aplicação por outro, mas manteve os vetores antigos no banco. O que acontece com a busca?',
        [
          'Continua funcionando igual',
          'Fica incorreta: é preciso recalcular todos os vetores com o novo modelo',
          ['Funciona só para consultas curtas', 'tamanho da consulta'],
          ['Melhora automaticamente', 'melhora sozinha'],
        ],
        1,
        'Cada modelo tem seu espaço. Misturar vetores de modelos diferentes produz similaridades sem sentido; reindexe tudo.',
      ),
    },
  ],
  practice: [
    practiceLab(
      'emb-p1',
      labTask(
        'embeddings',
        'Digite uma pergunta sobre “devolver um produto” e observe qual texto do corpus fica mais perto.',
        (s) => {
          const nearest = Array.isArray(s.nearest) ? s.nearest : [];
          return typeof s.text === 'string' && s.text.trim().length > 3 && nearest.length > 0
            ? { ok: true }
            : { ok: false, hint: 'Escreva uma frase de pelo menos 4 caracteres.' };
        },
      ),
      'Atendimento ao cliente',
      false,
    ),
    practiceFree(
      free(
        'emb-p2',
        'Contexto: biblioteca jurídica. Um advogado busca “prazo para recorrer” e o documento relevante diz “tempo limite para apelação”. Por que embeddings ajudam aqui e uma busca por palavras exatas falharia?',
        {
          criteria: [
            {
              id: 'sinonimo',
              description: 'nota que as palavras diferem mas o sentido é o mesmo',
              keywords: [
                ['diferent', 'sinonim', 'outras palavras', 'nao tem', 'nao coincid'],
                [
                  'sentido',
                  'significado',
                  'signific',
                  'semant',
                  'mesma ideia',
                  'mesma coisa',
                  'mesmo assunto',
                ],
              ],
              weight: 1,
            },
            {
              id: 'proximidade',
              description: 'explica proximidade entre vetores',
              keywords: [
                ['proxim', 'perto', 'vizinh', 'similar'],
                ['vetor', 'embedding'],
              ],
              weight: 1,
            },
          ],
        },
      ),
      'Busca em documentos jurídicos',
      true,
    ),
  ],
});

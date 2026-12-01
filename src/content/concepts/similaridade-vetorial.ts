import { choice, concept, free, practiceChoice, practiceFree } from '../helpers';

export const similaridadeVetorial = concept({
  id: 'similaridade-vetorial',
  title: 'Similaridade vetorial',
  summary:
    'Cosseno, produto interno e distância euclidiana medem “proximidade” de formas diferentes.',
  prerequisites: ['embeddings'],
  diagnostic: [
    choice(
      'sim-d1',
      'O que a similaridade do cosseno mede entre dois vetores?',
      [
        'O ângulo entre eles (a direção), ignorando o comprimento',
        ['A distância em linha reta entre as pontas', 'cosseno = distância'],
        ['A soma dos elementos de cada vetor', 'cosseno = soma'],
        ['O número de dimensões em comum', 'cosseno = dimensões'],
      ],
      0,
      'Cosseno = produto interno dividido pelos comprimentos. Vale 1 para mesma direção, 0 para perpendiculares e −1 para opostos.',
    ),
    choice(
      'sim-d2',
      'Dois vetores têm cosseno 0,95. Isso significa que…',
      [
        'apontam quase na mesma direção, logo são muito parecidos',
        ['são 95% idênticos em cada número', 'cosseno é percentual de igualdade'],
        ['estão a 0,95 unidades de distância', 'cosseno é distância'],
        ['um é 95% maior que o outro', 'cosseno compara tamanhos'],
      ],
      0,
      'Cosseno perto de 1 indica direções quase iguais. Não é percentual de elementos iguais nem distância.',
    ),
    choice(
      'sim-d3',
      'Se todos os vetores estão normalizados (comprimento 1), qual afirmação é verdadeira?',
      [
        'Cosseno e produto interno dão o mesmo valor',
        ['Cosseno sempre vale 0', 'normalizar zera o cosseno'],
        ['A distância euclidiana deixa de existir', 'euclidiana some'],
        'Só a euclidiana funciona',
      ],
      0,
      'Com comprimento 1, o denominador do cosseno é 1, então cosseno = produto interno. A euclidiana também fica ordenada de forma equivalente.',
    ),
    free(
      'sim-d4',
      'Por que busca semântica costuma preferir cosseno a distância euclidiana crua?',
      {
        criteria: [
          {
            id: 'direcao',
            description: 'diz que cosseno olha a direção/ângulo',
            keywords: [['direcao', 'angulo', 'orientacao']],
            weight: 1,
          },
          {
            id: 'tamanho',
            description: 'diz que ignora o comprimento/magnitude',
            keywords: [
              ['comprimento', 'tamanho', 'magnitude', 'escala', 'modulo', 'desconsidera o quao'],
            ],
            weight: 1,
          },
        ],
      },
    ),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Os vetores A = (1, 1) e B = (10, 10) apontam para o mesmo lado, mas B é bem maior. Qual é o cosseno entre eles?',
      options: [
        { id: 'a', text: '1 (mesma direção)' },
        { id: 'b', text: '0,1' },
        { id: 'c', text: '10' },
      ],
      reveal:
        'O cosseno é 1: o tamanho não conta, só a direção. Já a distância euclidiana entre eles é grande (≈ 12,7).',
    },
    {
      kind: 'explain',
      markdown:
        'Três formas de comparar vetores:\n\n- **Produto interno:** soma dos produtos elemento a elemento. Cresce com o tamanho dos vetores.\n- **Cosseno:** produto interno ÷ (|a|·|b|). Mede só o **ângulo**: de −1 a 1.\n- **Euclidiana:** distância em linha reta. **Menor** é mais parecido (as outras: maior é mais parecido).\n\nCom vetores **normalizados** (comprimento 1), cosseno e produto interno coincidem.',
      altMarkdown:
        'Imagine duas setas saindo da origem. O **cosseno** pergunta “elas apontam para o mesmo lado?”. A **euclidiana** pergunta “as pontas estão perto?”. O **produto interno** mistura as duas coisas: aponta junto E é comprida. Em embeddings normalizados todas as setas têm o mesmo comprimento, então as três respostas ordenam os vizinhos do mesmo jeito.',
    },
    {
      kind: 'check',
      item: choice(
        'sim-c1',
        'Seu banco devolve “distância euclidiana = 0,2” para o documento X e “0,9” para o Y. Qual é mais parecido com a consulta?',
        [
          'X, pois distância menor significa mais parecido',
          ['Y, pois o número é maior', 'maior é melhor sempre'],
          ['Não dá para dizer', 'métrica ambígua'],
          ['Os dois igualmente', 'igual'],
        ],
        0,
        'Distância: menor é mais próximo. Com similaridade (cosseno, produto interno) é o contrário: maior é mais próximo.',
      ),
    },
  ],
  practice: [
    practiceChoice(
      choice(
        'sim-p1',
        'Contexto: recomendação de músicas. Os vetores têm comprimentos muito diferentes (músicas populares têm vetor “maior”). Você quer comparar gosto, não popularidade. Qual métrica escolher?',
        [
          'Cosseno, pois ignora o comprimento',
          [
            'Produto interno cru, pois favorece o que é popular, o que é desejável aqui',
            'popularidade = gosto',
          ],
          ['Distância euclidiana cru, pois funciona sempre', 'euclidiana é universal'],
          ['Qualquer uma, dá o mesmo', 'todas iguais'],
        ],
        0,
        'O cosseno remove o efeito do comprimento. Produto interno e euclidiana crus misturam popularidade na comparação.',
      ),
      'Recomendação de músicas',
      false,
    ),
    practiceFree(
      free(
        'sim-p2',
        'Contexto: detecção de fraude. Duas transações têm vetores (3, 4) e (6, 8). Calcule ou explique o cosseno entre elas e diga o que isso indica.',
        {
          criteria: [
            {
              id: 'um',
              description: 'conclui que o cosseno é 1 (mesma direção)',
              keywords: [['= 1', 'e 1', 'vale 1', 'igual a 1', 'mesma direcao', 'paralel']],
              weight: 1,
            },
            {
              id: 'prop',
              description: 'nota que um vetor é o dobro do outro (proporcionais)',
              keywords: [
                ['dobro', 'proporcion', 'multiplo', 'mesmo sentido', 'mesma direcao', 'paralel'],
              ],
              weight: 1,
            },
          ],
        },
      ),
      'Detecção de fraude',
      true,
    ),
  ],
});

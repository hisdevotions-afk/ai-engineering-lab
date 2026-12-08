import {
  choice,
  concept,
  free,
  labTask,
  practiceChoice,
  practiceFree,
  practiceLab,
} from '../helpers';

const labCabe = labTask(
  'context-budget',
  'Uma conversa de 20 turnos reenvia o histórico inteiro e estoura a janela de 8.000 tokens. Faça a requisição caber, mantendo 3 trechos recuperados, pelo menos 1.000 tokens para a resposta e as restrições do usuário preservadas.',
  (s) => {
    if (s.fits !== true)
      return {
        ok: false,
        hint: 'Ainda estoura. O que mais cresce é o histórico: troque “Tudo” por uma estratégia que envie menos turnos.',
      };
    if (s.constraintsKept !== true)
      return {
        ok: false,
        hint: 'Coube, mas o corte levou as exigências do usuário. Fixe as restrições no prompt.',
      };
    if (Number(s.docs) < 3 || Number(s.maxOut) < 1000)
      return {
        ok: false,
        hint: 'Coube cortando o que não podia: mantenha 3 trechos e pelo menos 1.000 tokens de saída.',
      };
    return { ok: true };
  },
  { window: 8000, maxOut: 1500, turns: 20, docs: 3, strategy: 'full', pinned: false },
  'Entrada e saída reservada dividem a janela; resumir ou cortar o histórico faz caber, e fixar as restrições evita perder o que o usuário exigiu.',
);

const rubricDef = {
  criteria: [
    {
      id: 'tokenizador',
      description: 'diz que cada modelo tem seu próprio tokenizador/vocabulário',
      keywords: [
        ['tokenizador', 'tokenizer', 'vocabulario', 'bpe', 'encoding'],
        ['proprio', 'cada', 'diferent', 'distint', 'treinad', 'varia', 'outro'],
      ],
      weight: 1,
    },
    {
      id: 'consequencia',
      description: 'liga isso a custo, orçamento ou limite e a contar com o tokenizador certo',
      keywords: [
        ['custo', 'limite', 'janela', 'orcamento', 'dinheiro', 'preco', 'cobranc', 'gast'],
        ['contar', 'medir', 'estimar', 'estimativa', 'margem', 'oficial', 'biblioteca', 'api'],
      ],
      weight: 1,
    },
  ],
  misconceptions: [
    {
      pattern: ['todos', 'mesmo tokenizador'],
      feedback:
        'Cada família de modelos treina o seu vocabulário. A mesma frase vira contagens diferentes em modelos diferentes.',
    },
  ],
};

const labSaida = labTask(
  'context-budget',
  'Um assistente de contratos trabalha com 8 trechos recuperados, janela de 12.000 tokens e histórico completo de 10 turnos. Reserve pelo menos 3.000 tokens para a resposta e faça a requisição caber sem apagar as restrições do usuário.',
  (s) => {
    if (s.fits !== true)
      return {
        ok: false,
        hint: 'Estoura: some instruções, histórico, trechos e a saída reservada. Qual parte você pode enxugar sem perder o que importa?',
      };
    if (Number(s.maxOut) < 3000)
      return { ok: false, hint: 'Coube encolhendo a resposta. A saída precisa de 3.000 tokens.' };
    if (s.constraintsKept !== true)
      return { ok: false, hint: 'As restrições do usuário foram perdidas no corte.' };
    if (Number(s.turns) < 10) return { ok: false, hint: 'Mantenha os 10 turnos de conversa.' };
    return { ok: true };
  },
  { window: 12000, maxOut: 3000, turns: 10, docs: 8, strategy: 'full', pinned: false },
  'Quando o orçamento estoura, escolha o que enxugar: histórico e número de trechos cedem; a saída reservada e as restrições do usuário não.',
);

export const tokensEContexto = concept({
  id: 'tokens-e-contexto',
  title: 'Tokens e janela de contexto',
  summary:
    'Tokenização por subpalavras (BPE), contagem por modelo, orçamento de entrada e saída e como o histórico reenviado faz o custo crescer.',
  labId: 'context-budget',
  diagnostic: [
    choice(
      'tok-d1',
      'Seu app em português estima o custo de entrada com “caracteres ÷ 4” e a fatura real vem uns 30% acima. A causa mais provável é…',
      [
        ['O provedor aplica uma sobretaxa por idioma', 'sobretaxa por idioma'],
        'O tokenizador foi treinado com corpus majoritariamente inglês e fragmenta português em mais tokens; “÷ 4” é uma regra do inglês',
        ['“÷ 4” vale para qualquer idioma; o erro está na API', 'regra universal de 4 caracteres'],
        ['O tokenizador conta palavras, e português tem palavras mais longas', 'token = palavra'],
      ],
      1,
      'O vocabulário BPE reflete o corpus de treino. Em inglês dá cerca de 4 caracteres por token; em português costuma ser perto de 3, então a mesma contagem de caracteres vira mais tokens e mais custo.',
    ),
    choice(
      'tok-d2',
      'A janela é de 128 mil tokens. Você envia 120 mil de entrada e configura max_tokens = 16 mil. O que esperar?',
      [
        ['Funciona: só a entrada conta para a janela', 'janela só vale para a entrada'],
        ['Funciona: a saída tem uma janela separada', 'saída tem janela própria'],
        'Na maioria das APIs, é recusado ou a saída é limitada: entrada mais saída reservada precisam caber (136 mil > 128 mil)',
        [
          'O modelo descarta sozinho o início do prompt para caber',
          'truncamento automático do prompt',
        ],
      ],
      2,
      'Entrada e saída dividem a mesma janela, e o max_tokens é uma reserva para a saída. 120 mil + 16 mil passa de 128 mil.',
    ),
    choice(
      'tok-d3',
      'Um modelo com raciocínio estendido devolve a resposta cortada, mas o texto visível tem só 300 tokens e o max_tokens era 2.000. Qual é a explicação mais plausível?',
      [
        'Os tokens de raciocínio contam como saída e consumiram o orçamento antes da resposta terminar',
        ['O texto visível foi truncado por segurança', 'corte por filtro de segurança'],
        ['Os tokens de raciocínio ficam numa janela separada e gratuita', 'raciocínio não conta'],
        ['O tokenizador dobra a contagem de saída para idiomas latinos', 'saída dobra no idioma'],
      ],
      0,
      'O raciocínio é gerado como token de saída. Ele conta no max_tokens e na fatura, e pode esgotar o orçamento antes do fim da resposta.',
    ),
    free(
      'tok-d4',
      'Explique por que o mesmo texto vira quantidades diferentes de tokens em modelos diferentes e qual a consequência prática para custo ou limite de contexto.',
      rubricDef,
    ),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Você chama uma API com janela de 8.000 tokens, entrada de 7.800 e max_tokens = 1.000. Antes de ler: o que você espera que aconteça?',
      options: [
        { id: 'a', text: 'Roda normal e a resposta sai com até 1.000 tokens' },
        { id: 'b', text: 'A API recusa ou limita a saída, porque 7.800 + 1.000 passa de 8.000' },
        { id: 'c', text: 'A janela se expande para acomodar a reserva' },
      ],
      reveal:
        'O orçamento é entrada mais saída reservada, e 8.800 não cabe em 8.000. Dependendo da API, a chamada é recusada ou a saída é reduzida. Esta lição monta, passo a passo, o raciocínio que leva a esse orçamento.',
    },
    {
      kind: 'explain',
      markdown:
        'O modelo nunca vê letras nem palavras: vê **ids de tokens**. O tokenizador (em geral **BPE**) parte de bytes ou caracteres e funde, repetidamente, os pares mais frequentes do corpus de treino até chegar a um **vocabulário fixo** de dezenas de milhares de entradas. Depois do treino, esse vocabulário não muda.\n\nO efeito prático é que “casa” cabe em 1 token, enquanto números longos, código, URLs e palavras raras viram vários. Tarefas que dependem de letras, como contar caracteres ou inverter uma palavra, ficam difíceis porque a unidade que o modelo enxerga é a subpalavra.',
      altMarkdown:
        'Pense no vocabulário como um conjunto fixo de peças. Sequências muito frequentes no treino viram uma peça só; sequências raras são montadas com várias peças pequenas. O modelo opera sobre as peças, nunca sobre as letras dentro de cada uma. Por isso “quantos r tem em strawberry” é uma pergunta sobre algo que ele não enxerga diretamente.',
    },
    {
      kind: 'check',
      item: choice(
        'tok-c1',
        'Um modelo resume bem um artigo de 3 mil palavras, mas erra ao contar quantos “r” há em “strawberry”. Qual é a melhor explicação?',
        [
          ['Ele tem poucos parâmetros para tarefas simples', 'erro por falta de capacidade'],
          'Ele opera sobre subpalavras, não sobre letras; a contagem de letras exige olhar dentro do token',
          ['Ele só foi treinado em inglês e “strawberry” é rara', 'palavra rara demais'],
          ['Contar é aritmética, e modelos de linguagem não fazem aritmética', 'LLM não faz conta'],
        ],
        1,
        'A unidade de entrada é o token. Resumir usa significado, que está nos tokens. Contar letras depende de uma estrutura que o tokenizador escondeu.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'Como o vocabulário vem do corpus de treino, **cada família de modelos tem o seu**. A mesma frase gera contagens diferentes entre provedores, e o idioma pesa: em inglês dá cerca de 4 caracteres por token, em português perto de 3, em código e em idiomas pouco representados costuma ser pior.\n\nPor isso a contagem para custo e limite deve usar o **contador do provedor** (ou uma biblioteca equivalente ao modelo exato) e, quando só há estimativa, uma **margem de segurança**. “Caracteres ÷ 4” é uma regra do inglês, não uma constante.',
      altMarkdown:
        'Dois tokenizadores são como dois dicionários de abreviações montados por equipes diferentes: as abreviações mais úteis para uma equipe não são as mesmas da outra. Medir o texto com o dicionário errado dá um número que parece razoável e erra o orçamento. Meça sempre com o dicionário do modelo que vai ler o texto.',
    },
    {
      kind: 'check',
      item: choice(
        'tok-c2',
        'Um documento em português tem 30.000 caracteres (≈ 3 caracteres por token). A janela é de 8.000 tokens; você precisa reservar 2.000 para a resposta e 500 para as instruções. Cabe?',
        [
          ['Cabe: 30.000 ÷ 4 = 7.500 tokens', 'aplicou a regra do inglês'],
          ['Cabe, porque a resposta não conta na janela', 'saída fora da janela'],
          'Não cabe: o documento tem ≈ 10.000 tokens e só restam 5.500 disponíveis',
          ['Cabe se eu enviar o texto em maiúsculas', 'caixa muda a contagem'],
        ],
        2,
        '30.000 ÷ 3 = 10.000 tokens. A janela de 8.000 menos 2.000 de saída e 500 de instruções deixa 5.500 para o documento, então é preciso dividir ou buscar trechos.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'A **janela de contexto** é o teto de tokens por chamada e cobre tudo: instruções, histórico, documentos, ferramentas, **raciocínio** e a **saída**. Reservar saída com `max_tokens` é parte do orçamento.\n\nE o custo não é só o teto. Uma API sem estado exige que você **reenvie o histórico inteiro a cada turno**, e todos esses tokens de entrada são cobrados de novo. Se cada turno acrescenta *k* tokens, o total de entrada em *N* turnos é *k·N(N+1)/2*: cresce de forma **quadrática** com a conversa, e a saída costuma custar mais por token que a entrada.',
      altMarkdown:
        'Imagine reler o livro inteiro desde a primeira página toda vez que quiser escrever uma nova linha. A linha nova é barata; a releitura é o que pesa, e cresce a cada linha. O histórico reenviado a cada turno é essa releitura: o último turno custa muito mais do que o primeiro, e a conta total cresce com o quadrado do número de turnos.',
    },
    {
      kind: 'check',
      item: choice(
        'tok-c3',
        'Um chatbot reenvia o histórico completo a cada turno e cada turno acrescenta 500 tokens. Em 20 turnos, quantos tokens de entrada são cobrados no total?',
        [
          ['≈ 10.000: 20 turnos × 500 tokens', 'custo linear no número de turnos'],
          ['≈ 500: só o turno atual é cobrado', 'só o último turno conta'],
          '≈ 105.000: 500 × (1 + 2 + … + 20), pois cada turno reenvia tudo o que veio antes',
          [
            '≈ 20.000: 500 de entrada mais 500 de saída por turno',
            'soma simples de entrada e saída',
          ],
        ],
        2,
        'Turno n envia 500·n tokens. A soma de 1 a 20 é 210, e 500 × 210 = 105.000. O custo cresce com N², por isso resumir ou truncar o histórico e usar cache de prefixo importa.',
      ),
    },
    { kind: 'lab', task: labCabe },
  ],
  practice: [
    practiceChoice(
      choice(
        'tok-p1',
        'Contexto: chatbot de suporte em português, com instruções fixas de 6 mil tokens e histórico que cresce a cada turno. A conta está alta. Qual combinação ataca a causa?',
        [
          ['Pedir ao modelo para “falar menos” e manter o resto', 'só reduzir a saída resolve'],
          'Resumir ou truncar o histórico antigo e deixar as instruções fixas como prefixo estável para aproveitar cache',
          ['Escrever o prompt em maiúsculas para ocupar menos tokens', 'caixa muda o custo'],
          ['Trocar para palavras mais curtas, já que o custo é por palavra', 'custo por palavra'],
        ],
        1,
        'O custo vem da entrada reenviada: encolher o histórico reduz o que cresce, e um prefixo estável permite que o provedor reaproveite o processamento.',
      ),
      'Custo de uma API de chat',
      false,
    ),
    practiceFree(
      free(
        'tok-p2',
        'Contexto: contratos. Um contrato tem 120 mil tokens, o modelo aceita 32 mil e você quer uma resposta de até 4 mil. Explique por que colar o contrato inteiro não funciona e como você montaria as chamadas.',
        {
          criteria: [
            {
              id: 'limite',
              description: 'reconhece que o contrato estoura o limite da janela',
              keywords: [['janela', 'limite', 'cabe', 'excede', 'estoura', 'ultrapassa', 'maior']],
              weight: 1,
            },
            {
              id: 'saida',
              description: 'considera que entrada e saída dividem o orçamento da janela',
              keywords: [
                ['saida', 'resposta', 'gerad', 'geracao', 'max_tokens'],
                ['reserv', 'sobra', 'divid', 'compart', 'soma', 'orcamento', 'entrada'],
              ],
              weight: 1,
            },
            {
              id: 'solucao',
              description: 'propõe dividir, resumir ou recuperar só os trechos relevantes',
              keywords: [
                [
                  'dividir',
                  'divido',
                  'resumir',
                  'resumo',
                  'trechos',
                  'partes',
                  'chunk',
                  'rag',
                  'recuper',
                  'passagens',
                  'buscar',
                  'map-reduce',
                ],
              ],
              weight: 1,
            },
          ],
        },
      ),
      'Documentos jurídicos longos',
      true,
    ),
    practiceLab('tok-p3', labSaida, 'Assistente de contratos', true),
  ],
});

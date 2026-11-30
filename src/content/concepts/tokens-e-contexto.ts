import { choice, concept, free, practiceChoice, practiceFree } from '../helpers';

const rubricDef = {
  criteria: [
    {
      id: 'pedaco',
      description: 'diz que token é um pedaço de texto (palavra, parte de palavra ou símbolo)',
      keywords: [
        [
          'pedac',
          'parte',
          'fragmento',
          'subpalavra',
          'peca',
          'trecho',
          'unidade',
          'segmento',
          'silaba',
          'simbolo',
          'bloco',
          'porcao',
          'sequencia',
        ],
      ],
      weight: 1,
    },
    {
      id: 'nao-palavra',
      description: 'explica que não é o mesmo que palavra',
      keywords: [
        [
          'nao',
          'nem ',
          'diferente',
          'menor',
          'dividid',
          'quebr',
          'parte',
          'varios',
          'varias',
          'pode ser',
        ],
      ],
      weight: 1,
    },
  ],
  misconceptions: [
    {
      pattern: ['token', 'sempre uma palavra'],
      feedback: 'Nem sempre: palavras longas ou raras são quebradas em vários tokens.',
    },
  ],
};

export const tokensEContexto = concept({
  id: 'tokens-e-contexto',
  title: 'Tokens e janela de contexto',
  summary:
    'Modelos leem e escrevem tokens, não palavras. A janela de contexto limita quantos tokens cabem de uma vez.',
  diagnostic: [
    choice(
      'tok-d1',
      'Em um modelo de linguagem, o que é um token?',
      [
        ['Sempre uma palavra inteira', 'token = palavra'],
        'Um pedaço de texto: pode ser uma palavra, parte de palavra ou pontuação',
        ['Um caractere, exatamente', 'token = caractere'],
        'Uma instrução enviada ao modelo',
      ],
      1,
      'Tokens são pedaços de texto definidos por um tokenizador. Palavras comuns costumam ser 1 token; palavras longas ou raras viram vários.',
    ),
    choice(
      'tok-d2',
      'A janela de contexto de um modelo é de 8.000 tokens. O que conta nesse limite?',
      [
        ['Só a pergunta do usuário', 'contexto = só a entrada'],
        ['Só a resposta gerada', 'contexto = só a saída'],
        'Entrada (instruções, histórico, documentos) e saída gerada, somadas',
        ['Só o histórico da conversa', 'contexto = histórico'],
      ],
      2,
      'A janela cobre tudo que o modelo vê e escreve na mesma chamada: prompt, histórico, documentos e a resposta.',
    ),
    choice(
      'tok-d3',
      'O mesmo texto em português costuma gerar, comparado ao inglês, em geral…',
      [
        'mais tokens, porque os tokenizadores são treinados com mais inglês',
        ['menos tokens, porque português é mais compacto', 'português usa menos tokens'],
        ['exatamente o mesmo número de tokens', 'tokens independem do idioma'],
        'zero diferença de custo, só de qualidade',
      ],
      0,
      'Tokenizadores treinados majoritariamente em inglês dividem texto em português em mais pedaços, o que aumenta custo e consumo de contexto.',
    ),
    free(
      'tok-d4',
      'Explique com suas palavras o que é um token e se ele é igual a uma palavra.',
      rubricDef,
    ),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Quantos tokens você acha que a palavra “desconstitucionalização” ocupa: 1, 3 ou 8? Escolha antes de ler.',
      options: [
        { id: 'a', text: '1 token' },
        { id: 'b', text: 'cerca de 3 a 6 tokens' },
        { id: 'c', text: 'cerca de 20 tokens' },
      ],
      reveal:
        'Palavras longas e raras são partidas em pedaços menores. Costuma dar algo entre 3 e 6 tokens, dependendo do tokenizador.',
    },
    {
      kind: 'explain',
      markdown:
        'Um **tokenizador** quebra o texto em **tokens**: pedaços que aparecem muito nos dados de treino. “casa” pode ser 1 token; “desconstitucionalização” vira vários.\n\nO modelo só enxerga números (ids de tokens). Por isso custo, velocidade e limites são medidos em tokens, não em palavras. Regra de bolso: 1 token ≈ 3 a 4 caracteres em inglês; em português costuma ser um pouco menos.',
      altMarkdown:
        'Pense em peças de Lego: o tokenizador tem um conjunto fixo de peças. Palavras comuns são uma peça só; palavras raras precisam ser montadas com várias peças pequenas. O modelo trabalha contando e combinando peças, nunca letras ou palavras soltas.',
    },
    {
      kind: 'explain',
      markdown:
        'A **janela de contexto** é o máximo de tokens que o modelo processa de uma vez: **instruções + histórico + documentos + a resposta que ele vai gerar**. Passou do limite, algo precisa ser cortado ou resumido. Isso motiva o RAG: em vez de colar tudo, buscamos só os trechos relevantes.',
      altMarkdown:
        'Pense na janela como uma **mesa de trabalho**: instruções, histórico, documentos e a resposta que o modelo vai escrever precisam caber todos nela ao mesmo tempo. Se a mesa já está cheia com a sua entrada, não sobra espaço para a resposta. Por isso, em vez de empilhar documentos inteiros, o RAG traz só os trechos relevantes.',
    },
    {
      kind: 'check',
      item: choice(
        'tok-c1',
        'Seu prompt tem 7.500 tokens e a janela é de 8.000. Você pede uma resposta longa. O que pode acontecer?',
        [
          'Nada, o limite só vale para a entrada',
          'A resposta será cortada ou a chamada falhará, pois entrada e saída dividem a janela',
          ['O modelo aumenta a janela automaticamente', 'janela é elástica'],
          'O modelo ignora o início do prompt sem avisar, sempre',
        ],
        1,
        'Entrada e saída dividem a mesma janela. Com 500 tokens de folga, a resposta fica truncada ou a API recusa.',
      ),
    },
  ],
  practice: [
    practiceChoice(
      choice(
        'tok-p1',
        'Contexto: orçamento de API. Uma chatbot de suporte envia 2.000 tokens de histórico a cada mensagem e cobra por token. O que mais reduz o custo sem trocar de modelo?',
        [
          'Pedir ao modelo para “falar menos”, só isso',
          'Resumir ou truncar o histórico antes de enviar',
          ['Colocar o texto todo em maiúsculas', 'caixa muda o custo'],
          ['Usar palavras mais curtas, pois custo é por palavra', 'custo por palavra'],
        ],
        1,
        'O custo cresce com os tokens enviados. Resumir o histórico reduz diretamente a entrada de cada chamada.',
      ),
      'Custo de uma API de chat',
      false,
    ),
    practiceFree(
      free(
        'tok-p2',
        'Contexto: documentos jurídicos. Um contrato tem 120 mil tokens e o modelo aceita 32 mil. Explique por que não dá para colar o contrato inteiro e o que fazer.',
        {
          criteria: [
            {
              id: 'limite',
              description: 'reconhece que o texto excede a janela de contexto',
              keywords: [
                ['janela', 'limite', 'cabe', 'excede', 'estoura', 'ultrapassa', 'maior que'],
              ],
              weight: 1,
            },
            {
              id: 'solucao',
              description: 'propõe dividir, resumir ou buscar só trechos relevantes',
              keywords: [
                [
                  'dividir',
                  'divida',
                  'resumir',
                  'resumo',
                  'trechos',
                  'partes',
                  'buscar',
                  'recuper',
                  'chunk',
                  'rag',
                  'passagens',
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
  ],
});
